import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, LineChart, Line, PieChart, Pie, Cell,
  CartesianGrid, Legend
} from 'recharts'

const TOOLTIP_STYLE = {
  backgroundColor: '#12122a', border: '1px solid #2a2a50',
  borderRadius: '8px', color: '#e2e8f0', fontSize: '12px',
}

// ── Feature Importance Bar ────────────────────────────────────────────────────
export function FeatureImportanceChart({ data }) {
  if (!data || !Object.keys(data).length) return <Empty msg="No feature importances available" />
  const total = Object.values(data).reduce((a,b)=>(a||0)+(b||0), 0)
  const items = Object.entries(data).slice(0,15).map(([k,v])=>({
    name: k.length > 18 ? k.slice(0,18)+'…' : k,
    value: v, pct: total > 0 ? ((v/total)*100).toFixed(1) : 0
  }))
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={items} layout="vertical" margin={{ left: 10, right: 30, top: 5, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" horizontal={false} />
        <XAxis type="number" tick={{ fill:'#64648a', fontSize:11 }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={130} tick={{ fill:'#c8c8e8', fontSize:11 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v,_,p)=>[`${p.payload.pct}% (${v?.toFixed(4)})`, 'Importance']} />
        <Bar dataKey="value" radius={[0,4,4,0]}>
          {items.map((_, i) => (
            <Cell key={i} fill={i===0 ? '#ef4444' : i < 3 ? '#f59e0b' : '#7c3aed'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ── Confusion Matrix ──────────────────────────────────────────────────────────
export function ConfusionMatrix({ matrix, labels }) {
  if (!matrix?.length) return <Empty msg="No confusion matrix data" />
  const max = Math.max(...matrix.flat())
  return (
    <div className="overflow-auto">
      <table className="mx-auto text-sm font-mono">
        <thead>
          <tr>
            <th className="p-2 text-muted text-xs">Actual ↓ Pred →</th>
            {labels.map(l => <th key={l} className="p-2 text-cyan text-xs">{l}</th>)}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              <td className="p-2 text-amber text-xs font-semibold">{labels[i]}</td>
              {row.map((val, j) => {
                const intensity = max > 0 ? val / max : 0
                const bg = i===j
                  ? `rgba(124,58,237,${0.15 + intensity*0.6})`
                  : `rgba(239,68,68,${intensity*0.5})`
                return (
                  <td key={j} className="p-3 text-center rounded-md border border-border text-sm font-bold"
                    style={{ backgroundColor: bg, color: '#e2e8f0', minWidth: '56px' }}>
                    {val}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Metrics Bar ───────────────────────────────────────────────────────────────
export function MetricsBarChart({ metrics }) {
  const keys = ['Accuracy','Precision','Recall','F1_Score','AUC_ROC'].filter(k => metrics[k] != null)
  if (!keys.length) return null
  const COLORS = ['#22c55e','#7c3aed','#06b6d4','#f59e0b','#e879f9']
  const data = keys.map((k,i) => ({ name:k.replace('_',' '), value: metrics[k], color: COLORS[i] }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top:5, right:20, bottom:5, left:0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" vertical={false} />
        <XAxis dataKey="name" tick={{ fill:'#c8c8e8', fontSize:11 }} axisLine={false} tickLine={false} />
        <YAxis domain={[0,1]} tick={{ fill:'#64648a', fontSize:11 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={v => [v?.toFixed(4)]} />
        <Bar dataKey="value" radius={[4,4,0,0]}>
          {data.map((d,i) => <Cell key={i} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ── Scatter: Actual vs Predicted ──────────────────────────────────────────────
export function ScatterPlot({ data, title }) {
  if (!data?.length) return <Empty msg="No scatter data" />
  const allVals = data.flatMap(d => [d.actual, d.predicted]).filter(Boolean)
  const mn = Math.min(...allVals), mx = Math.max(...allVals)
  const line = [{ x: mn, y: mn }, { x: mx, y: mx }]
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart margin={{ top:10, right:20, bottom:20, left:10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" />
        <XAxis dataKey="actual"    name="Actual"    type="number" tick={{ fill:'#64648a', fontSize:10 }} label={{ value:'Actual',    position:'insideBottom', offset:-5, fill:'#64648a', fontSize:11 }} domain={['auto','auto']} />
        <YAxis dataKey="predicted" name="Predicted" type="number" tick={{ fill:'#64648a', fontSize:10 }} label={{ value:'Predicted', angle:-90, position:'insideLeft', fill:'#64648a', fontSize:11 }} domain={['auto','auto']} />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ strokeDasharray:'3 3' }} />
        <Scatter data={data} fill="#7c3aed" opacity={0.5} r={3} />
        <Line data={line} dataKey="y" type="linear" stroke="#ef4444" strokeWidth={1.5} dot={false} strokeDasharray="6 3" />
      </ScatterChart>
    </ResponsiveContainer>
  )
}

// ── Residual Plot ─────────────────────────────────────────────────────────────
export function ResidualPlot({ data }) {
  if (!data?.length) return <Empty msg="No residual data" />
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart margin={{ top:10, right:20, bottom:20, left:10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" />
        <XAxis dataKey="predicted" name="Predicted" type="number" tick={{ fill:'#64648a', fontSize:10 }} label={{ value:'Predicted', position:'insideBottom', offset:-5, fill:'#64648a', fontSize:11 }} domain={['auto','auto']} />
        <YAxis dataKey="residual"  name="Residual"  type="number" tick={{ fill:'#64648a', fontSize:10 }} label={{ value:'Residual',  angle:-90, position:'insideLeft', fill:'#64648a', fontSize:11 }} domain={['auto','auto']} />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ strokeDasharray:'3 3' }} />
        <Scatter data={data} fill="#06b6d4" opacity={0.5} r={3} />
        <Line data={[{predicted: Math.min(...data.map(d=>d.predicted)), residual:0},{predicted:Math.max(...data.map(d=>d.predicted)), residual:0}]} dataKey="residual" type="linear" stroke="#ef4444" strokeWidth={1.5} dot={false} />
      </ScatterChart>
    </ResponsiveContainer>
  )
}

// ── Missing Values Bar ────────────────────────────────────────────────────────
export function MissingChart({ data }) {
  if (!data || !Object.keys(data).length) return <Empty msg="No missing values" color="success" />
  const items = Object.entries(data).map(([k,v])=>({ name:k, value:v }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={items} layout="vertical" margin={{ left:10, right:30, top:5, bottom:5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" horizontal={false} />
        <XAxis type="number" tick={{ fill:'#64648a', fontSize:11 }} axisLine={false} tickLine={false} domain={[0,100]} unit="%" />
        <YAxis type="category" dataKey="name" width={120} tick={{ fill:'#c8c8e8', fontSize:11 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={v=>[`${v}%`,'Missing']} />
        <Bar dataKey="value" radius={[0,4,4,0]}>
          {items.map((d,i) => <Cell key={i} fill={d.value>30?'#ef4444':d.value>5?'#f59e0b':'#22c55e'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ── Outlier Bar ───────────────────────────────────────────────────────────────
export function OutlierChart({ data }) {
  if (!data || !Object.keys(data).length) return <Empty msg="No outliers detected" color="success" />
  const items = Object.entries(data).map(([k,v])=>({ name:k, value:v }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={items} layout="vertical" margin={{ left:10, right:30, top:5, bottom:5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a50" horizontal={false} />
        <XAxis type="number" tick={{ fill:'#64648a', fontSize:11 }} axisLine={false} tickLine={false} unit="%" />
        <YAxis type="category" dataKey="name" width={120} tick={{ fill:'#c8c8e8', fontSize:11 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={v=>[`${v}%`,'Outlier %']} />
        <Bar dataKey="value" radius={[0,4,4,0]}>
          {items.map((d,i) => <Cell key={i} fill={d.value>20?'#ef4444':d.value>5?'#f59e0b':'#06b6d4'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ── Class Distribution Pie ────────────────────────────────────────────────────
export function ClassDistPie({ data }) {
  if (!data || !Object.keys(data).length) return null
  const COLORS = ['#7c3aed','#06b6d4','#f59e0b','#22c55e','#e879f9','#ef4444']
  const items = Object.entries(data).map(([k,v],i)=>({ name:`Class ${k}`, value: Math.round(v*100), color: COLORS[i%COLORS.length] }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie data={items} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({name,value})=>`${name}: ${value}%`}
          labelLine={{ stroke:'#64648a', strokeWidth:1 }}>
          {items.map((d,i)=><Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={v=>[`${v}%`]} />
      </PieChart>
    </ResponsiveContainer>
  )
}

// ── Risk Donut ────────────────────────────────────────────────────────────────
export function RiskDonut({ high, medium, low }) {
  const data = [
    { name:'High',   value: high,   color:'#ef4444' },
    { name:'Medium', value: medium, color:'#f59e0b' },
    { name:'Low',    value: low,    color:'#22c55e' },
  ].filter(d=>d.value>0)
  if (!data.length) return <Empty msg="No risks found" color="success" />
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
          {data.map((d,i)=><Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend iconType="circle" iconSize={10} wrapperStyle={{ fontSize:'12px', color:'#c8c8e8' }} />
      </PieChart>
    </ResponsiveContainer>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
function Empty({ msg, color='muted' }) {
  const c = { success:'text-success', muted:'text-muted' }
  return <div className={`text-center py-8 ${c[color]||c.muted} text-sm`}>{color==='success'?'✅ ':''}{msg}</div>
}
