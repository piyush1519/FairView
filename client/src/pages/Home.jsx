import { Link } from 'react-router-dom'
import { Zap, Shield, BarChart2, AlertTriangle, ChevronRight, Eye,
         Brain, Target, Activity, Layers, GitBranch, Cpu, Upload } from 'lucide-react'

const features = [
  { icon: Eye,           color: '#6d28d9', title: 'Auto Model Detection',      desc: '40+ model families auto-identified — Decision Tree, Random Forest, Gradient Boosting, Neural Network, SVM, KNN, Linear, and Ensemble Pipelines.' },
  { icon: Brain,         color: '#0891b2', title: 'Unified Explainability AI',  desc: 'SHAP, LIME, and PDP run together in one engine. Every prediction is explained without touching model accuracy.' },
  { icon: BarChart2,     color: '#d97706', title: 'Full-Precision Metrics',     desc: 'Classification (Accuracy, F1, AUC-ROC) and regression (R², MAE, RMSE) computed at full precision — Accuracy Priority Mode by default.' },
  { icon: Shield,        color: '#16a34a', title: 'Bias & Fairness Analysis',   desc: 'Group disparity across sensitive attributes, feature dominance checks, prediction skew detection with severity flags.' },
  { icon: AlertTriangle, color: '#d97706', title: 'Risk & Compliance',          desc: 'Overfitting detection, explainability gaps, EU AI Act / GDPR regulatory flags and cross-validation stability scoring.' },
  { icon: Zap,           color: '#db2777', title: 'Smart Mitigations',          desc: 'Prioritised, code-level actionable fixes with example code auto-generated for every issue across data, model, risk, and compliance.' },
  { icon: Upload,        color: '#0891b2', title: 'Chunked Upload (413-Safe)',  desc: 'Files split into 5 MB chunks with auto-retry. Handles enterprise-scale models and datasets without payload errors.' },
  { icon: GitBranch,     color: '#6d28d9', title: 'Model Animation Engine',     desc: 'Animated, interactive visualizations showing how each model family makes decisions — with Play, Pause, and Speed controls.' },
  { icon: Cpu,           color: '#9333ea', title: 'Resource Monitoring',        desc: 'Real-time CPU, memory tracking during large model execution. Stability checks and fail-safe protection for heavy workloads.' },
]

const contributors = [
  { name: 'Piyush Nimbalkar', role: 'ML Developer',  icon: '⚡', color: '#6d28d9' },
  { name: 'Siddharth Metkari', role: 'AI Engineer',  icon: '🧠', color: '#0891b2' },
]

export default function Home() {
  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Hero */}
      <div className="text-center mb-16 animate-slide-up">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-8"
          style={{background:'rgba(109,40,217,.1)', border:'1px solid rgba(109,40,217,.28)', color:'#a78bfa'}}>
          <Activity size={11} /> ML Audit & Explainability Platform · v4.0
        </div>

        <h1 className="font-display text-6xl text-white mb-4 leading-tight tracking-display">
          Audit your model.<br />
          <span className="font-display-i gradient-text">Ship with confidence.</span>
        </h1>

        <p className="text-slate-400 text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
          Upload any trained model and dataset. FairView auto-detects the model type, runs full SHAP+LIME+PDP
          explainability, flags bias & compliance risks, and generates code-level mitigations — in seconds.
        </p>

        <div className="flex gap-4 justify-center">
          <Link to="/audit"
            className="flex items-center gap-2 px-7 py-3.5 rounded-xl font-bold text-white hover:opacity-90 hover:scale-105 transition-all glow-brand"
            style={{background:'linear-gradient(135deg,#6d28d9,#4c1d95)'}}>
            Start Audit <ChevronRight size={16} />
          </Link>
          <Link to="/reports"
            className="flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-text hover:bg-white/5 transition-all"
            style={{background:'rgba(255,255,255,.03)', border:'1px solid rgba(255,255,255,.08)'}}>
            View Reports
          </Link>
        </div>
      </div>

      {/* Tech stack */}
      <div className="flex flex-wrap justify-center gap-2 mb-16">
        {['FastAPI', 'Python', 'scikit-learn', 'SHAP', 'LIME', 'PDP', 'Express.js', 'MongoDB', 'React 18', 'Figtree'].map(t => (
          <span key={t} className="px-3 py-1 rounded-full text-xs font-mono"
            style={{background:'rgba(255,255,255,.03)', border:'1px solid rgba(255,255,255,.07)', color:'#44446a'}}>
            {t}
          </span>
        ))}
      </div>

      {/* Features grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-14">
        {features.map(({ icon: Icon, color, title, desc }) => (
          <div key={title} className="rounded-2xl p-5 card-lift"
            style={{background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)'}}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
              style={{background:`${color}12`, border:`1px solid ${color}22`}}>
              <Icon size={18} style={{color}} />
            </div>
            <h3 className="font-bold text-text mb-2 text-sm">{title}</h3>
            <p className="text-muted text-sm leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      {/* File formats */}
      <div className="rounded-2xl p-6 mb-10"
        style={{background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)'}}>
        <h3 className="font-bold text-text mb-5 text-sm">Supported File Formats</h3>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="text-xs text-muted uppercase tracking-widest mb-3">Models</div>
            <div className="flex gap-2 flex-wrap">
              {['.pkl', '.pickle', '.joblib'].map(f => (
                <span key={f} className="px-3 py-1 rounded-lg text-xs font-mono font-semibold"
                  style={{background:'rgba(109,40,217,.1)', color:'#a78bfa', border:'1px solid rgba(109,40,217,.22)'}}>
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted uppercase tracking-widest mb-3">Datasets</div>
            <div className="flex gap-2 flex-wrap">
              {['.csv', '.xlsx', '.json'].map(f => (
                <span key={f} className="px-3 py-1 rounded-lg text-xs font-mono font-semibold"
                  style={{background:'rgba(8,145,178,.1)', color:'#67e8f9', border:'1px solid rgba(8,145,178,.22)'}}>
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Contributors ─────────────────────────────────────────────────────── */}
      <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg,rgba(124,58,237,0.08),rgba(6,182,212,0.05))', border: '1px solid rgba(124,58,237,0.2)' }}>
        <div className="text-xs text-muted uppercase tracking-widest mb-5 text-center">Built By</div>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">

          {/* Contributor 1 */}
          <div className="flex items-center gap-4 flex-1 rounded-xl p-4"
            style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.15)' }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#7c3aed,#5b21b6)' }}>
              🧑‍💻
            </div>
            <div>
              <div className="font-bold text-white text-sm">Piyush Nimbalkar</div>
              <div className="text-xs font-semibold mt-0.5" style={{ color: '#a78bfa' }}>ML Developer</div>
              <div className="text-xs text-muted mt-1 leading-relaxed">
                Model detection engine · SHAP/LIME/PDP integration · Accuracy Priority Mode · Large model support
              </div>
            </div>
          </div>

          {/* Contributor 2 */}
          <div className="flex items-center gap-4 flex-1 rounded-xl p-4"
            style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)' }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#06b6d4,#0e7490)' }}>
              🤖
            </div>
            <div>
              <div className="font-bold text-white text-sm">Siddharth Metkari</div>
              <div className="text-xs font-semibold mt-0.5" style={{ color: '#67e8f9' }}>AI Engineer</div>
              <div className="text-xs text-muted mt-1 leading-relaxed">
                Model animation engine · XAI explainability layer · Bias & fairness analysis · Risk compliance engine
              </div>
            </div>
          </div>

        </div>

        <div className="text-center mt-4 text-xs text-muted">
          FairView v4 ·  Enterprise ML Audit Platform
                  &copy; NEXGEN 2026. All rights reserved.
        </div>
      </div>
    </div>
  )
}
