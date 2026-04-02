const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
const multer    = require('multer');
const axios     = require('axios');
const FormData  = require('form-data');
const path      = require('path');
const fs        = require('fs');
const os        = require('os');
require('dotenv').config();

const app = express();
const PORT       = process.env.PORT       || 5000;
const PYTHON_API = process.env.PYTHON_API || 'http://localhost:8000';
const MONGO_URI  = process.env.MONGODB_URI|| 'mongodb://localhost:27017/fairview';

// ── Middleware ─────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Chunk / temp storage ───────────────────────────────────────────────────────
const CHUNK_DIR = path.join(os.tmpdir(), 'fv_chunks');
const ORIG_DIR  = path.join(os.tmpdir(), 'fv_originals');
[CHUNK_DIR, ORIG_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

// chunk manifest: { [uploadId]: { model_file:{name,total,received}, dataset_file:{...} } }
const chunkManifest = new Map();

const chunkUpload = multer({
  storage: multer.diskStorage({
    destination: (_,__,cb) => cb(null, CHUNK_DIR),
    filename:    (req, file, cb) => {
      const { upload_id, file_type, chunk_index } = req.body;
      cb(null, `${upload_id}__${file_type}__${chunk_index}`);
    },
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
});

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 500 * 1024 * 1024 }, // 500 MB zip
  fileFilter: (_, file, cb) => {
    const ok = ['.zip','.pkl','.pickle','.joblib','.csv','.xlsx','.json'];
    cb(null, ok.includes(path.extname(file.originalname).toLowerCase()));
  },
});

// ── MongoDB ────────────────────────────────────────────────────────────────────
mongoose.connect(MONGO_URI).then(()=>console.log('✅ MongoDB')).catch(e=>console.warn('⚠️ Mongo:',e.message));

const reportSchema = new mongoose.Schema({
  id:String, model_name:String, task_type:String, family:String, complexity:String,
  dataset_rows:Number, dataset_cols:Number, n_critical:Number, n_high_risk:Number,
  n_mitigations:Number, n_auto_fixable:Number, full_result:mongoose.Schema.Types.Mixed,
  created_at:{ type:Date, default:Date.now },
});
const Report = mongoose.models.Report || mongoose.model('Report', reportSchema);

// ── Helpers ────────────────────────────────────────────────────────────────────
function cleanChunks(uploadId) {
  try { fs.readdirSync(CHUNK_DIR).filter(f=>f.startsWith(uploadId)).forEach(f=>fs.unlinkSync(path.join(CHUNK_DIR,f))); }
  catch {}
  chunkManifest.delete(uploadId);
}

function reassemble(uploadId, fileType, total) {
  const parts = [];
  for (let i=0;i<total;i++) {
    const fp = path.join(CHUNK_DIR, `${uploadId}__${fileType}__${i}`);
    if (!fs.existsSync(fp)) throw new Error(`Missing chunk ${i} for ${fileType}`);
    parts.push(fs.readFileSync(fp));
  }
  return Buffer.concat(parts);
}

async function saveReport(reportId, result) {
  try {
    await Report.create({
      id:reportId, model_name:result.model_info?.model_name,
      task_type:result.model_info?.task_type, family:result.model_info?.family,
      complexity:result.model_info?.complexity, dataset_rows:result.data_quality?.rows,
      dataset_cols:result.data_quality?.cols, n_critical:result.summary?.n_critical_dq,
      n_high_risk:result.summary?.n_high_risk, n_mitigations:result.summary?.n_mitigations,
      n_auto_fixable:result.summary?.n_auto_fixable, full_result:result,
    });
  } catch(e) { console.warn('DB save skipped:',e.message); }
}

// ══════════════════════════════════════════════════════════════════════════════
// ROUTES
// ══════════════════════════════════════════════════════════════════════════════
app.get('/api/health', (req,res) =>
  res.json({ status:'ok', service:'FairView Node v3', mem_mb:Math.round(process.memoryUsage().rss/1048576), ts:new Date() })
);

// ── CHUNK UPLOAD ──────────────────────────────────────────────────────────────
app.post('/api/upload/chunk', chunkUpload.single('chunk'), (req,res) => {
  try {
    const { upload_id, file_type, chunk_index, total_chunks, file_name } = req.body;
    if (!upload_id||!file_type||chunk_index==null||!total_chunks)
      return res.status(400).json({ error:'Missing chunk metadata' });

    const idx=parseInt(chunk_index,10), total=parseInt(total_chunks,10);
    if (!chunkManifest.has(upload_id)) chunkManifest.set(upload_id,{});
    const manifest=chunkManifest.get(upload_id);
    if (!manifest[file_type]) manifest[file_type]={ name:file_name, total, received:new Set() };
    manifest[file_type].received.add(idx);

    res.json({ ok:true, upload_id, file_type, chunk_index:idx, total, received:manifest[file_type].received.size });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

// ── FINALIZE + AUDIT (chunked) ────────────────────────────────────────────────
app.post('/api/upload/finalize', async (req,res) => {
  const { upload_id, target_column='target', sensitive_attrs='' } = req.body;
  if (!upload_id) return res.status(400).json({ error:'upload_id required' });
  const manifest=chunkManifest.get(upload_id);
  if (!manifest) return res.status(400).json({ error:'Unknown upload_id' });

  try {
    for (const ft of ['model_file','dataset_file']) {
      const m=manifest[ft];
      if (!m) return res.status(400).json({ error:`${ft} chunks not found` });
      if (m.received.size!==m.total)
        return res.status(400).json({ error:`${ft} incomplete: ${m.received.size}/${m.total}` });
    }

    const modelBuf  =reassemble(upload_id,'model_file',manifest.model_file.total);
    const datasetBuf=reassemble(upload_id,'dataset_file',manifest.dataset_file.total);

    if (modelBuf.length<16||datasetBuf.length<16)
      return res.status(400).json({ error:'Files appear empty or corrupt' });

    const form=new FormData();
    form.append('model_file',modelBuf,{filename:manifest.model_file.name,contentType:'application/octet-stream'});
    form.append('dataset_file',datasetBuf,{filename:manifest.dataset_file.name,contentType:'application/octet-stream'});
    form.append('target_column',target_column);
    form.append('sensitive_attrs',sensitive_attrs);
    form.append('accuracy_priority','true');

    // Store original buffers + audit result for mitigation
    const origPath=path.join(ORIG_DIR,upload_id);
    fs.mkdirSync(origPath,{recursive:true});
    fs.writeFileSync(path.join(origPath,'model'+path.extname(manifest.model_file.name)),modelBuf);
    fs.writeFileSync(path.join(origPath,'dataset'+path.extname(manifest.dataset_file.name)),datasetBuf);
    fs.writeFileSync(path.join(origPath,'meta.json'),JSON.stringify({
      model_name:manifest.model_file.name, dataset_name:manifest.dataset_file.name,
      target_column, sensitive_attrs,
    }));

    const pyRes=await axios.post(`${PYTHON_API}/audit`,form,{headers:form.getHeaders(),maxBodyLength:Infinity,timeout:300000});
    const result=pyRes.data;
    const reportId=`rpt_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    result._upload_id=upload_id;

    // Save audit result JSON to disk for mitigation re-use
    try { fs.writeFileSync(path.join(origPath,'audit_result.json'), JSON.stringify(result)); } catch {}

    await saveReport(reportId,result);
    cleanChunks(upload_id);
    res.json({ report_id:reportId, ...result });
  } catch(e) {
    cleanChunks(upload_id);
    if (e.response) return res.status(e.response.status).json({ error:e.response.data?.detail||'Audit failed' });
    res.status(500).json({ error:e.message });
  }
});

// ── ZIP UPLOAD + AUDIT ─────────────────────────────────────────────────────────
app.post('/api/audit-zip', zipUpload.single('zip_file'), async (req,res) => {
  try {
    const { target_column='target', sensitive_attrs='' } = req.body;
    if (!req.file) return res.status(400).json({ error:'zip_file required' });

    const form=new FormData();
    form.append('zip_file',req.file.buffer,{filename:req.file.originalname,contentType:'application/zip'});
    form.append('target_column',target_column);
    form.append('sensitive_attrs',sensitive_attrs);
    form.append('accuracy_priority','true');

    const pyRes=await axios.post(`${PYTHON_API}/audit-zip`,form,{headers:form.getHeaders(),maxBodyLength:Infinity,timeout:300000});
    const result=pyRes.data;
    const reportId=`rpt_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    await saveReport(reportId,result);
    res.json({ report_id:reportId, ...result });
  } catch(e) {
    if (e.response) return res.status(e.response.status).json({ error:e.response.data?.detail||'ZIP audit failed' });
    res.status(500).json({ error:e.message });
  }
});

// ── APPLY MITIGATIONS → download ZIP ─────────────────────────────────────────
app.post('/api/mitigate', async (req,res) => {
  try {
    const { upload_id, target_column='target', sensitive_attrs='' } = req.body;

    if (!upload_id) return res.status(400).json({ error:'upload_id required' });

    const origPath = path.join(ORIG_DIR, upload_id);
    if (!fs.existsSync(origPath)) {
      return res.status(400).json({ error:'Original files not found. Re-run the audit first.' });
    }

    // Load meta + original files
    const meta       = JSON.parse(fs.readFileSync(path.join(origPath,'meta.json'),'utf8'));
    const modelBuf   = fs.readFileSync(path.join(origPath, 'model'   + path.extname(meta.model_name)));
    const datasetBuf = fs.readFileSync(path.join(origPath, 'dataset' + path.extname(meta.dataset_name)));

    // Send audit_result as a JSON FILE (avoids form-field size limits that cause 500)
    let auditResultBuf = null;
    const arPath = path.join(origPath, 'audit_result.json');
    if (fs.existsSync(arPath)) {
      auditResultBuf = fs.readFileSync(arPath);
      console.log(`[mitigate] audit_result.json ${(auditResultBuf.length/1024).toFixed(0)} KB`);
    } else {
      console.warn('[mitigate] No cached audit_result — Python will re-run audit');
    }

    const form = new FormData();
    form.append('model_file',   modelBuf,   { filename: meta.model_name,   contentType: 'application/octet-stream' });
    form.append('dataset_file', datasetBuf, { filename: meta.dataset_name, contentType: 'application/octet-stream' });
    form.append('target_column',   target_column);
    form.append('sensitive_attrs', sensitive_attrs || '');
    if (auditResultBuf) {
      form.append('audit_result_file', auditResultBuf, { filename: 'audit_result.json', contentType: 'application/json' });
    }

    console.log(`[mitigate] → Python: model=${(modelBuf.length/1048576).toFixed(1)}MB dataset=${(datasetBuf.length/1048576).toFixed(1)}MB`);

    const pyRes = await axios.post(`${PYTHON_API}/mitigate`, form, {
      headers:          { ...form.getHeaders() },
      maxBodyLength:    Infinity,
      maxContentLength: Infinity,
      timeout:          300000,
      responseType:     'arraybuffer',
    });

    const getH = h => pyRes.headers[h] || '0';
    res.set({
      'Content-Type':        'application/zip',
      'Content-Disposition': 'attachment; filename="fairview_mitigated.zip"',
      'X-Score-Before': getH('x-score-before'),
      'X-Score-After':  getH('x-score-after'),
      'X-Improvement':  getH('x-improvement'),
      'X-N-Changes':    getH('x-n-changes'),
    });
    res.send(Buffer.from(pyRes.data));

  } catch(e) {
    console.error('[mitigate] Error:', e.message);
    if (e.response) {
      const errText = Buffer.isBuffer(e.response.data)
        ? e.response.data.toString('utf8').slice(0,600)
        : JSON.stringify(e.response.data);
      console.error('[mitigate] Python said:', errText);
      return res.status(e.response.status || 500).json({ error: errText || 'Mitigation failed' });
    }
    res.status(500).json({ error: e.message });
  }
});

// ── REPORTS ────────────────────────────────────────────────────────────────────
app.get('/api/reports', async(_,res)=>{ try{ res.json(await Report.find({},{full_result:0}).sort({created_at:-1}).limit(50)); }catch{ res.json([]); }});
app.get('/api/reports/:id', async(req,res)=>{ try{ const r=await Report.findOne({id:req.params.id}); r?res.json(r):res.status(404).json({error:'Not found'}); }catch(e){ res.status(500).json({error:e.message}); }});
app.delete('/api/reports/:id', async(req,res)=>{ try{ await Report.deleteOne({id:req.params.id}); res.json({deleted:true}); }catch(e){ res.status(500).json({error:e.message}); }});
// ── EMAIL STATUS ──────────────────────────────────────────────────────────────
app.get('/api/email-status', async (_,res) => {
  try {
    const r = await axios.get(`${PYTHON_API}/email-status`, { timeout:5000 });
    res.json(r.data);
  } catch(e) {
    res.json({ configured:false, error:e.message });
  }
});

// ── SEND RESULTS VIA EMAIL ─────────────────────────────────────────────────────
// Proxies to Python /send-results which applies mitigations then emails the ZIP
app.post('/api/send-results', async (req,res) => {
  try {
    const { upload_id, target_column='target', sensitive_attrs='', recipient_email } = req.body;

    if (!recipient_email) return res.status(400).json({ error:'recipient_email is required' });
    if (!upload_id)       return res.status(400).json({ error:'upload_id is required — re-run audit first' });

    // Validate email format on Node side first (fast fail)
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(recipient_email.trim())) {
      return res.status(400).json({ error:`Invalid email address: ${recipient_email}` });
    }

    const origPath = path.join(ORIG_DIR, upload_id);
    if (!fs.existsSync(origPath)) {
      return res.status(400).json({ error:'Original files not found. Re-run the audit first.' });
    }

    const meta       = JSON.parse(fs.readFileSync(path.join(origPath,'meta.json'),'utf8'));
    const modelBuf   = fs.readFileSync(path.join(origPath, 'model'   + path.extname(meta.model_name)));
    const datasetBuf = fs.readFileSync(path.join(origPath, 'dataset' + path.extname(meta.dataset_name)));

    // Audit result as file
    let auditResultBuf = null;
    const arPath = path.join(origPath, 'audit_result.json');
    if (fs.existsSync(arPath)) {
      auditResultBuf = fs.readFileSync(arPath);
      console.log(`[send-results] audit_result.json ${(auditResultBuf.length/1024).toFixed(0)} KB`);
    }

    const form = new FormData();
    form.append('model_file',       modelBuf,   { filename: meta.model_name,   contentType:'application/octet-stream' });
    form.append('dataset_file',     datasetBuf, { filename: meta.dataset_name, contentType:'application/octet-stream' });
    form.append('target_column',    target_column);
    form.append('sensitive_attrs',  sensitive_attrs || '');
    form.append('recipient_email',  recipient_email.trim());
    if (auditResultBuf) {
      form.append('audit_result_file', auditResultBuf, { filename:'audit_result.json', contentType:'application/json' });
    }

    console.log(`[send-results] → Python: email=${recipient_email}`);

    const pyRes = await axios.post(`${PYTHON_API}/send-results`, form, {
      headers:          { ...form.getHeaders() },
      maxBodyLength:    Infinity,
      maxContentLength: Infinity,
      timeout:          300000,
    });

    res.json(pyRes.data);

  } catch(e) {
    console.error('[send-results] Error:', e.message);
    if (e.response) {
      const errText = typeof e.response.data === 'object'
        ? JSON.stringify(e.response.data)
        : String(e.response.data).slice(0,500);
      console.error('[send-results] Python said:', errText);
      return res.status(e.response.status || 500).json({ error: errText || 'Send failed' });
    }
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/python-health', async(_,res)=>{ try{ const r=await axios.get(`${PYTHON_API}/health`,{timeout:5000}); res.json(r.data); }catch{ res.status(503).json({status:'unavailable'}); }});

// Legacy direct audit
app.post('/api/audit', zipUpload.fields([{name:'model_file',maxCount:1},{name:'dataset_file',maxCount:1}]), async(req,res)=>{
  try {
    const {target_column='target',sensitive_attrs=''}=req.body;
    const mf=req.files?.model_file?.[0], df2=req.files?.dataset_file?.[0];
    if (!mf||!df2) return res.status(400).json({error:'Both files required'});
    const form=new FormData();
    form.append('model_file',mf.buffer,{filename:mf.originalname,contentType:mf.mimetype});
    form.append('dataset_file',df2.buffer,{filename:df2.originalname,contentType:df2.mimetype});
    form.append('target_column',target_column);
    form.append('sensitive_attrs',sensitive_attrs);
    form.append('accuracy_priority','true');
    const pyRes=await axios.post(`${PYTHON_API}/audit`,form,{headers:form.getHeaders(),maxBodyLength:Infinity,timeout:300000});
    const result=pyRes.data;
    const reportId=`rpt_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    await saveReport(reportId,result);
    res.json({report_id:reportId,...result});
  } catch(e){ if(e.response) return res.status(e.response.status).json({error:e.response.data?.detail||'Failed'}); res.status(500).json({error:e.message}); }
});

app.listen(PORT, ()=>console.log(`🚀 FairView Node v3 → http://localhost:${PORT}`));
