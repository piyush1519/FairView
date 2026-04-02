import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Upload, FileCode, Database, X, Zap, AlertCircle, Info,
  CheckCircle, Brain, Activity, Package, ChevronRight, BookOpen
} from 'lucide-react'
import { runAudit, runAuditZip } from '../utils/api'
import { useAudit } from '../context/AuditContext'

function DropZone({ label, hint, accept, file, onFile, color='brand' }) {
  const ref = useRef()
  const [dragging, setDragging] = useState(false)
  const acc = color==='brand' ? '#6d28d9' : color==='cyan' ? '#0891b2' : '#16a34a'
  const fmt = b => b<1024*1024 ? `${(b/1024).toFixed(0)} KB` : `${(b/1048576).toFixed(1)} MB`

  return (
    <div className="relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all"
      style={{ borderColor:file?acc:dragging?`${acc}70`:`${acc}30`, background:file?`${acc}08`:dragging?`${acc}05`:'transparent' }}
      onClick={()=>ref.current.click()}
      onDragOver={e=>{e.preventDefault();setDragging(true)}}
      onDragLeave={()=>setDragging(false)}
      onDrop={e=>{e.preventDefault();setDragging(false);onFile(e.dataTransfer.files[0])}}>
      <input ref={ref} type="file" className="hidden" accept={accept} onChange={e=>onFile(e.target.files[0])} />
      {file ? (
        <div className="flex items-center justify-center gap-3">
          <CheckCircle size={16} style={{color:acc}} />
          <div className="text-left min-w-0">
            <div className="text-sm font-semibold text-text truncate max-w-[180px]">{file.name}</div>
            <div className="text-xs text-muted">{fmt(file.size)}</div>
          </div>
          <button onClick={e=>{e.stopPropagation();onFile(null)}} className="text-muted hover:text-red-400 transition-colors ml-1 flex-shrink-0">
            <X size={14}/>
          </button>
        </div>
      ) : (
        <>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5"
            style={{background:`${acc}12`}}><Upload size={18} style={{color:acc}}/></div>
          <div className="text-sm font-semibold text-text mb-0.5">{label}</div>
          <div className="text-xs text-muted">{hint}</div>
        </>
      )}
    </div>
  )
}

function ProgressRow({ label, pct, done, color='#6d28d9' }) {
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-xs text-slate-400 font-medium">{label}</span>
        <span className="text-xs font-mono" style={{color:done?'#86efac':color}}>{done?'✓ Done':`${pct}%`}</span>
      </div>
      <div className="h-1.5 rounded-full" style={{background:'rgba(255,255,255,.06)'}}>
        <div className="h-1.5 rounded-full transition-all" style={{
          width:`${pct}%`,
          background:done?'linear-gradient(90deg,#16a34a,#0891b2)':`linear-gradient(90deg,${color},#0891b2)`
        }}/>
      </div>
    </div>
  )
}

const STEPS = [
  {label:'Uploading Model',          icon:'📤', desc:'Chunked transfer, 5 MB/chunk, auto-retry'},
  {label:'Uploading Dataset',        icon:'📊', desc:'Streaming to analysis engine'},
  {label:'Validating Files',         icon:'🔍', desc:'Integrity check & file reassembly'},
  {label:'Detecting Model Type',     icon:'🧠', desc:'Identifying model family & architecture'},
  {label:'Data Quality Check',       icon:'🧪', desc:'10-point dataset health scan'},
  {label:'Full-Precision Metrics',   icon:'📈', desc:'Accuracy Priority Mode — no sampling'},
  {label:'Explainability (SHAP+LIME+PDP)',icon:'💡',desc:'Unified explainability engine'},
  {label:'Bias & Risk Analysis',     icon:'⚖️', desc:'Fairness checks & compliance flags'},
  {label:'Building Mitigation Plan', icon:'⚡', desc:'Auto-fixable actions identified'},
]

export default function Audit() {
  const { setResult, setLoading, loading, setUploadId, setAuditConfig, studentMode, setStudentMode } = useAudit()
  const navigate = useNavigate()

  const [modelFile,      setModelFile]      = useState(null)
  const [datasetFile,    setDatasetFile]    = useState(null)
  const [zipFile,        setZipFile]        = useState(null)
  const [uploadMode,     setUploadMode]     = useState('separate') // 'separate' | 'zip'
  const [targetColumn,   setTargetColumn]   = useState('target')
  const [sensitiveAttrs, setSensitiveAttrs] = useState('')
  const [step,           setStep]           = useState(-1)
  const [err,            setErr]            = useState('')
  const [uploadPct,      setUploadPct]      = useState({model:0,dataset:0,zip:0})
  const [uploadDone,     setUploadDone]     = useState({model:false,dataset:false,zip:false})

  const canRun = uploadMode==='zip' ? !!zipFile : (!!modelFile && !!datasetFile)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!canRun) { setErr('Please upload required files'); return }
    setErr(''); setLoading(true); setStep(0)
    setUploadPct({model:0,dataset:0,zip:0}); setUploadDone({model:false,dataset:false,zip:false})
    setAuditConfig({ targetColumn, sensitiveAttrs })

    // Animate steps after upload
    let stepTimer = null
    function startStepAnim(from) {
      let s=from
      stepTimer=setInterval(()=>{ setStep(s++); if(s>8) clearInterval(stepTimer) }, 750)
    }

    try {
      let data
      if (uploadMode==='zip') {
        setStep(0)
        data = await runAuditZip({
          modelFile: zipFile, datasetFile: zipFile,
          targetColumn, sensitiveAttrs,
          onProgress:({stage,pct})=>{
            if(stage==='zipping')   setUploadPct(p=>({...p,zip:Math.round(pct*0.4)}))
            if(stage==='upload'){   setUploadPct(p=>({...p,zip:40+Math.round(pct*0.6)}));if(pct===100){setUploadDone(p=>({...p,zip:true}));startStepAnim(2)} }
          }
        })
      } else {
        data = await runAudit({
          modelFile, datasetFile, targetColumn, sensitiveAttrs,
          onProgress:({stage,pct})=>{
            if(stage==='model'){   setUploadPct(p=>({...p,model:pct})); if(pct===100){setUploadDone(p=>({...p,model:true}));setStep(1)} }
            if(stage==='dataset'){ setUploadPct(p=>({...p,dataset:pct})); if(pct===100){setUploadDone(p=>({...p,dataset:true}));setStep(2)} }
            if(stage==='audit'){   startStepAnim(3) }
          }
        })
      }

      clearInterval(stepTimer)
      if (data._upload_id) setUploadId(data._upload_id)
      setResult(data)
      navigate('/results')
    } catch(e) {
      clearInterval(stepTimer)
      setErr(e.response?.data?.error || e.message)
      setStep(-1)
    } finally { setLoading(false) }
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-7">
        <div>
          <h1 className="font-display text-4xl text-white tracking-display mb-1">Run ML Audit</h1>
          <p className="text-slate-400 text-sm">Full-precision analysis with SHAP+LIME+PDP explainability.</p>
        </div>
        {/* Student mode toggle */}
        <button onClick={()=>setStudentMode(s=>!s)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all"
          style={studentMode
            ?{background:'rgba(22,163,74,.15)',border:'1px solid rgba(22,163,74,.35)',color:'#86efac'}
            :{background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.08)',color:'#64748b'}}>
          <BookOpen size={13}/>{studentMode?'Student Mode ON':'Student Mode'}
        </button>
      </div>

      {studentMode && !loading && (
        <div className="mb-5 p-4 rounded-xl" style={{background:'rgba(22,163,74,.06)',border:'1px solid rgba(22,163,74,.18)'}}>
          <div className="flex items-start gap-2.5">
            <BookOpen size={13} className="text-green-400 mt-0.5 flex-shrink-0"/>
            <div>
              <div className="text-xs font-bold text-green-400 mb-1">🎓 Student Mode Active</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                FairView will explain every result in plain English with tips and examples.
                <strong className="text-green-400"> New to ML? Start here!</strong> Upload a trained model (.pkl) and its dataset (.csv), 
                set the target column name, and click Run. We'll do the rest.
              </p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        /* ── Loading state ── */
        <div className="rounded-2xl p-10 animate-fade-in" style={{background:'rgba(109,40,217,.05)',border:'1px solid rgba(109,40,217,.2)'}}>
          <div className="relative w-14 h-14 mx-auto mb-6">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{background:'rgba(109,40,217,.15)',border:'1px solid rgba(109,40,217,.3)'}}>
              <Brain size={24} className="text-violet-400 animate-pulse-glow"/>
            </div>
          </div>
          <h2 className="font-display text-xl text-white text-center mb-1 tracking-display">Auditing Your Model</h2>
          <p className="text-muted text-xs text-center mb-6">Accuracy Priority Mode · Full precision · No sampling</p>

          {/* Upload bars */}
          {step<=2 && (
            <div className="space-y-3 mb-6 p-4 rounded-xl max-w-sm mx-auto" style={{background:'rgba(0,0,0,.2)',border:'1px solid rgba(255,255,255,.05)'}}>
              <p className="text-xs font-semibold text-slate-400 mb-2">📦 Chunked Upload (413-safe)</p>
              {uploadMode==='zip'
                ? <ProgressRow label="ZIP file" pct={uploadPct.zip} done={uploadDone.zip}/>
                : <>
                    <ProgressRow label="Model file"   pct={uploadPct.model}   done={uploadDone.model}/>
                    <ProgressRow label="Dataset file" pct={uploadPct.dataset} done={uploadDone.dataset} color="#0891b2"/>
                  </>}
            </div>
          )}

          {/* Pipeline steps */}
          <div className="space-y-2 max-w-sm mx-auto">
            {STEPS.map((s,i)=>(
              <div key={i} className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all ${i===step?'':'opacity-40'}`}
                style={i===step?{background:'rgba(109,40,217,.12)',border:'1px solid rgba(109,40,217,.25)'}:{}}>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs flex-shrink-0
                  ${i<step?'bg-green-500/20 text-green-400':i===step?'bg-violet-500/20 text-violet-400':'text-muted bg-white/5'}`}>
                  {i<step?'✓':s.icon}
                </div>
                <div>
                  <div className={`text-sm font-semibold ${i===step?'text-text':'text-muted'}`}>{s.label}</div>
                  {i===step&&<div className="text-xs text-muted mt-0.5">{s.desc}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Upload mode switcher */}
          <div className="flex gap-2 p-1 rounded-xl" style={{background:'rgba(255,255,255,.03)',border:'1px solid rgba(255,255,255,.06)'}}>
            {[
              {mode:'separate', icon:<FileCode size={13}/>, label:'Separate Files', sub:'Model + Dataset'},
              {mode:'zip',      icon:<Package  size={13}/>, label:'Upload as ZIP',  sub:'Both in one zip'},
            ].map(({mode,icon,label,sub})=>(
              <button key={mode} type="button" onClick={()=>setUploadMode(mode)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all"
                style={uploadMode===mode
                  ?{background:'rgba(109,40,217,.2)',border:'1px solid rgba(109,40,217,.4)',color:'#c4b5fd'}
                  :{color:'#64748b',border:'1px solid transparent'}}>
                {icon}<div className="text-left"><div className="text-xs">{label}</div><div className="text-xs opacity-60 leading-none">{sub}</div></div>
              </button>
            ))}
          </div>

          {/* File drop zones */}
          {uploadMode==='separate' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-text mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                  <FileCode size={12} className="text-violet-400"/> Trained Model
                </label>
                <DropZone label="Drop model file" hint=".pkl · .pickle · .joblib"
                  accept=".pkl,.pickle,.joblib" file={modelFile} onFile={setModelFile} color="brand"/>
                {studentMode && <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">💡 This is your trained ML model saved as a file. In Python: <code className="text-violet-400">joblib.dump(model,'model.pkl')</code></p>}
              </div>
              <div>
                <label className="block text-xs font-bold text-text mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                  <Database size={12} className="text-cyan-400"/> Dataset
                </label>
                <DropZone label="Drop dataset file" hint=".csv · .xlsx · .json"
                  accept=".csv,.xlsx,.json" file={datasetFile} onFile={setDatasetFile} color="cyan"/>
                {studentMode && <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">💡 This is the data the model was trained or tested on. Include the target column.</p>}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-text mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                <Package size={12} className="text-green-400"/> ZIP Archive (model + dataset inside)
              </label>
              <DropZone label="Drop your ZIP file" hint="Must contain a .pkl model + .csv/.xlsx dataset"
                accept=".zip" file={zipFile} onFile={setZipFile} color="success"/>
              {studentMode && <p className="text-xs text-slate-500 mt-2 leading-relaxed">💡 Just zip both files together: <code className="text-green-400">zip upload.zip model.pkl dataset.csv</code> — perfect for sharing!</p>}
            </div>
          )}

          {/* Config */}
          <div className="rounded-2xl p-5 space-y-4" style={{background:'rgba(255,255,255,.02)',border:'1px solid rgba(255,255,255,.06)'}}>
            <div className="flex items-center gap-2">
              <Activity size={13} className="text-violet-400"/>
              <span className="text-xs font-bold text-text uppercase tracking-wider">Configuration</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-muted mb-1.5 font-semibold">Target Column Name</label>
                <input value={targetColumn} onChange={e=>setTargetColumn(e.target.value)} placeholder="target"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-text focus:outline-none transition-all"
                  style={{background:'rgba(0,0,0,.35)',border:'1px solid rgba(255,255,255,.07)'}}
                  onFocus={e=>e.target.style.borderColor='rgba(109,40,217,.5)'}
                  onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
                {studentMode && <p className="text-xs text-slate-600 mt-1">The column your model predicts. e.g. "survived", "price", "label"</p>}
              </div>
              <div>
                <label className="block text-xs text-muted mb-1.5 font-semibold">Sensitive Attributes <span className="opacity-50">(optional)</span></label>
                <input value={sensitiveAttrs} onChange={e=>setSensitiveAttrs(e.target.value)} placeholder="gender, age_group, race"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-text focus:outline-none transition-all"
                  style={{background:'rgba(0,0,0,.35)',border:'1px solid rgba(255,255,255,.07)'}}
                  onFocus={e=>e.target.style.borderColor='rgba(8,145,178,.5)'}
                  onBlur={e=>e.target.style.borderColor='rgba(255,255,255,.07)'}/>
                {studentMode && <p className="text-xs text-slate-600 mt-1">Columns to check for bias. The model shouldn't favour one group over another.</p>}
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{background:'rgba(109,40,217,.06)',border:'1px solid rgba(109,40,217,.15)'}}>
              <Zap size={11} className="text-violet-400 mt-0.5 flex-shrink-0"/>
              <p className="text-xs text-slate-400">
                <strong className="text-violet-400">Accuracy Priority Mode</strong> — Full precision. No data sampling. SHAP+LIME+PDP run automatically.
                After the audit, you can download a fixed model + cleaned dataset in one click.
              </p>
            </div>
          </div>

          {err && (
            <div className="flex items-center gap-2.5 p-4 rounded-xl text-sm text-red-400" style={{background:'rgba(220,38,38,.08)',border:'1px solid rgba(220,38,38,.22)'}}>
              <AlertCircle size={14}/>{err}
            </div>
          )}

          <button type="submit" disabled={!canRun}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-white text-sm glow-brand hover:opacity-90 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
            style={{background:'linear-gradient(135deg,#6d28d9,#4c1d95)'}}>
            <Zap size={15}/> Run Full Audit Pipeline <ChevronRight size={14}/>
          </button>
        </form>
      )}
    </div>
  )
}
