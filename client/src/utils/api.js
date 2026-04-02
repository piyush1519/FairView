import axios from 'axios'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

const CHUNK_SIZE = 5 * 1024 * 1024   // 5 MB per chunk
const MAX_RETRY  = 3

async function uploadChunk({ uploadId, fileType, chunkIndex, totalChunks, chunk, fileName, attempt=0 }) {
  const form = new FormData()
  form.append('upload_id',    uploadId)
  form.append('file_type',    fileType)
  form.append('chunk_index',  chunkIndex)
  form.append('total_chunks', totalChunks)
  form.append('file_name',    fileName)
  form.append('chunk',        chunk, fileName)
  try {
    const { data } = await api.post('/upload/chunk', form, { headers:{'Content-Type':'multipart/form-data'}, timeout:60000 })
    return data
  } catch(err) {
    if (attempt < MAX_RETRY-1) {
      await new Promise(r=>setTimeout(r, 800*(attempt+1)))
      return uploadChunk({ uploadId,fileType,chunkIndex,totalChunks,chunk,fileName,attempt:attempt+1 })
    }
    throw err
  }
}

async function uploadFileChunked(file, fileType, uploadId, onProgress) {
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE)
  for (let i=0; i<totalChunks; i++) {
    const chunk = file.slice(i*CHUNK_SIZE, Math.min((i+1)*CHUNK_SIZE, file.size))
    await uploadChunk({ uploadId, fileType, chunkIndex:i, totalChunks, chunk, fileName:file.name })
    onProgress(Math.round(((i+1)/totalChunks)*100))
  }
}

// ── Chunked audit ──────────────────────────────────────────────────────────────
export async function runAudit({ modelFile, datasetFile, targetColumn, sensitiveAttrs, onProgress }) {
  const uploadId = `upload_${Date.now()}_${Math.random().toString(36).slice(2,8)}`

  onProgress?.({ stage:'model', pct:0 })
  await uploadFileChunked(modelFile, 'model_file', uploadId, pct => onProgress?.({ stage:'model', pct }))

  onProgress?.({ stage:'dataset', pct:0 })
  await uploadFileChunked(datasetFile, 'dataset_file', uploadId, pct => onProgress?.({ stage:'dataset', pct }))

  onProgress?.({ stage:'audit', pct:0 })
  const { data } = await api.post('/upload/finalize', {
    upload_id: uploadId, target_column: targetColumn, sensitive_attrs: sensitiveAttrs,
  }, { timeout:300000 })

  return { ...data, _upload_id: uploadId }
}

// ── ZIP audit — pack both files into zip before upload ─────────────────────────
export async function runAuditZip({ modelFile, datasetFile, targetColumn, sensitiveAttrs, onProgress }) {
  const { default: JSZip } = await import('jszip')
  onProgress?.({ stage:'zipping', pct:0 })

  const zip = new JSZip()
  zip.file(modelFile.name,   modelFile)
  zip.file(datasetFile.name, datasetFile)

  const zipBlob = await zip.generateAsync({ type:'blob', compression:'DEFLATE' }, meta => {
    onProgress?.({ stage:'zipping', pct: Math.round(meta.percent) })
  })

  onProgress?.({ stage:'upload', pct:0 })
  const form = new FormData()
  form.append('zip_file', zipBlob, 'fairview_upload.zip')
  form.append('target_column', targetColumn)
  form.append('sensitive_attrs', sensitiveAttrs)

  const { data } = await api.post('/audit-zip', form, {
    headers: { 'Content-Type':'multipart/form-data' },
    timeout: 300000,
    onUploadProgress: e => onProgress?.({ stage:'upload', pct: Math.round((e.loaded/e.total)*100) }),
  })

  return data
}

// ── Apply all auto-fixable mitigations → download ZIP ─────────────────────────
export async function applyMitigations({ uploadId, targetColumn, sensitiveAttrs, auditResult, onProgress }) {
  onProgress?.({ stage:'mitigating', pct:0 })
  const resp = await api.post('/mitigate', {
    upload_id:    uploadId,
    target_column: targetColumn,
    sensitive_attrs: sensitiveAttrs,
    audit_result: auditResult,
  }, {
    timeout: 300000,
    responseType: 'blob',
    onDownloadProgress: e => onProgress?.({ stage:'downloading', pct: e.total ? Math.round((e.loaded/e.total)*100) : 50 }),
  })

  // Return blob + all metric headers
  const h = resp.headers
  return {
    blob:               resp.data,
    scoreBefore:        parseFloat(h['x-score-before']     || 0),
    scoreAfter:         parseFloat(h['x-score-after']      || 0),
    improvement:        parseFloat(h['x-improvement']      || 0),
    nChanges:           parseInt(h['x-n-changes']          || 0),
    techniquesApplied:  parseInt(h['x-techniques-applied'] || 0),
    // Detailed metrics
    metrics: {
      accuracy:    h['x-metric-accuracy']    ? parseFloat(h['x-metric-accuracy'])    : null,
      f1_macro:    h['x-metric-f1_macro']    ? parseFloat(h['x-metric-f1_macro'])    : null,
      f1_weighted: h['x-metric-f1_weighted'] ? parseFloat(h['x-metric-f1_weighted']) : null,
      auc_roc:     h['x-metric-auc_roc']     ? parseFloat(h['x-metric-auc_roc'])     : null,
      r2:          h['x-metric-r2']          ? parseFloat(h['x-metric-r2'])          : null,
      mae:         h['x-metric-mae']         ? parseFloat(h['x-metric-mae'])         : null,
      rmse:        h['x-metric-rmse']        ? parseFloat(h['x-metric-rmse'])        : null,
    },
  }
}

export async function getReports()     { const { data } = await api.get('/reports');         return data }
export async function getReport(id)    { const { data } = await api.get(`/reports/${id}`);   return data }
export async function deleteReport(id) { const { data } = await api.delete(`/reports/${id}`); return data }
export async function checkHealth()    { const { data } = await api.get('/health');           return data }

// ── Send results to email ─────────────────────────────────────────────────────
export async function sendResultsByEmail({ uploadId, targetColumn, sensitiveAttrs, recipientEmail }) {
  const { data } = await api.post('/send-results', {
    upload_id:      uploadId,
    target_column:  targetColumn,
    sensitive_attrs: sensitiveAttrs || '',
    recipient_email: recipientEmail.trim(),
  }, { timeout: 300000 })
  return data
}

// ── Check email configured ────────────────────────────────────────────────────
export async function checkEmailStatus() {
  const { data } = await api.get('/email-status', { timeout: 5000 })
  return data
}
