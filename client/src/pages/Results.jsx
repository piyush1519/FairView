import { useNavigate } from 'react-router-dom'
import { useAudit } from '../context/AuditContext'
import { Badge, Tag, RiskLevelBadge, DQScoreGauge, MetricTooltipCard } from '../components/ui'
import {
  FeatureImportanceChart, ConfusionMatrix, MetricsBarChart,
  ScatterPlot, ResidualPlot, MissingChart, OutlierChart, ClassDistPie, RiskDonut
} from '../components/charts'
import AnimationEngine from '../components/AnimationEngine'
import {
  Eye, BarChart2, Shield, AlertTriangle, Zap, Database,
  CheckCircle, XCircle, Info, Download, RefreshCw, ChevronDown, ChevronUp,
  Activity, Brain, Target, Lightbulb, Maximize2, X, ArrowRight,
  Star, HelpCircle, GitBranch, AlertCircle, CheckSquare, FileText,
  Package, Wrench, BookOpen, GraduationCap, Sparkles, TrendingUp, Mail, Send, AtSign, AlertOctagon,
  Award, BookMarked
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { applyMitigations, sendResultsByEmail, checkEmailStatus } from '../utils/api'

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toasts, remove }) {
  return (
    <div className="toast-container">
      {toasts.map(t=>(
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span>{t.icon}</span><span className="flex-1">{t.msg}</span>
          <button onClick={()=>remove(t.id)} className="opacity-60 hover:opacity-100 ml-1"><X size={13}/></button>
        </div>
      ))}
    </div>
  )
}
function useToast() {
  const [toasts,setToasts]=useState([])
  const add=(msg,type='info',icon='💡')=>{
    const id=Date.now()
    setToasts(p=>[...p,{id,msg,type,icon}])
    setTimeout(()=>setToasts(p=>p.filter(t=>t.id!==id)),4500)
  }
  const remove=id=>setToasts(p=>p.filter(t=>t.id!==id))
  return {toasts,add,remove}
}

// ─── Collapsible ──────────────────────────────────────────────────────────────
function Collapsible({ title, icon:Icon, accent, badge, defaultOpen=true, children, studentTip }) {
  const [open,setOpen]=useState(defaultOpen)
  const tc={brand:'text-violet-400',cyan:'text-cyan-400',amber:'text-amber-400',danger:'text-red-400',success:'text-green-400',pink:'text-fuchsia-400'}
  const bc={brand:'rgba(109,40,217,.22)',cyan:'rgba(8,145,178,.22)',amber:'rgba(217,119,6,.22)',danger:'rgba(220,38,38,.22)',success:'rgba(22,163,74,.22)',pink:'rgba(219,39,119,.22)'}
  return (
    <div className="rounded-2xl overflow-hidden" style={{background:'rgba(255,255,255,.015)',border:`1px solid ${bc[accent]||bc.brand}`}}>
      <button onClick={()=>setOpen(o=>!o)}
        className="w-full flex items-center justify-between px-6 py-4 hover:bg-white/[.018] transition-colors"
        style={{borderBottom:`1px solid rgba(255,255,255,.05)`}}>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tc[accent]}`}
            style={{background:`${bc[accent]||bc.brand}50`}}><Icon size={15}/></div>
          <span className={`font-semibold ${tc[accent]||tc.brand}`}>{title}</span>
          {badge}
        </div>
        {open?<ChevronUp size={14} className="text-muted"/>:<ChevronDown size={14} className="text-muted"/>}
      </button>
      {open && (
        <div className="p-6">
          {studentTip && (
            <div className="mb-4 flex items-start gap-2 p-3 rounded-xl text-xs text-slate-400 leading-relaxed"
              style={{background:'rgba(22,163,74,.05)',border:'1px solid rgba(22,163,74,.14)'}}>
              <GraduationCap size={12} className="text-green-400 mt-0.5 flex-shrink-0"/>
              <span><strong className="text-green-400">What is this? </strong>{studentTip}</span>
            </div>
          )}
          {children}
        </div>
      )}
    </div>
  )
}

// ─── Hyperparams ──────────────────────────────────────────────────────────────
function HyperParams({params}) {
  const [open,setOpen]=useState(false)
  const entries=Object.entries(params||{})
  if (!entries.length) return null
  return (
    <div className="mt-4">
      <button onClick={()=>setOpen(o=>!o)} className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1">
        {open?<ChevronUp size={11}/>:<ChevronDown size={11}/>} Hyperparameters ({entries.length})
      </button>
      {open&&(
        <div className="mt-3 rounded-xl p-4 font-mono text-xs grid grid-cols-2 gap-2 max-h-40 overflow-auto" style={{background:'rgba(0,0,0,.3)'}}>
          {entries.map(([k,v])=>(
            <div key={k} className="flex gap-2">
              <span className="text-cyan-400">{k}:</span><span className="text-slate-300 truncate">{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Mitigation Studio ────────────────────────────────────────────────────────
function MitigationStudio({ result, uploadId, auditConfig, addToast, studentMode }) {
  const [tab,       setTab]     = useState('download')  // 'download' | 'email'
  const [status,    setStatus]  = useState('idle')      // idle | working | done | error
  const [progress,  setProgress]= useState(0)
  const [outcome,   setOutcome] = useState(null)
  const [email,     setEmail]   = useState('')
  const [emailStatus, setEmailStatus] = useState(null)  // null | {configured,host}
  const [emailSending, setEmailSending] = useState(false)
  const [emailResult,  setEmailResult]  = useState(null) // null | {ok,recipient,improvement}

  const autoCount = result?.summary?.n_auto_fixable || 0
  const changes   = result?.mitigation?.filter(m=>m.auto_fixable) || []

  // Check email config once on mount
  useEffect(() => {
    checkEmailStatus()
      .then(s => setEmailStatus(s))
      .catch(() => setEmailStatus({ configured: false }))
  }, [])

  // ── Apply + download ──────────────────────────────────────────────────────
  async function handleApply() {
    setStatus('working'); setProgress(0)
    try {
      const res = await applyMitigations({
        uploadId, targetColumn: auditConfig.targetColumn,
        sensitiveAttrs: auditConfig.sensitiveAttrs, auditResult: result,
        onProgress: ({stage,pct}) => setProgress(pct),
      })
      setOutcome(res); setStatus('done')
      const url = URL.createObjectURL(res.blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'fairview_mitigated.zip'; a.click()
      URL.revokeObjectURL(url)
      addToast(`✅ Downloaded! Score ${res.improvement >= 0 ? '+' : ''}${res.improvement.toFixed(1)}%`, 'success', '🎯')
    } catch(e) {
      setStatus('error')
      addToast('Mitigation failed: ' + e.message, 'error', '❌')
    }
  }

  function handleDownloadAgain() {
    if (!outcome?.blob) return
    const url = URL.createObjectURL(outcome.blob)
    const a = document.createElement('a'); a.href = url; a.download = 'fairview_mitigated.zip'; a.click()
    URL.revokeObjectURL(url)
  }

  // ── Send email ─────────────────────────────────────────────────────────────
  async function handleSendEmail() {
    if (!email.trim()) { addToast('Please enter an email address', 'warning', '📧'); return }
    const rx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!rx.test(email.trim())) { addToast('Invalid email address', 'warning', '⚠️'); return }
    if (!uploadId) { addToast('Re-run the audit first', 'warning', '⚠️'); return }

    setEmailSending(true); setEmailResult(null)
    try {
      const res = await sendResultsByEmail({
        uploadId, targetColumn: auditConfig.targetColumn,
        sensitiveAttrs: auditConfig.sensitiveAttrs,
        recipientEmail: email.trim(),
      })
      setEmailResult(res)
      addToast(`📧 Fixed model + dataset sent to ${email.trim()}!`, 'success', '✉️')
    } catch(e) {
      const msg = e.response?.data?.error || e.message
      addToast('Email failed: ' + msg, 'error', '❌')
      setEmailResult({ ok: false, error: msg })
    } finally {
      setEmailSending(false)
    }
  }

  const scoreCards = (sb, sa, imp, outcome) => {
    const impVal = Number(imp || 0)
    const detailedMetrics = outcome?.metrics || {}
    const hasDetailed = Object.values(detailedMetrics).some(v => v !== null)
    return (
      <div>
        {/* Main score comparison */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          {[
            {label:'Score Before', val: typeof sb === 'number' ? sb.toFixed(4) : 'N/A', color:'#dc2626', bg:'rgba(220,38,38,.08)'},
            {label:'Score After',  val: typeof sa === 'number' ? sa.toFixed(4) : 'N/A', color:'#16a34a', bg:'rgba(22,163,74,.08)'},
            {label:'Improvement',  val: `${impVal >= 0 ? '+' : ''}${impVal.toFixed(1)}%`,
             color: impVal >= 0 ? '#16a34a' : '#dc2626', bg: impVal >= 0 ? 'rgba(22,163,74,.08)' : 'rgba(220,38,38,.08)'},
          ].map(({label,val,color,bg}) => (
            <div key={label} className="text-center p-3 rounded-xl border" style={{background:bg, borderColor:color+'30'}}>
              <div className="text-xl font-bold" style={{color}}>{val}</div>
              <div className="text-xs text-muted mt-0.5">{label}</div>
            </div>
          ))}
        </div>
        {/* Techniques applied */}
        {outcome?.techniquesApplied > 0 && (
          <div className="mt-3 flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-semibold"
            style={{background:'rgba(109,40,217,.1)',border:'1px solid rgba(109,40,217,.25)',color:'#c4b5fd'}}>
            <Sparkles size={11}/>
            {outcome.techniquesApplied} out of 45 mitigation techniques applied
          </div>
        )}
        {/* Detailed metrics breakdown */}
        {hasDetailed && (
          <div className="mt-3 rounded-xl overflow-hidden" style={{border:'1px solid rgba(255,255,255,.06)'}}>
            <div className="px-4 py-2.5 text-xs font-bold text-slate-400 uppercase tracking-wider"
              style={{background:'rgba(0,0,0,.2)'}}>Detailed Metrics After Mitigation</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-px" style={{background:'rgba(255,255,255,.04)'}}>
              {Object.entries(detailedMetrics).filter(([,v])=>v!==null).map(([k,v])=>{
                const label = {accuracy:'Accuracy',f1_macro:'F1 Macro',f1_weighted:'F1 Weighted',
                               auc_roc:'AUC-ROC',r2:'R²',mae:'MAE',rmse:'RMSE'}[k] || k
                const isGood = k==='mae'||k==='rmse' ? false : true // lower is better for MAE/RMSE
                const threshold = {accuracy:.8,f1_macro:.7,f1_weighted:.7,auc_roc:.75,r2:.7}[k]
                const color = threshold ? (v>=threshold?'#16a34a':'#d97706') : '#0891b2'
                return (
                  <div key={k} className="text-center p-3" style={{background:'rgba(255,255,255,.015)'}}>
                    <div className="text-base font-bold" style={{color}}>{v.toFixed(4)}</div>
                    <div className="text-xs text-muted mt-0.5">{label}</div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{background:'linear-gradient(135deg,rgba(109,40,217,.08),rgba(8,145,178,.04))',border:'1px solid rgba(109,40,217,.28)'}}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="px-6 py-4 flex items-center justify-between flex-wrap gap-3" style={{borderBottom:'1px solid rgba(109,40,217,.18)'}}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:'rgba(109,40,217,.2)'}}>
            <Wrench size={16} className="text-violet-400"/>
          </div>
          <div>
            <div className="font-bold text-white text-sm">Mitigation Studio</div>
            <div className="text-xs text-muted">Auto-fix · retrain · download or email directly</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {autoCount > 0 && (
            <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{background:'rgba(109,40,217,.18)',border:'1px solid rgba(109,40,217,.38)',color:'#c4b5fd'}}>
              ⚡ {autoCount} auto-fixes
            </span>
          )}
        </div>
      </div>

      {/* ── Tab switcher ───────────────────────────────────────────────────── */}
      <div className="flex gap-1 px-6 pt-5 pb-0">
        {[
          { id:'download', icon:<Download size={13}/>,  label:'Download ZIP'    },
          { id:'email',    icon:<Mail size={13}/>,       label:'Send to Email'  },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-t-xl text-xs font-semibold transition-all"
            style={tab === t.id
              ? {background:'rgba(109,40,217,.18)',border:'1px solid rgba(109,40,217,.35)',borderBottom:'none',color:'#c4b5fd',position:'relative',zIndex:1}
              : {color:'#64748b',border:'1px solid transparent'}}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div className="p-6" style={{borderTop:'1px solid rgba(109,40,217,.15)'}}>

        {/* ── 45-Technique Coverage Map ──────────────────────────────────────── */}
        <div className="mb-5">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Sparkles size={11} className="text-violet-400"/>45 Mitigation Techniques — 6 Phases
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {[
              {phase:'Phase 1',label:'Data Cleaning & Validation',color:'#0891b2',techniques:'T1–T12',
               items:['KNN Imputation','Outlier Detection (ISO Forest)','IQR Capping','Duplicate Removal','Proxy Variable Removal','Distribution Alignment','Data Augmentation','Variance Threshold','High-Cardinality Cleanup']},
              {phase:'Phase 2',label:'Bias & Fairness',color:'#16a34a',techniques:'T13–T16',
               items:['Remove Sensitive Attributes','Sample Reweighting','SMOTETomek Balancing','Synthetic Data Generation','Stratified Sampling','Label Correction']},
              {phase:'Phase 3',label:'Feature Engineering',color:'#6d28d9',techniques:'T10,T22–T24',
               items:['RobustScaler Normalization','Fairness-Aware Feature Selection','Variance Threshold','Feature Alignment']},
              {phase:'Phase 4',label:'Model Optimisation',color:'#d97706',techniques:'T17–T21,T33–T44',
               items:['Cost-Sensitive Learning','Regularization (L1/L2)','Hyperparameter Tuning (RandomSearch)','Ensemble Methods','Stratified 5-Fold CV','Early Stopping','Subsampling','Learning Rate Tuning','Tree Depth Control','Min Samples Leaf','Class Weight Balancing']},
              {phase:'Phase 5',label:'Post-Processing',color:'#db2777',techniques:'T25–T32',
               items:['Threshold Adjustment (Youden J)','Probability Calibration (Isotonic)','Equalized Odds','Score Normalization','Bias Correction Mapping','Continuous Monitoring Setup']},
              {phase:'Phase 6',label:'Validation & Export',color:'#64748b',techniques:'T33,T45',
               items:['Cross-Validation Final Check','Fairness Metrics Logged','Clean Dataset Export','Model Card Generation']},
            ].map(ph=>(
              <div key={ph.phase} className="rounded-xl overflow-hidden" style={{border:`1px solid ${ph.color}25`}}>
                <div className="px-3 py-2 flex items-center justify-between"
                  style={{background:`${ph.color}12`}}>
                  <div>
                    <div className="text-xs font-bold" style={{color:ph.color}}>{ph.phase}</div>
                    <div className="text-xs text-muted leading-tight">{ph.label}</div>
                  </div>
                  <span className="text-xs font-mono px-1.5 py-0.5 rounded"
                    style={{background:`${ph.color}18`,color:ph.color}}>{ph.techniques}</span>
                </div>
                <div className="px-3 py-2 space-y-0.5">
                  {ph.items.slice(0,4).map((it,i)=>(
                    <div key={i} className="text-xs text-slate-500 flex items-center gap-1.5">
                      <span style={{color:ph.color,fontSize:'8px'}}>◆</span>{it}
                    </div>
                  ))}
                  {ph.items.length>4&&<div className="text-xs" style={{color:ph.color+'80'}}>+{ph.items.length-4} more</div>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Auto-fixable issues (compact) ────────────────────────────────── */}
        {changes.length > 0 && (
          <div className="mb-5">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Issues detected (will be auto-fixed):</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
              {changes.slice(0,8).map((m,i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
                  style={{background:'rgba(22,163,74,.07)',border:'1px solid rgba(22,163,74,.15)'}}>
                  <CheckSquare size={10} className="text-green-400 flex-shrink-0"/>
                  <span className="text-slate-300 font-medium">{m.issue}</span>
                  {m.column && m.column !== 'All' && m.column !== 'Model' &&
                    <code className="text-cyan-400 ml-auto font-mono text-xs">{m.column}</code>}
                </div>
              ))}
              {changes.length > 8 && <div className="text-xs text-muted px-3 py-2">+{changes.length - 8} more…</div>}
            </div>
          </div>
        )}

        {/* ── Output files preview (shared) ─────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-2.5 mb-5">
          {[
            {icon:'🤖', label:'fixed_model.pkl',         sub:'Retrained model', color:'#6d28d9'},
            {icon:'📊', label:'fixed_dataset.csv',       sub:'Cleaned dataset', color:'#0891b2'},
            {icon:'📋', label:'mitigation_report.json',  sub:'Changes log',     color:'#d97706'},
          ].map(({icon,label,sub,color}) => (
            <div key={label} className="text-center p-3 rounded-xl" style={{background:`${color}08`,border:`1px solid ${color}1a`}}>
              <div className="text-2xl mb-1">{icon}</div>
              <div className="text-xs font-bold text-text truncate">{label}</div>
              <div className="text-xs text-muted mt-0.5">{sub}</div>
            </div>
          ))}
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            DOWNLOAD TAB
        ════════════════════════════════════════════════════════════════════ */}
        {tab === 'download' && (
          <>
           {status === 'idle' && (
              <div className="relative group">
                <button onClick={handleApply} disabled={true}
                  className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all opacity-40 cursor-not-allowed"
                  style={{background:'linear-gradient(135deg,#6d28d9,#0891b2)'}}>
                  <Wrench size={14}/> Apply {autoCount} Mitigations + Download ZIP
                </button>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 hidden group-hover:block z-50">
                  <div className="text-xs text-center text-slate-300 px-3 py-2 rounded-xl shadow-lg"
                    style={{background:'rgba(15,15,25,.97)',border:'1px solid rgba(220,38,38,.35)'}}>
                    ⚠️ Mitigation requires more server memory than the free hosting plan provides.
                  </div>
                  <div className="w-2 h-2 mx-auto rotate-45 -mt-1"
                    style={{background:'rgba(15,15,25,.97)',borderRight:'1px solid rgba(220,38,38,.35)',borderBottom:'1px solid rgba(220,38,38,.35)'}}/>
                </div>
              </div>
            )}

            {status === 'working' && (
              <div>
                {/* Phase labels */}
                <div className="grid grid-cols-3 gap-1.5 mb-4">
                  {[
                    {n:1, label:'Data Cleaning',    done: progress>15, active: progress<=15},
                    {n:2, label:'Bias & Fairness',  done: progress>30, active: progress>15&&progress<=30},
                    {n:3, label:'Feature Eng.',     done: progress>45, active: progress>30&&progress<=45},
                    {n:4, label:'Model Optim.',     done: progress>65, active: progress>45&&progress<=65},
                    {n:5, label:'Post-Processing',  done: progress>80, active: progress>65&&progress<=80},
                    {n:6, label:'Finalizing',       done: progress>=100, active: progress>80&&progress<100},
                  ].map(ph=>(
                    <div key={ph.n} className="text-center p-2 rounded-lg text-xs transition-all"
                      style={ph.done
                        ?{background:'rgba(22,163,74,.12)',border:'1px solid rgba(22,163,74,.25)',color:'#86efac'}
                        :ph.active
                        ?{background:'rgba(109,40,217,.15)',border:'1px solid rgba(109,40,217,.35)',color:'#c4b5fd'}
                        :{background:'rgba(255,255,255,.02)',border:'1px solid rgba(255,255,255,.05)',color:'#44446a'}}>
                      <div className="font-bold">{ph.done?'✓':ph.active?'⚡':ph.n}</div>
                      <div className="mt-0.5 leading-tight">{ph.label}</div>
                    </div>
                  ))}
                </div>
                {/* Progress bar */}
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs text-violet-400 font-semibold">Running 45 mitigation techniques…</span>
                  <span className="text-xs font-mono text-violet-400">{progress}%</span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{background:'rgba(255,255,255,.06)'}}>
                  <div className="h-2.5 rounded-full transition-all"
                    style={{width:`${progress}%`,background:'linear-gradient(90deg,#6d28d9,#0891b2,#16a34a)'}}/>
                </div>
                <p className="text-xs text-muted text-center mt-2">
                  {progress<20?'Phase 1: Cleaning data, handling missing values, removing outliers…':
                   progress<40?'Phase 2: Removing bias, reweighting samples, SMOTE balancing…':
                   progress<60?'Phase 3: Feature selection, scaling, distribution alignment…':
                   progress<75?'Phase 4: Hyperparameter tuning, ensemble building, cross-validation…':
                   progress<90?'Phase 5: Calibrating probabilities, adjusting thresholds…':
                   'Phase 6: Packing fixed model + clean dataset into ZIP…'}
                </p>
              </div>
            )}

            {status === 'done' && outcome && (
              <div>
                {scoreCards(outcome.scoreBefore, outcome.scoreAfter, outcome.improvement, outcome)}
                <div className="flex gap-2 mt-4">
                  <button onClick={handleDownloadAgain}
                    className="flex-1 py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-all"
                    style={{background:'linear-gradient(135deg,#16a34a,#0891b2)'}}>
                    <Download size={13}/> Download ZIP Again
                  </button>
                  <button onClick={() => { setStatus('idle'); setOutcome(null) }}
                    className="px-4 py-3 rounded-xl text-muted hover:text-text transition-all"
                    style={{background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.07)'}}>
                    <RefreshCw size={13}/>
                  </button>
                </div>
                {studentMode && (outcome.improvement || 0) > 0 && (
                  <div className="mt-3 p-3 rounded-xl text-xs text-green-400" style={{background:'rgba(22,163,74,.07)',border:'1px solid rgba(22,163,74,.18)'}}>
                    🎓 <strong>Learning point:</strong> Score improved by {Number(outcome.improvement).toFixed(1)}% just from cleaning the data — that's how critical data quality is in ML.
                  </div>
                )}
              </div>
            )}

            {status === 'error' && (
              <div className="flex flex-col items-center gap-3">
                <p className="text-red-400 text-sm text-center">Mitigation failed — check that the audit was run in this session.</p>
                <button onClick={() => setStatus('idle')} className="px-4 py-2 rounded-xl text-xs text-muted border border-border hover:text-text transition-all">Try Again</button>
              </div>
            )}

            {!uploadId && status === 'idle' && (
              <p className="text-center text-xs text-muted mt-2">Re-run the audit in this session to enable one-click mitigation.</p>
            )}
          </>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            EMAIL TAB
        ════════════════════════════════════════════════════════════════════ */}
        {tab === 'email' && (
          <div>
            {/* SMTP status badge */}
            {emailStatus !== null && (
              <div className="mb-4 flex items-center gap-2 p-3 rounded-xl text-xs"
                style={emailStatus.configured
                  ? {background:'rgba(22,163,74,.07)',border:'1px solid rgba(22,163,74,.18)'}
                  : {background:'rgba(220,38,38,.07)',border:'1px solid rgba(220,38,38,.2)'}}>
                {emailStatus.configured ? (
                  <>
                    <CheckCircle size={12} className="text-green-400 flex-shrink-0"/>
                    <span className="text-green-400 font-semibold">Email configured</span>
                    <span className="text-slate-400 ml-1">via {emailStatus.host}</span>
                  </>
                ) : (
                  <>
                    <AlertOctagon size={12} className="text-red-400 flex-shrink-0"/>
                    <span className="text-red-400 font-semibold">Email not configured</span>
                    <span className="text-slate-500 ml-1">— set SMTP_USER + SMTP_PASS in server/.env</span>
                  </>
                )}
              </div>
            )}

            {/* Description */}
            <div className="mb-4 p-4 rounded-xl" style={{background:'rgba(8,145,178,.06)',border:'1px solid rgba(8,145,178,.18)'}}>
              <div className="flex items-start gap-2.5">
                <Mail size={14} className="text-cyan-400 mt-0.5 flex-shrink-0"/>
                <div>
                  <div className="text-xs font-bold text-cyan-400 mb-1">How it works</div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    FairView will apply all {autoCount} mitigations, retrain the model on the cleaned data,
                    pack everything into a ZIP, and <strong className="text-cyan-400">email it directly to you</strong> —
                    no manual download required. Perfect for sharing results with your team or keeping a copy.
                  </p>
                </div>
              </div>
            </div>

            {/* Email input */}
            <div className="mb-4">
              <label className="block text-xs font-bold text-text uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <AtSign size={11} className="text-violet-400"/> Recipient Email Address
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"/>
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setEmailResult(null) }}
                    onKeyDown={e => e.key === 'Enter' && handleSendEmail()}
                    placeholder="you@example.com"
                    disabled={emailSending || !emailStatus?.configured}
                    className="w-full rounded-xl pl-10 pr-4 py-3 text-sm text-text focus:outline-none transition-all disabled:opacity-50"
                    style={{
                      background: 'rgba(0,0,0,.35)',
                      border: '1px solid rgba(255,255,255,.08)',
                      fontFamily: 'Figtree, sans-serif',
                    }}
                    onFocus={e => e.target.style.borderColor = 'rgba(109,40,217,.5)'}
                    onBlur={e  => e.target.style.borderColor = 'rgba(255,255,255,.08)'}
                  />
                </div>
              </div>
              {studentMode && (
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  💡 Enter your university or work email. You'll receive the fixed .pkl model and cleaned .csv dataset as a ZIP attachment.
                </p>
              )}
            </div>

            {/* Send button */}
            <button onClick={handleSendEmail}
              disabled={emailSending || !email.trim() || !emailStatus?.configured || !uploadId}
              className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
              style={{background:'linear-gradient(135deg,#6d28d9,#0891b2)'}}>
              {emailSending
                ? <><RefreshCw size={14} className="animate-spin"/> Applying fixes + Sending email…</>
                : <><Send size={14}/> Apply Mitigations + Send to {email.trim() || 'Email'}</>
              }
            </button>

            {/* Progress during send */}
            {emailSending && (
              <div className="mt-4">
                <div className="h-1.5 rounded-full overflow-hidden" style={{background:'rgba(255,255,255,.06)'}}>
                  <div className="h-1.5 rounded-full shimmer" style={{width:'100%'}}/>
                </div>
                <p className="text-xs text-muted text-center mt-2">
                  Cleaning data → Retraining model → Building ZIP → Sending email…
                </p>
              </div>
            )}

            {/* Result */}
            {emailResult && (
              <div className="mt-4 p-4 rounded-xl animate-fade-in"
                style={emailResult.ok
                  ? {background:'rgba(22,163,74,.08)',border:'1px solid rgba(22,163,74,.25)'}
                  : {background:'rgba(220,38,38,.08)',border:'1px solid rgba(220,38,38,.22)'}}>
                {emailResult.ok ? (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle size={15} className="text-green-400"/>
                      <span className="text-sm font-bold text-green-400">Email sent successfully!</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed mb-3">
                      Fixed model + cleaned dataset delivered to <strong className="text-green-400">{emailResult.recipient}</strong>
                    </p>
                    {scoreCards(emailResult.score_before, emailResult.score_after, emailResult.improvement, emailResult)}
                    {studentMode && (emailResult.improvement || 0) > 0 && (
                      <div className="mt-3 text-xs text-green-400 leading-relaxed">
                        🎓 Score improved by {Number(emailResult.improvement).toFixed(1)}% — check your inbox to access the fixed files!
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <AlertOctagon size={14} className="text-red-400"/>
                      <span className="text-sm font-bold text-red-400">Email failed</span>
                    </div>
                    <p className="text-xs text-slate-400">{emailResult.error}</p>
                    {emailResult.error?.includes('SMTP') && (
                      <div className="mt-2 p-2 rounded-lg text-xs font-mono" style={{background:'rgba(0,0,0,.3)'}}>
                        <div className="text-slate-400">Fix: edit <code className="text-violet-400">server/.env</code></div>
                        <div className="text-slate-300 mt-1">SMTP_USER=you@gmail.com</div>
                        <div className="text-slate-300">SMTP_PASS=your_app_password</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Not configured help */}
            {emailStatus && !emailStatus.configured && (
              <div className="mt-4 p-4 rounded-xl" style={{background:'rgba(0,0,0,.25)',border:'1px solid rgba(255,255,255,.06)'}}>
                <div className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                  <Wrench size={11} className="text-amber-400"/> Setup Instructions
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  Add these variables to <code className="text-violet-400">server/.env</code>, then restart Docker:
                </p>
                <pre className="text-xs font-mono text-slate-300 leading-relaxed p-3 rounded-lg" style={{background:'rgba(0,0,0,.4)'}}>
{`SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=FairView <you@gmail.com>`}
                </pre>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  For Gmail: enable 2FA → <strong>Google Account → Security → App Passwords</strong> → generate a 16-char app password.
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  )
}

// ─── Student Grade Banner ─────────────────────────────────────────────────────
function StudentGradeBanner({ summary }) {
  const gs = summary?.student_summary
  if (!gs) return null
  const grade = gs.overall_grade || 'C'
  const colors = { A:'#16a34a', B:'#0891b2', C:'#d97706', D:'#dc2626' }
  const labels = { A:'Excellent!', B:'Good',    C:'Needs Work', D:'Major Issues' }
  const c = colors[grade] || colors.C

  return (
    <div className="rounded-2xl p-5" style={{background:`${c}09`,border:`1px solid ${c}25`}}>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 font-display text-3xl font-bold"
          style={{background:`${c}18`,border:`2px solid ${c}40`,color:c}}>
          {grade}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Award size={14} style={{color:c}}/>
            <span className="font-bold text-white">{labels[grade]} — Model Grade: {grade}</span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">{gs.one_liner}</p>
          {gs.auto_fixes_available>0 && (
            <div className="mt-2 flex items-center gap-2">
              <Sparkles size={11} style={{color:c}}/>
              <span className="text-xs font-semibold" style={{color:c}}>{gs.auto_fixes_available} issues can be fixed automatically in Mitigation Studio below</span>
            </div>
          )}
        </div>
      </div>
      {gs.learning_points?.length>0 && (
        <div className="mt-4 pt-4 border-t" style={{borderColor:'rgba(255,255,255,.06)'}}>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <BookMarked size={11}/> Key Learning Points
          </div>
          <div className="space-y-1.5">
            {gs.learning_points.map((lp,i)=>(
              <div key={i} className="flex items-start gap-2 text-xs text-slate-400">
                <span className="text-base leading-none mt-0.5">{['📌','💡','🔑'][i%3]}</span>
                <span className="leading-relaxed">{lp}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Mitigation card (expandable) ─────────────────────────────────────────────
const MITIG_EX = {
  fill_median:    {steps:["df[col].fillna(df[col].median(), inplace=True)","Or: SimpleImputer(strategy='median').fit_transform(X)"],improvement:'5–15% accuracy gain'},
  drop_duplicates:{steps:["df.drop_duplicates(inplace=True)","print(f'{n_before-n_after} rows removed')"],improvement:'Prevents inflated metrics'},
  cap_outliers:   {steps:["Q1,Q3=df[col].quantile([.25,.75]); IQR=Q3-Q1","df[col]=df[col].clip(Q1-1.5*IQR, Q3+1.5*IQR)"],improvement:'Up to 10% stability improvement'},
  smote:          {steps:["from imblearn.over_sampling import SMOTE","X_res,y_res=SMOTE(random_state=42).fit_resample(X,y)"],improvement:'20–40% recall on minority class'},
  drop_leakage:   {steps:["df.drop(columns=[col], inplace=True)","Rebuild train/test split after removal"],improvement:'Critical — prevents false accuracy'},
  default:        {steps:["Review the feature carefully","Apply sklearn preprocessing pipeline"],improvement:'Varies by issue'},
}
function getMitigEx(fixKey) { return MITIG_EX[fixKey] || MITIG_EX.default }

function MitigationCard({ item, idx, studentMode }) {
  const [open,setOpen]=useState(false)
  const color=item.priority==='critical'||item.priority==='high'?'danger':item.priority==='warning'||item.priority==='medium'?'amber':'success'
  const catColor={'Data Quality':'cyan','Performance':'brand','Risk':'amber','Compliance':'danger'}
  const ex=getMitigEx(item.fix_key||'default')
  const bg={danger:'rgba(220,38,38,.08) border-red-500/20',amber:'rgba(217,119,6,.08) border-amber-500/20',success:'rgba(22,163,74,.08) border-green-500/20'}
  return (
    <div className={`border rounded-xl transition-all overflow-hidden ${bg[color]}`}>
      <div className="flex gap-4 p-4 cursor-pointer" onClick={()=>setOpen(o=>!o)}>
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0
          ${color==='danger'?'bg-red-500/15 text-red-400 border border-red-500/30':color==='amber'?'bg-amber-500/15 text-amber-400 border border-amber-500/30':'bg-green-500/15 text-green-400 border border-green-500/30'}`}>
          {idx}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge level={item.priority}/>
            <Tag color={catColor[item.category]||'brand'}>{item.category}</Tag>
            {item.auto_fixable&&<span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{background:'rgba(22,163,74,.15)',border:'1px solid rgba(22,163,74,.3)',color:'#86efac'}}>⚡ Auto-fixable</span>}
            <span className="text-text text-sm font-medium">{item.issue}</span>
            {item.column&&item.column!=='All'&&item.column!=='Model'&&<code className="text-xs text-cyan-400 font-mono">({item.column})</code>}
          </div>
          <p className="text-muted text-sm leading-relaxed">{item.action}</p>
        </div>
        {open?<ChevronUp size={13} className="text-muted flex-shrink-0 self-start mt-1"/>:<ChevronDown size={13} className="text-muted flex-shrink-0 self-start mt-1"/>}
      </div>
      {open&&(
        <div className="px-4 pb-4 border-t pt-4 animate-fade-in" style={{borderColor:'rgba(255,255,255,.05)'}}>
          <div className="rounded-xl p-4 space-y-3" style={{background:'rgba(0,0,0,.25)'}}>
            <div className="flex items-center gap-2 mb-2">
              <CheckSquare size={12} className="text-violet-400"/>
              <span className="text-xs font-bold text-violet-400 uppercase tracking-wider">Code Example</span>
            </div>
            {ex.steps.map((s,i)=>(
              <div key={i} className="flex items-start gap-2">
                <span className="text-xs text-violet-400/50 font-mono mt-0.5 w-4 flex-shrink-0">{i+1}.</span>
                <code className="text-xs text-slate-300 leading-relaxed font-mono">{s}</code>
              </div>
            ))}
            <div className="flex items-center gap-2 mt-2 pt-2 border-t" style={{borderColor:'rgba(255,255,255,.06)'}}>
              <TrendingUp size={11} className="text-green-400"/>
              <span className="text-xs text-green-400">Expected: {ex.improvement}</span>
            </div>
          </div>
          {studentMode && item.student_tip && (
            <div className="mt-3 flex items-start gap-2 p-3 rounded-xl text-xs text-slate-400 leading-relaxed" style={{background:'rgba(22,163,74,.05)',border:'1px solid rgba(22,163,74,.12)'}}>
              <GraduationCap size={11} className="text-green-400 mt-0.5 flex-shrink-0"/>
              <span>{item.student_tip}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Feature explanation ──────────────────────────────────────────────────────
function FeatureCard({ name, value, rank }) {
  const [open,setOpen]=useState(false)
  const pct=(value*100).toFixed(1); const isTop=rank===1
  return (
    <div className={`p-3 rounded-xl border transition-all cursor-pointer ${isTop?'border-amber-500/30':'border-border hover:border-violet-500/25'}`}
      style={{background:isTop?'rgba(217,119,6,.05)':'rgba(255,255,255,.02)'}}
      onClick={()=>setOpen(o=>!o)}>
      <div className="flex items-center gap-2">
        <div className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0 ${isTop?'bg-amber-500/20 text-amber-400':'bg-white/5 text-muted'}`}>{rank}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text truncate">{name}</span>
            <span className={`text-xs font-bold ml-2 ${isTop?'text-amber-400':'text-violet-400'}`}>{pct}%</span>
          </div>
          <div className="mt-1 h-1 rounded-full" style={{background:'rgba(255,255,255,.06)'}}>
            <div className="h-1 rounded-full" style={{width:`${Math.min(100,pct)}%`,background:isTop?'#d97706':'#6d28d9'}}/>
          </div>
        </div>
        {open?<ChevronUp size={11} className="text-muted"/>:<ChevronDown size={11} className="text-muted"/>}
      </div>
      {open&&(
        <div className="mt-3 pt-3 border-t space-y-1.5 animate-fade-in" style={{borderColor:'rgba(255,255,255,.05)'}}>
          <p className="text-xs text-slate-300"><span className="text-violet-400 font-semibold">Impact: </span>{pct>30?'Very high':pct>15?'High':pct>5?'Moderate':'Low'} — {pct}% of decisions.</p>
          <p className="text-xs text-slate-400"><span className="text-cyan-400 font-semibold">Direction: </span>Higher values push predictions in a positive direction.</p>
          <p className="text-xs text-slate-400"><span className="text-amber-400 font-semibold">Why: </span>The model learned this feature was a reliable signal in training data.{isTop?' Validate against domain knowledge!':''}</p>
        </div>
      )}
    </div>
  )
}

// ─── Decision path ─────────────────────────────────────────────────────────────
function DecisionPath({ modelInfo, featureImportances }) {
  const top=featureImportances?Object.entries(featureImportances).sort((a,b)=>b[1]-a[1]).slice(0,3):[]
  const steps=[
    {label:'Input Data',sub:`${modelInfo?.n_features||'?'} features`,color:'#6d28d9',icon:'📥'},
    ...top.map(([n,v],i)=>({label:n,sub:`${(v*100).toFixed(1)}%`,color:i===0?'#e879f9':i===1?'#0891b2':'#d97706',icon:i===0?'🔑':i===1?'📊':'📌'})),
    {label:modelInfo?.family||'Model',sub:modelInfo?.task_type,color:'#6d28d9',icon:'🧠'},
    {label:'Prediction',sub:'Output',color:'#16a34a',icon:'✅'},
  ]
  return (
    <div className="flex flex-wrap items-center gap-2">
      {steps.map((s,i)=>(
        <div key={i} className="flex items-center gap-2">
          <div className="flex flex-col items-center min-w-[80px]">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl mb-1.5"
              style={{background:`${s.color}18`,border:`1px solid ${s.color}35`}}>{s.icon}</div>
            <div className="text-xs font-semibold text-text text-center leading-tight truncate w-full text-center">{s.label}</div>
            {s.sub&&<div className="text-xs text-muted text-center mt-0.5">{s.sub}</div>}
          </div>
          {i<steps.length-1&&<div className="flex-shrink-0 mb-5"><ArrowRight size={14} className="text-violet-500/40"/></div>}
        </div>
      ))}
    </div>
  )
}

// ─── Viz Window ───────────────────────────────────────────────────────────────
function VizWindow({ result, onClose }) {
  const [tab,setTab]=useState(0)
  const { model_info,performance,feature_importances,risk } = result
  const task=model_info?.task_type; const perf=performance?.metrics||{}
  const nh=risk?.filter(r=>r.level==='high').length||0
  const nm=risk?.filter(r=>r.level==='medium').length||0
  const nl=risk?.filter(r=>r.level==='low').length||0
  const animType=model_info?.anim_type||'linear'

  const tabs=[
    {label:'🔀 Decision Flow'},
    {label:'📊 Feature Impact'},
    {label:task==='Classification'?'🔲 Confusion Matrix':'🔵 Scatter'},
    {label:'📈 Metrics'},
    {label:'🎯 Risk Dist.'},
    {label:'🎬 Animation'},
  ]
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col animate-pop-in"
        style={{background:'#0c0c20',border:'1px solid rgba(109,40,217,.3)'}} onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{borderColor:'rgba(109,40,217,.18)'}}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{background:'rgba(109,40,217,.18)'}}>
              <Maximize2 size={14} className="text-violet-400"/>
            </div>
            <div><div className="font-bold text-white text-sm">Visualization Window</div><div className="text-xs text-muted">Interactive model analysis</div></div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 text-muted hover:text-white transition-all"><X size={15}/></button>
        </div>
        <div className="flex overflow-x-auto px-4 py-2.5 gap-1 border-b" style={{borderColor:'rgba(255,255,255,.05)'}}>
          {tabs.map((t,i)=>(
            <button key={i} onClick={()=>setTab(i)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all"
              style={tab===i?{background:'rgba(109,40,217,.2)',border:'1px solid rgba(109,40,217,.35)',color:'#c4b5fd'}:{color:'#64748b',border:'1px solid transparent'}}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-auto p-6">
          {tab===0&&(<div><h3 className="text-sm font-semibold text-violet-400 mb-4 flex items-center gap-2"><GitBranch size={13}/>Model Decision Flow</h3><DecisionPath modelInfo={model_info} featureImportances={feature_importances}/></div>)}
          {tab===1&&(<div><h3 className="text-sm font-semibold text-amber-400 mb-4">Feature Importance</h3>{feature_importances&&Object.keys(feature_importances).length>0?<FeatureImportanceChart data={feature_importances}/>:<p className="text-muted text-sm">Not available for this model type.</p>}</div>)}
          {tab===2&&(<div><h3 className="text-sm font-semibold text-cyan-400 mb-4">{task==='Classification'?'Confusion Matrix':'Actual vs Predicted'}</h3>{task==='Classification'?<ConfusionMatrix matrix={performance?.confusion_matrix} labels={performance?.class_labels||[]}/>:<ScatterPlot data={performance?.scatter_data}/>}</div>)}
          {tab===3&&(<div><h3 className="text-sm font-semibold text-green-400 mb-4">Performance Metrics</h3><MetricsBarChart metrics={perf}/></div>)}
          {tab===4&&(<div><h3 className="text-sm font-semibold text-red-400 mb-4">Risk Distribution</h3><div className="flex items-center gap-8"><RiskDonut high={nh} medium={nm} low={nl}/><div className="space-y-3">{[['High',nh,'#dc2626','rgba(220,38,38,.15)'],['Medium',nm,'#d97706','rgba(217,119,6,.15)'],['Low',nl,'#16a34a','rgba(22,163,74,.15)']].map(([l,v,c,bg])=><div key={l} className="flex items-center gap-3 px-4 py-2.5 rounded-xl" style={{background:bg}}><span className="text-2xl font-bold" style={{color:c}}>{v}</span><span className="text-sm text-slate-300">{l} Risk</span></div>)}</div></div></div>)}
          {tab===5&&(<div><h3 className="text-sm font-semibold text-fuchsia-400 mb-4">🎬 Model Behavior Animation</h3><AnimationEngine animType={animType} modelName={model_info?.family}/></div>)}
        </div>
      </div>
    </div>
  )
}

// ─── Score helpers ────────────────────────────────────────────────────────────
function calcDQScore(dq) {
  if (!dq) return 50
  let s=100
  s-=Math.min(40,(dq.n_critical||0)*15)
  s-=Math.min(20,(dq.n_warning||0)*5)
  if(dq.duplicates>0) s-=5
  return Math.max(0,s)
}
function calcOverallRisk(nh,nc,nm,nw) {
  if(nh>2||nc>2) return 'critical'
  if(nh>0||nc>0) return 'high'
  if(nm>2||nw>2) return 'medium'
  return 'low'
}

// ─── HTML report ──────────────────────────────────────────────────────────────
function genReport(result) {
  const {model_info,performance,risk,mitigation,summary}=result
  const perf=performance?.metrics||{}
  const ts=summary?.audit_ts?new Date(summary.audit_ts).toLocaleString():new Date().toLocaleString()
  const acc=model_info?.task_type==='Classification'?(perf.Accuracy||0):(perf.R2||0)
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>FairView Report</title>
<style>body{font-family:system-ui,sans-serif;background:#06061a;color:#e2e8f0;padding:32px;line-height:1.6}
h1{font-size:2rem;background:linear-gradient(135deg,#6d28d9,#0891b2);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
h2{font-size:1.1rem;color:#a78bfa;margin:28px 0 12px;border-bottom:1px solid #1c1c38;padding-bottom:8px}
.card{background:#111128;border:1px solid #1c1c38;border-radius:12px;padding:16px;margin:8px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.stat{text-align:center}.stat .v{font-size:1.8rem;font-weight:700;color:#8b5cf6}.stat .l{font-size:.8rem;color:#44446a}
table{width:100%;border-collapse:collapse;font-size:.85rem}th{text-align:left;padding:8px;background:#0c0c20;color:#44446a}
td{padding:8px;border-bottom:1px solid #1c1c38}
.h{background:rgba(220,38,38,.15);color:#f87171;border:1px solid rgba(220,38,38,.3);padding:2px 8px;border-radius:20px;font-size:.75rem}
.m{background:rgba(217,119,6,.15);color:#fbbf24;border:1px solid rgba(217,119,6,.3);padding:2px 8px;border-radius:20px;font-size:.75rem}
.l2{background:rgba(22,163,74,.15);color:#86efac;border:1px solid rgba(22,163,74,.3);padding:2px 8px;border-radius:20px;font-size:.75rem}
</style></head><body>
<h1>FairView Audit Report</h1>
<p style="color:#44446a">${ts} · ${model_info?.model_name||'?'} · ${model_info?.task_type||'?'} · Grade: <strong style="color:#8b5cf6">${summary?.student_summary?.overall_grade||'?'}</strong></p>
<h2>Model Summary</h2>
<div class="grid">
<div class="card stat"><div class="v">${model_info?.family||'?'}</div><div class="l">Family</div></div>
<div class="card stat"><div class="v">${(acc*100).toFixed(1)}%</div><div class="l">${model_info?.task_type==='Classification'?'Accuracy':'R²'}</div></div>
<div class="card stat"><div class="v">${summary?.n_high_risk||0}</div><div class="l">High Risks</div></div>
<div class="card stat"><div class="v">${summary?.n_auto_fixable||0}</div><div class="l">Auto-Fixable</div></div>
</div>
<h2>Risk Items</h2><table><tr><th>Risk</th><th>Level</th><th>Detail</th></tr>
${(risk||[]).map(r=>`<tr><td>${r.risk}</td><td><span class="${r.level==='high'?'h':r.level==='medium'?'m':'l2'}">${r.level}</span></td><td>${r.detail}</td></tr>`).join('')}
</table>
<h2>Mitigation Plan</h2><table><tr><th>#</th><th>Issue</th><th>Auto?</th><th>Action</th></tr>
${(mitigation||[]).map((m,i)=>`<tr><td>${i+1}</td><td>${m.issue}</td><td>${m.auto_fixable?'✅':'Manual'}</td><td style="font-size:.8rem">${m.action}</td></tr>`).join('')}
</table>
<p style="color:#1c1c38;font-size:.75rem;margin-top:36px">FairView v3 · Generated ${ts}</p></body></html>`
}

// ── Metric meta ───────────────────────────────────────────────────────────────
const MM = {
  Accuracy: {definition:'% of all predictions that were correct.',example:'0.90 = 9 out of 10 correct.',how:'Higher is better, but can be misleading on imbalanced data.',color:'brand'},
  Precision:{definition:'Of all "positive" predictions, how many were actually positive?',example:'0.85 = 85% of "approved" decisions were truly correct.',how:'High precision = fewer false alarms. Crucial in fraud detection.',color:'cyan'},
  Recall:   {definition:'Of all real positives, how many did the model find?',example:'0.75 = model caught 75% of fraud cases. 25% were missed.',how:'High recall = fewer missed positives. Crucial in medical diagnosis.',color:'cyan'},
  F1_Score: {definition:'Harmonic mean of Precision and Recall — best single metric for imbalanced data.',example:'0.80 F1 = good balance of catching positives without too many false alarms.',how:'Above 0.7 is generally acceptable for production use.',color:'success'},
  AUC_ROC:  {definition:'Model\'s ability to rank positives above negatives across all thresholds.',example:'0.95 = model ranks a true positive above a negative 95% of the time.',how:'1.0 = perfect. 0.5 = random. Below 0.6 = not useful.',color:'amber'},
  R2:       {definition:'How much of the target variable\'s variation the model explains.',example:'0.85 = model explains 85% of house price variation.',how:'1.0 = perfect. 0.0 = just predicting the mean. Negative = worse than mean.',color:'brand'},
  MAE:      {definition:'Average absolute error between predictions and actual values.',example:'MAE=500 on house prices = off by $500 on average.',how:'Lower is better. In the same unit as the target.',color:'cyan'},
  RMSE:     {definition:'Like MAE but penalizes large errors more heavily.',example:'RMSE=800 = some large errors are skewing the average.',how:'Lower is better. Always >= MAE. Gap shows outlier predictions.',color:'amber'},
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN RESULTS PAGE
// ══════════════════════════════════════════════════════════════════════════════
export default function Results() {
  const { result, uploadId, auditConfig, studentMode, setStudentMode } = useAudit()
  const navigate = useNavigate()
  const { toasts, add:addToast, remove } = useToast()
  const [showViz, setShowViz] = useState(false)

  useEffect(()=>{
    if (!result) return
    const t=setTimeout(()=>{
      const html=genReport(result)
      const blob=new Blob([html],{type:'text/html'})
      const url=URL.createObjectURL(blob); const a=document.createElement('a')
      a.href=url; a.download=`fairview_report_${new Date().toISOString().slice(0,10)}.html`; a.click()
      URL.revokeObjectURL(url)
      addToast('Audit report downloaded automatically','success','📥')
    },1200)
    return ()=>clearTimeout(t)
  },[])

  if (!result) return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 gap-4">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{background:'rgba(109,40,217,.12)',border:'1px solid rgba(109,40,217,.3)'}}>
        <Eye size={26} className="text-violet-400"/>
      </div>
      <h2 className="font-display text-2xl text-white tracking-display">No Audit Results</h2>
      <p className="text-muted text-sm">Run an audit to see results.</p>
      <button onClick={()=>navigate('/audit')} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white glow-brand hover:opacity-90 transition-all" style={{background:'linear-gradient(135deg,#6d28d9,#4c1d95)'}}>Run Audit →</button>
    </div>
  )

  const { model_info,data_quality,performance,feature_importances,bias,risk,mitigation,summary } = result
  const task=model_info?.task_type; const perf=performance?.metrics||{}
  const nh=risk?.filter(r=>r.level==='high').length||0
  const nm=risk?.filter(r=>r.level==='medium').length||0
  const nl=risk?.filter(r=>r.level==='low').length||0
  const dqScore=calcDQScore(data_quality)
  const overallRisk=calcOverallRisk(nh,summary?.n_critical_dq||0,nm,summary?.n_warning_dq||0)
  const sortedFeat=feature_importances?Object.entries(feature_importances).sort((a,b)=>b[1]-a[1]):[]
  const accuracy=task==='Classification'?perf.Accuracy:perf.R2
  const autoCount=summary?.n_auto_fixable||0

  function exportJSON() {
    const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob); const a=document.createElement('a')
    a.href=url; a.download=`fairview_audit_${new Date().toISOString().slice(0,10)}.json`; a.click()
    URL.revokeObjectURL(url)
    addToast('JSON exported','info','📄')
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 animate-fade-in">
      <Toast toasts={toasts} remove={remove}/>
      {showViz&&<VizWindow result={result} onClose={()=>setShowViz(false)}/>}

      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl text-white tracking-display">Audit Results</h1>
          <p className="text-muted text-xs mt-0.5">{summary?.audit_ts?new Date(summary.audit_ts).toLocaleString():''} · {summary?.processing_time_s?.toFixed(1)}s</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <button onClick={()=>setStudentMode(s=>!s)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
            style={studentMode?{background:'rgba(22,163,74,.12)',border:'1px solid rgba(22,163,74,.3)',color:'#86efac'}:{background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.07)',color:'#64748b'}}>
            <BookOpen size={11}/>{studentMode?'Student Mode ON':'Student Mode'}
          </button>
          <button onClick={()=>setShowViz(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all" style={{background:'rgba(109,40,217,.1)',border:'1px solid rgba(109,40,217,.28)',color:'#a78bfa'}}>
            <Maximize2 size={13}/>Visualize
          </button>
          <button onClick={exportJSON} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-muted hover:text-text transition-all" style={{background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.07)'}}>
            <FileText size={13}/>JSON
          </button>
          <button onClick={()=>navigate('/audit')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 transition-all" style={{background:'linear-gradient(135deg,#6d28d9,#4c1d95)'}}>
            <RefreshCw size={13}/>New Audit
          </button>
        </div>
      </div>

      {/* Student grade banner */}
      {studentMode && <StudentGradeBanner summary={summary}/>}

      {/* Summary banner */}
      <div className="rounded-2xl overflow-hidden" style={{background:'linear-gradient(135deg,rgba(109,40,217,.1),rgba(8,145,178,.05))',border:'1px solid rgba(109,40,217,.22)'}}>
        <div className="px-6 py-4 flex items-center flex-wrap gap-5">
          <div><div className="text-xs text-muted uppercase tracking-widest mb-0.5">Model</div>
            <div className="font-bold text-white text-lg leading-tight">{model_info?.model_name?.replace(/\(.*\)/,'').trim()||'—'}</div>
            <div className="text-xs text-violet-400 mt-0.5">{model_info?.family} · {model_info?.task_type}</div>
          </div>
          <div className="w-px h-10 bg-border hidden sm:block"/>
          <div><div className="text-xs text-muted uppercase tracking-widest mb-0.5">{task==='Classification'?'Accuracy':'R² Score'}</div>
            <div className="font-bold text-2xl" style={{color:accuracy>=0.8?'#16a34a':accuracy>=0.6?'#d97706':'#dc2626'}}>
              {task==='Classification'?`${((accuracy||0)*100).toFixed(1)}%`:(accuracy||0).toFixed(4)}
            </div>
          </div>
          <div className="w-px h-10 bg-border hidden sm:block"/>
          <div><div className="text-xs text-muted uppercase tracking-widest mb-1">Overall Risk</div><RiskLevelBadge level={overallRisk}/></div>
          <div className="w-px h-10 bg-border hidden sm:block"/>
          <div><div className="text-xs text-muted uppercase tracking-widest mb-1">Data Quality</div><DQScoreGauge score={dqScore}/></div>
          <div className="w-px h-10 bg-border hidden sm:block"/>
          <div className="ml-auto text-right">
            <div className="text-xs text-muted mb-1">Explainability</div>
            <div className="flex gap-1 flex-wrap justify-end">
              {(summary?.explainability_methods||[]).map(m=>(
                <span key={m} className="text-xs px-2 py-0.5 rounded-md font-semibold" style={{background:'rgba(109,40,217,.15)',color:'#c4b5fd',border:'1px solid rgba(109,40,217,.3)'}}>{m}</span>
              ))}
            </div>
            {autoCount>0&&<div className="text-xs mt-1.5 font-semibold text-green-400">⚡ {autoCount} auto-fixes available</div>}
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {label:'Model Detected',    val:model_info?.model_name?.slice(0,14)||'—', sub:model_info?.family,            color:'brand'},
          {label:'DQ Issues',         val:summary?.n_critical_dq??0,                sub:`${summary?.n_warning_dq||0} warnings`,color:summary?.n_critical_dq>0?'danger':'success'},
          {label:'High Risks',        val:summary?.n_high_risk??0,                  sub:`${nm} medium`,                color:summary?.n_high_risk>0?'danger':'success'},
          {label:'Auto-Fixable',      val:autoCount,                                sub:'via Mitigation Studio',        color:'cyan'},
        ].map(({label,val,sub,color})=>{
          const cc={brand:'text-violet-400 border-t-violet-500',cyan:'text-cyan-400 border-t-cyan-500',success:'text-green-400 border-t-green-500',amber:'text-amber-400 border-t-amber-500',danger:'text-red-400 border-t-red-500'}[color]||'text-violet-400 border-t-violet-500'
          return (
            <div key={label} className={`bg-card border border-border border-t-2 ${cc.split(' ')[1]} rounded-xl p-4 card-lift`}>
              <div className={`text-2xl font-bold ${cc.split(' ')[0]}`}>{val}</div>
              <div className="text-sm font-semibold text-text mt-1">{label}</div>
              <div className="text-xs text-muted">{sub}</div>
            </div>
          )
        })}
      </div>

      {/* 🎓 Plain English */}
      <Collapsible title="Plain English Summary" icon={Lightbulb} accent="cyan"
        badge={<Tag color="cyan">Non-technical</Tag>} defaultOpen={true}
        studentTip="This section explains everything in simple words — perfect for presentations, managers, or anyone new to ML.">
        <div className="space-y-2.5 mb-5">
          {[
            {icon:Brain,  c:'#6d28d9', t:`This is a ${model_info?.family||'ML'} model that ${task==='Classification'?'classifies data into categories':'predicts numeric values'}.`},
            {icon:Activity,c:'#0891b2', t:`It achieves ${task==='Classification'?((accuracy||0)*100).toFixed(1)+'% accuracy':((accuracy||0).toFixed(3)+' R²')}, which is considered ${accuracy>=0.85?'excellent':accuracy>=0.7?'good':accuracy>=0.55?'fair':'below average'} for this type of task.`},
            sortedFeat[0]?{icon:Star, c:'#d97706', t:`"${sortedFeat[0][0]}" is the single most influential factor — it drives ${(sortedFeat[0][1]*100).toFixed(1)}% of all predictions.`}:null,
            {icon:Shield, c:nh>0?'#dc2626':'#16a34a', t:nh>0?`⚠️ There are ${nh} high-risk issues that need fixing before this model goes into production.`:'✅ No critical issues found — this model appears ready for deployment with minor fixes.'},
            autoCount>0?{icon:Zap, c:'#6d28d9', t:`Great news: ${autoCount} of the detected issues can be fixed automatically by clicking "Apply Mitigations" below — you'll get a better model and clean dataset.`}:null,
          ].filter(Boolean).map(({icon:I,c,t},i)=>(
            <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{background:`${c}08`,border:`1px solid ${c}15`}}>
              <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{background:`${c}15`}}>
                <I size={13} style={{color:c}}/>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{t}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 pt-5 border-t" style={{borderColor:'rgba(255,255,255,.05)'}}>
          <div className="flex items-center gap-2 mb-3"><GitBranch size={13} className="text-violet-400"/><span className="text-xs font-bold text-violet-400">HOW THIS MODEL MAKES A DECISION</span></div>
          <div className="p-4 rounded-xl overflow-x-auto" style={{background:'rgba(0,0,0,.2)'}}><DecisionPath modelInfo={model_info} featureImportances={feature_importances}/></div>
        </div>
      </Collapsible>

      {/* 🔧 Mitigation Studio */}
      <MitigationStudio result={result} uploadId={uploadId} auditConfig={auditConfig||{targetColumn:'target',sensitiveAttrs:''}} addToast={addToast} studentMode={studentMode}/>

      {/* 🔍 Model Detection */}
      <Collapsible title="Model Detection" icon={Eye} accent="brand" badge={<Tag color="brand">{model_info?.family}</Tag>}
        studentTip="Automatically identified what type of AI model you uploaded, its complexity, and whether it can explain its decisions.">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
          {[['Model Class',model_info?.model_name,'brand'],['Task Type',model_info?.task_type,'amber'],['Family',model_info?.family,'cyan'],
            ['Complexity',model_info?.complexity,model_info?.complexity==='High'?'danger':model_info?.complexity==='Medium'?'amber':'success'],
            ['Interpretable',model_info?.interpretable?'✅ Yes':'❌ No',model_info?.interpretable?'success':'danger'],
            ['Student Level',model_info?.difficulty||'?','cyan'],
          ].map(([l,v,c])=>{
            const cm={brand:'text-violet-400',amber:'text-amber-400',cyan:'text-cyan-400',danger:'text-red-400',success:'text-green-400'}
            return (<div key={l} className="bg-bg border border-border rounded-xl p-4"><div className="text-xs text-muted mb-1">{l}</div><div className={`font-semibold text-sm ${cm[c]||'text-text'}`}>{v||'—'}</div></div>)
          })}
        </div>
        <HyperParams params={model_info?.hyperparameters}/>
      </Collapsible>

      {/* 🧪 Data Quality */}
      <Collapsible title="Data Quality Check" icon={Database} accent="cyan"
        badge={<Badge level={data_quality?.n_critical>0?'critical':data_quality?.n_warning>0?'warning':'low'}/>}
        studentTip="Scanned your dataset for 10 types of issues: missing values, duplicates, outliers, class imbalance, data leakage, and more. Each issue gets a fix suggestion.">
        <div className="flex items-center gap-5 mb-5 p-4 rounded-xl" style={{background:'rgba(8,145,178,.05)',border:'1px solid rgba(8,145,178,.15)'}}>
          <DQScoreGauge score={dqScore}/>
          <div>
            <div className="font-bold text-white text-lg">Data Quality Score: <span className="text-cyan-400">{dqScore}/100</span></div>
            <p className="text-sm text-muted mt-1">{dqScore>=80?'✅ Excellent — minimal issues':'⚠️ Some issues found that may affect accuracy.'}</p>
            <div className="flex gap-4 mt-1.5 text-xs text-muted">
              <span>{(data_quality?.rows||0).toLocaleString()} rows</span>
              <span>{data_quality?.cols||0} columns</span>
              <span>{data_quality?.duplicates||0} duplicates</span>
            </div>
          </div>
        </div>
        {data_quality?.issues?.length>0&&(
          <div className="overflow-auto mb-5 rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead><tr style={{background:'rgba(0,0,0,.3)'}}>
                {['Check','Column','Value','Severity','Quick Fix'].map(h=><th key={h} className="text-left p-3 text-muted text-xs uppercase tracking-wider">{h}</th>)}
              </tr></thead>
              <tbody>
                {data_quality.issues.map((iss,i)=>(
                  <tr key={i} className="border-t border-border/50 hover:bg-white/[.015]">
                    <td className="p-3 text-text">{iss.check}</td>
                    <td className="p-3 font-mono text-cyan-400 text-xs">{iss.column}</td>
                    <td className="p-3 text-muted font-mono text-xs">{iss.value}</td>
                    <td className="p-3"><Badge level={iss.severity}/></td>
                    <td className="p-3 text-xs text-slate-400">{iss.auto_fixable!==false?<span className="text-green-400 font-semibold">⚡ Auto-fixable</span>:'Manual fix'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Missing Values</div><MissingChart data={data_quality?.missing_chart}/></div>
          <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Outlier % (IQR)</div><OutlierChart data={data_quality?.outlier_chart}/></div>
          <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Class Distribution</div><ClassDistPie data={data_quality?.class_distribution}/></div>
        </div>
      </Collapsible>

      {/* 📈 Performance Metrics */}
      <Collapsible title="Performance Metrics" icon={BarChart2} accent="amber"
        badge={task==='Classification'?<Tag color="amber">Acc: {(perf.Accuracy||0).toFixed(3)}</Tag>:<Tag color="amber">R²: {(perf.R2||0).toFixed(3)}</Tag>}
        studentTip="Click any metric card to learn what it means, see a real-world example, and understand whether your score is good or bad.">
        <div className="mb-2 text-xs text-muted flex items-center gap-1.5"><HelpCircle size={11}/>Click any card to expand its explanation</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
          {task==='Classification'?(<>
            <MetricTooltipCard label="Accuracy"  value={(perf.Accuracy||0).toFixed(4)}  color="brand"   {...MM.Accuracy}/>
            <MetricTooltipCard label="Precision" value={(perf.Precision||0).toFixed(4)} color="cyan"    {...MM.Precision}/>
            <MetricTooltipCard label="Recall"    value={(perf.Recall||0).toFixed(4)}    color="cyan"    {...MM.Recall}/>
            <MetricTooltipCard label="F1 Score"  value={(perf.F1_Score||0).toFixed(4)}  color="success" {...MM.F1_Score}/>
            {perf.AUC_ROC!=null&&<MetricTooltipCard label="AUC-ROC"  value={(perf.AUC_ROC||0).toFixed(4)} color="amber" {...MM.AUC_ROC}/>}
          </>):(<>
            <MetricTooltipCard label="R² Score" value={(perf.R2||0).toFixed(4)}   color="brand" {...MM.R2}/>
            <MetricTooltipCard label="MAE"       value={(perf.MAE||0).toFixed(4)}  color="cyan"  {...MM.MAE}/>
            <MetricTooltipCard label="RMSE"      value={(perf.RMSE||0).toFixed(4)} color="amber" {...MM.RMSE}/>
          </>)}
        </div>
        {task==='Classification'?(
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Confusion Matrix</div><ConfusionMatrix matrix={performance?.confusion_matrix} labels={performance?.class_labels||[]}/></div>
            <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Metrics Overview</div><MetricsBarChart metrics={perf}/></div>
          </div>
        ):(
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Actual vs Predicted</div><ScatterPlot data={performance?.scatter_data}/></div>
            <div><div className="text-xs text-muted uppercase tracking-wider mb-2">Residual Plot</div><ResidualPlot data={performance?.residual_data}/></div>
          </div>
        )}
      </Collapsible>

      {/* ⭐ Feature Importances */}
      {sortedFeat.length>0&&(
        <Collapsible title="Feature Importances" icon={Star} accent="pink"
          badge={<Tag color="brand">Top {sortedFeat.length}</Tag>}
          studentTip="Feature importance shows which inputs matter most to the model. Click each feature to understand WHY it's important and what direction it pushes predictions.">
          <div className="mb-2 text-xs text-muted flex items-center gap-1.5"><HelpCircle size={11}/>Click any feature for a detailed explanation</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-5">
            {sortedFeat.map(([name,value],i)=><FeatureCard key={name} name={name} value={value} rank={i+1}/>)}
          </div>
          {sortedFeat[0]&&(
            <div className="p-4 rounded-xl" style={{background:'rgba(217,119,6,.06)',border:'1px solid rgba(217,119,6,.2)'}}>
              <div className="flex items-center gap-2 mb-1.5"><Star size={12} className="text-amber-400"/><span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Top Feature Insight</span></div>
              <p className="text-sm text-slate-300 leading-relaxed">
                <strong className="text-amber-400">"{sortedFeat[0][0]}"</strong> controls {(sortedFeat[0][1]*100).toFixed(1)}% of the model's decisions.
                Validate this aligns with real-world domain knowledge before deployment.
              </p>
            </div>
          )}
        </Collapsible>
      )}

      {/* 🛡 Bias */}
      <Collapsible title="Bias & Fairness Analysis" icon={Shield} accent="success"
        badge={<Badge level={bias?.some(b=>b.risk==='high')?'high':bias?.some(b=>b.risk==='medium')?'medium':'low'}/>}
        studentTip="Checks if the model treats different groups fairly. A biased model might work great for one group but poorly for another — like a hiring tool that discriminates by gender.">
        {bias?.length?(
          <div className="space-y-3">
            {bias.map((b,i)=>(
              <div key={i} className="p-4 rounded-xl border" style={{background:b.risk==='high'?'rgba(220,38,38,.05)':b.risk==='medium'?'rgba(217,119,6,.05)':'rgba(22,163,74,.05)',borderColor:b.risk==='high'?'rgba(220,38,38,.25)':b.risk==='medium'?'rgba(217,119,6,.25)':'rgba(22,163,74,.25)'}}>
                <div className="flex items-center gap-3 mb-2 flex-wrap"><Badge level={b.risk}/><span className="font-semibold text-sm text-text">{b.check}</span><Tag color="cyan">{b.feature}</Tag></div>
                <p className="text-muted text-sm">{b.detail}</p>
                {b.group_scores&&<div className="mt-3 flex gap-2 flex-wrap">{Object.entries(b.group_scores).map(([g,s])=><span key={g} className="text-xs font-mono bg-bg border border-border rounded px-2 py-1"><span className="text-muted">{g}:</span> <span className="text-text">{s}</span></span>)}</div>}
                {studentMode&&b.student_tip&&<p className="mt-2 text-xs text-slate-400 leading-relaxed" style={{borderTop:'1px solid rgba(255,255,255,.04)',paddingTop:'8px'}}>🎓 {b.student_tip}</p>}
              </div>
            ))}
          </div>
        ):(
          <div className="text-center py-8 text-green-400"><CheckCircle size={28} className="mx-auto mb-2 opacity-60"/><p className="text-sm">No bias detected. Add sensitive attributes for group fairness checks.</p></div>
        )}
      </Collapsible>

      {/* ⚠️ Risk */}
      <Collapsible title="Risk & Compliance" icon={AlertTriangle} accent="danger"
        badge={<Badge level={nh>0?'high':nm>0?'medium':'low'}/>}
        studentTip="Risk flags identify problems that could cause the model to fail in production — overfitting, low sample size, regulatory issues, and more.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {risk?.map((r,i)=>(
              <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl border" style={{background:r.level==='high'?'rgba(220,38,38,.05)':r.level==='medium'?'rgba(217,119,6,.05)':'rgba(22,163,74,.05)',borderColor:r.level==='high'?'rgba(220,38,38,.22)':r.level==='medium'?'rgba(217,119,6,.22)':'rgba(22,163,74,.22)'}}>
                <div className="flex-shrink-0 mt-0.5">{r.level==='high'?<XCircle size={14} className="text-red-400"/>:r.level==='medium'?<AlertCircle size={14} className="text-amber-400"/>:<CheckCircle size={14} className="text-green-400"/>}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap"><span className="font-semibold text-sm text-text">{r.risk}</span><Badge level={r.level}/></div>
                  <p className="text-xs text-muted">{r.detail}</p>
                  {studentMode&&r.student_tip&&<p className="mt-1.5 text-xs text-slate-500 leading-relaxed">🎓 {r.student_tip}</p>}
                </div>
                <span className="ml-auto text-xs font-mono text-muted flex-shrink-0">{r.score}</span>
              </div>
            ))}
          </div>
          <div><div className="text-xs text-muted uppercase tracking-wider mb-3">Risk Distribution</div><RiskDonut high={nh} medium={nm} low={nl}/></div>
        </div>
      </Collapsible>

      {/* ⚡ Mitigation Plan */}
      <Collapsible title="Full Mitigation Plan" icon={Zap} accent="brand"
        badge={<span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{background:'rgba(109,40,217,.15)',color:'#c4b5fd',border:'1px solid rgba(109,40,217,.3)'}}>{mitigation?.length} actions · {autoCount} auto</span>}
        studentTip="Every issue gets a prioritised fix with example code. Auto-fixable issues (marked ⚡) can be applied instantly in the Mitigation Studio above. Click any card to expand the code example.">
        <div className="mb-3 text-xs text-muted flex items-center gap-1.5"><ChevronDown size={11}/>Click any item to expand code example + expected improvement</div>
        {mitigation?.length?(
          <div className="space-y-2">
            {mitigation.map((m,i)=><MitigationCard key={i} item={m} idx={i+1} studentMode={studentMode}/>)}
          </div>
        ):(
          <div className="text-center py-8 text-green-400"><CheckCircle size={28} className="mx-auto mb-2 opacity-60"/><p className="text-sm">No mitigations needed — model looks healthy!</p></div>
        )}
      </Collapsible>

      {/* Complete banner */}
      <div className="rounded-2xl p-6 text-center" style={{background:'linear-gradient(135deg,rgba(109,40,217,.1),rgba(8,145,178,.05))',border:'1px solid rgba(109,40,217,.22)'}}>
        <div className="text-2xl mb-1">🎯</div>
        <h2 className="font-display text-xl text-white mb-1 tracking-display">Audit Complete</h2>
        <p className="text-muted text-sm">{summary?.n_critical_dq} critical DQ · {summary?.n_high_risk} high risks · {summary?.n_mitigations} mitigations · {autoCount} auto-fixable</p>
        <div className="flex items-center justify-center gap-3 mt-4 flex-wrap">
          <button onClick={()=>setShowViz(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all" style={{background:'rgba(109,40,217,.15)',border:'1px solid rgba(109,40,217,.3)',color:'#a78bfa'}}>
            <Maximize2 size={12}/> Open Visualization
          </button>
        </div>
      </div>
    </div>
  )
}
