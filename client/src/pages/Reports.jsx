import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports, deleteReport } from '../utils/api'
import { useAudit } from '../context/AuditContext'
import { Badge } from '../components/ui'
import { FileText, Trash2, Eye, RefreshCw, Database } from 'lucide-react'

export default function Reports() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const { setResult } = useAudit()
  const navigate = useNavigate()

  async function load() {
    setLoading(true)
    try { setReports(await getReports()) } catch { setReports([]) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  async function handleDelete(id) {
    setDeleting(id)
    try { await deleteReport(id); setReports(r => r.filter(x => x.id !== id)) } catch {}
    finally { setDeleting(null) }
  }

  function handleView(report) {
    setResult(report.full_result)
    navigate('/results')
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-text mb-1">Audit Reports</h1>
          <p className="text-muted text-sm">History of all saved audit sessions from MongoDB.</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl text-sm text-text hover:border-brand/40 transition-all">
          <RefreshCw size={14} className={loading?'animate-spin':''} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-muted">
          <RefreshCw size={32} className="mx-auto mb-3 animate-spin opacity-40" />
          <p>Loading reports…</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-full bg-card border border-border flex items-center justify-center mx-auto mb-4">
            <Database size={24} className="text-muted" />
          </div>
          <h3 className="font-semibold text-text mb-2">No Reports Yet</h3>
          <p className="text-muted text-sm mb-4">Reports are saved automatically after each audit (requires MongoDB).</p>
          <button onClick={() => navigate('/audit')}
            className="px-5 py-2 bg-brand text-white rounded-xl text-sm font-medium hover:bg-brand/90 transition-all">
            Run First Audit
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id}
              className="bg-card border border-border rounded-2xl p-5 flex items-center gap-5 hover:border-brand/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center flex-shrink-0">
                <FileText size={18} className="text-brand" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap mb-1">
                  <span className="font-semibold text-text">{r.model_name || 'Unknown Model'}</span>
                  <span className="text-xs text-muted font-mono bg-bg border border-border px-2 py-0.5 rounded">{r.task_type}</span>
                  <span className="text-xs text-muted">{r.family}</span>
                </div>
                <div className="flex gap-4 text-xs text-muted flex-wrap">
                  <span>{(r.dataset_rows||0).toLocaleString()} rows × {r.dataset_cols} cols</span>
                  <span className={r.n_critical>0?'text-danger':'text-success'}>
                    {r.n_critical} critical issues
                  </span>
                  <span className={r.n_high_risk>0?'text-danger':'text-success'}>
                    {r.n_high_risk} high risks
                  </span>
                  <span className="text-cyan">{r.n_mitigations} actions</span>
                </div>
              </div>

              <div className="text-xs text-muted flex-shrink-0 text-right">
                {r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}<br/>
                <span className="text-muted/50">{r.created_at ? new Date(r.created_at).toLocaleTimeString() : ''}</span>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => handleView(r)}
                  disabled={!r.full_result}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-brand/10 text-brand border border-brand/20 rounded-lg text-xs font-medium hover:bg-brand/20 transition-all disabled:opacity-40">
                  <Eye size={13} /> View
                </button>
                <button onClick={() => handleDelete(r.id)}
                  disabled={deleting === r.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-danger/10 text-danger border border-danger/20 rounded-lg text-xs font-medium hover:bg-danger/20 transition-all disabled:opacity-40">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
