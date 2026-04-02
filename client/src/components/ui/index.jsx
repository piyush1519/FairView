import { useState } from 'react'
import { HelpCircle } from 'lucide-react'

// ── Stat card ────────────────────────────────────────────────────────────────
export function StatCard({ label, value, sub, color = 'brand', tooltip }) {
  const colors = {
    brand:   { text:'text-violet-400',  border:'border-t-violet-500' },
    cyan:    { text:'text-cyan-400',    border:'border-t-cyan-500'   },
    success: { text:'text-green-400',   border:'border-t-green-500'  },
    amber:   { text:'text-amber-400',   border:'border-t-amber-500'  },
    danger:  { text:'text-red-400',     border:'border-t-red-500'    },
    pink:    { text:'text-fuchsia-400', border:'border-t-fuchsia-500'},
    muted:   { text:'text-slate-400',   border:'border-t-slate-500'  },
  }
  const c = colors[color] || colors.brand
  return (
    <div className={`bg-card border border-border border-t-2 ${c.border} rounded-xl p-5 card-lift`}>
      <div className="flex items-start justify-between">
        <div className={`text-2xl font-bold mb-1 ${c.text}`}>{value ?? '—'}</div>
        {tooltip && (
          <div className="tooltip-wrap cursor-help">
            <HelpCircle size={13} className="text-muted mt-0.5" />
            <div className="tooltip-content">{tooltip}</div>
          </div>
        )}
      </div>
      <div className="text-sm font-medium text-text">{label}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  )
}

// ── Section card ──────────────────────────────────────────────────────────────
export function Section({ title, subtitle, accent = 'brand', children }) {
  const map = { brand:'border-violet-500/30', cyan:'border-cyan-500/30', amber:'border-amber-500/30', danger:'border-red-500/30', success:'border-green-500/30' }
  const text = { brand:'text-violet-400', cyan:'text-cyan-400', amber:'text-amber-400', danger:'text-red-400', success:'text-green-400' }
  return (
    <div className={`bg-card border ${map[accent]} rounded-2xl overflow-hidden`}>
      <div className="px-6 py-4 border-b border-border">
        <h2 className={`text-lg font-semibold ${text[accent]}`}>{title}</h2>
        {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
      </div>
      <div className="p-6">{children}</div>
    </div>
  )
}

// ── Badge ─────────────────────────────────────────────────────────────────────
export function Badge({ level }) {
  const map = {
    critical: 'bg-red-500/15 text-red-400 border-red-500/30',
    high:     'bg-red-500/12 text-red-400 border-red-500/25',
    warning:  'bg-amber-500/15 text-amber-400 border-amber-500/30',
    medium:   'bg-amber-500/12 text-amber-400 border-amber-500/25',
    low:      'bg-green-500/12 text-green-400 border-green-500/25',
    info:     'bg-cyan-500/12 text-cyan-400 border-cyan-500/25',
  }
  const icons = { critical:'🔴', high:'🔴', warning:'🟡', medium:'🟡', low:'🟢', info:'🔵' }
  const label = { critical:'Critical', high:'High', warning:'Warning', medium:'Medium', low:'Low', info:'Info' }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${map[level]||map.info}`}>
      <span className="text-xs leading-none">{icons[level]||icons.info}</span>
      {label[level]||level}
    </span>
  )
}

// ── Tag ───────────────────────────────────────────────────────────────────────
export function Tag({ children, color = 'brand' }) {
  const map = {
    brand:   'bg-violet-500/10 text-violet-400 border-violet-500/20',
    cyan:    'bg-cyan-500/10   text-cyan-400   border-cyan-500/20',
    amber:   'bg-amber-500/10  text-amber-400  border-amber-500/20',
    success: 'bg-green-500/10  text-green-400  border-green-500/20',
    danger:  'bg-red-500/10    text-red-400    border-red-500/20',
    pink:    'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20',
  }
  return <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-mono border ${map[color]||map.brand}`}>{children}</span>
}

// ── Progress bar ──────────────────────────────────────────────────────────────
export function ProgressBar({ value, max = 1, color = 'brand' }) {
  const map = { brand:'bg-violet-500', cyan:'bg-cyan-500', success:'bg-green-500', amber:'bg-amber-500', danger:'bg-red-500' }
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div className="w-full rounded-full h-1.5" style={{background:'rgba(255,255,255,0.06)'}}>
      <div className={`h-1.5 rounded-full transition-all ${map[color]}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

// ── Risk level badge (big, prominent) ────────────────────────────────────────
export function RiskLevelBadge({ level }) {
  const cfg = {
    critical: { cls:'risk-critical', icon:'⚠️', label:'CRITICAL RISK' },
    high:     { cls:'risk-high',     icon:'🔴', label:'HIGH RISK'     },
    medium:   { cls:'risk-medium',   icon:'🟡', label:'MEDIUM RISK'   },
    low:      { cls:'risk-low',      icon:'🟢', label:'LOW RISK'      },
  }
  const c = cfg[level] || cfg.low
  return (
    <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold border ${c.cls}`}>
      <span>{c.icon}</span> {c.label}
    </span>
  )
}

// ── DQ Score gauge (SVG ring) ─────────────────────────────────────────────────
export function DQScoreGauge({ score }) {
  const r = 32; const circ = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score))
  const offset = circ * (1 - pct / 100)
  const color = pct >= 80 ? '#22c55e' : pct >= 60 ? '#f59e0b' : '#ef4444'
  return (
    <div className="flex flex-col items-center">
      <div className="relative inline-flex items-center justify-center">
        <svg width="88" height="88" viewBox="0 0 88 88">
          <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7" />
          <circle cx="44" cy="44" r={r} fill="none" stroke={color} strokeWidth="7"
            strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
            transform="rotate(-90 44 44)" style={{transition:'stroke-dashoffset 1s cubic-bezier(.16,1,.3,1)'}} />
        </svg>
        <div className="absolute text-center">
          <div className="text-xl font-bold text-white leading-none">{pct}</div>
          <div className="text-xs text-muted leading-none">/100</div>
        </div>
      </div>
      <div className="text-xs font-semibold mt-1" style={{color}}>
        {pct >= 80 ? 'Excellent' : pct >= 60 ? 'Fair' : 'Poor'}
      </div>
    </div>
  )
}

// ── Metric tooltip card ───────────────────────────────────────────────────────
export function MetricTooltipCard({ label, value, color = 'brand', definition, example, how }) {
  const colors = {
    brand:   { text:'text-violet-400', border:'border-t-violet-500', bg:'bg-violet-500/5' },
    cyan:    { text:'text-cyan-400',   border:'border-t-cyan-500',   bg:'bg-cyan-500/5'   },
    success: { text:'text-green-400',  border:'border-t-green-500',  bg:'bg-green-500/5'  },
    amber:   { text:'text-amber-400',  border:'border-t-amber-500',  bg:'bg-amber-500/5'  },
    danger:  { text:'text-red-400',    border:'border-t-red-500',    bg:'bg-red-500/5'    },
    pink:    { text:'text-fuchsia-400',border:'border-t-fuchsia-500',bg:'bg-fuchsia-500/5'},
  }
  const c = colors[color] || colors.brand
  const [open, setOpen] = useState(false)
  return (
    <div className={`${c.bg} border border-border border-t-2 ${c.border} rounded-xl overflow-hidden card-lift cursor-pointer`}
      onClick={() => setOpen(o => !o)}>
      <div className="p-5">
        <div className="flex items-start justify-between">
          <div className={`text-2xl font-bold ${c.text}`}>{value ?? '—'}</div>
          <HelpCircle size={14} className={`mt-1 ${c.text} opacity-60`} />
        </div>
        <div className="text-sm font-semibold text-text mt-1">{label}</div>
        <div className="text-xs text-muted mt-0.5">Click for explanation</div>
      </div>
      {open && (
        <div className="px-5 pb-5 border-t border-border/50 pt-4 space-y-2 animate-fade-in">
          {definition && <p className="text-xs text-slate-300 leading-relaxed"><span className="text-violet-400 font-semibold">What it means: </span>{definition}</p>}
          {example &&    <p className="text-xs text-slate-400 leading-relaxed"><span className="text-cyan-400 font-semibold">Example: </span>{example}</p>}
          {how &&        <p className="text-xs text-slate-400 leading-relaxed"><span className="text-amber-400 font-semibold">How it evaluates: </span>{how}</p>}
        </div>
      )}
    </div>
  )
}
