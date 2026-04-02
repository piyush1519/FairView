import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Pause, RotateCcw, ChevronRight, Zap } from 'lucide-react'

// ── Speed presets ─────────────────────────────────────────────────────────────
const SPEEDS = [0.5, 1, 1.5, 2]

// ── Animation definitions per model family ────────────────────────────────────
const ANIM_META = {
  tree: {
    label: 'Decision Tree',
    color: '#7c3aed',
    desc:  'Each node tests a feature condition. The tree splits data left/right until it reaches a leaf (prediction).',
  },
  forest: {
    label: 'Random Forest / Ensemble',
    color: '#0891b2',
    desc:  'Many independent decision trees are trained on random subsets. Their predictions are aggregated by majority vote (classification) or averaging (regression).',
  },
  boosting: {
    label: 'Gradient Boosting',
    color: '#d97706',
    desc:  'Weak models are added sequentially. Each new model corrects the errors of the previous ones, boosting accuracy progressively.',
  },
  neural: {
    label: 'Neural Network',
    color: '#db2777',
    desc:  'Signals propagate forward through layers of neurons. Each neuron applies a weighted sum + activation function to produce the output.',
  },
  linear: {
    label: 'Linear / Logistic Model',
    color: '#16a34a',
    desc:  'A weighted combination of input features produces the output. The decision boundary is a hyperplane in feature space.',
  },
  svm: {
    label: 'Support Vector Machine',
    color: '#9333ea',
    desc:  'The model finds the maximum-margin hyperplane that separates classes. Support vectors are the closest points to the boundary.',
  },
  knn: {
    label: 'K-Nearest Neighbors',
    color: '#0ea5e9',
    desc:  'A new point is classified by a majority vote of its K nearest training examples in feature space.',
  },
}

// ─── Decision Tree Animation ──────────────────────────────────────────────────
function TreeAnim({ step, total }) {
  const nodes = [
    { id:0, x:220, y:40,  label:'Age > 30?',  w:80, h:32 },
    { id:1, x:110, y:110, label:'Income > 50k?', w:88, h:32 },
    { id:2, x:330, y:110, label:'Debt < 20%?',  w:88, h:32 },
    { id:3, x:55,  y:180, label:'❌ Deny', w:64, h:28, leaf:true, bad:true  },
    { id:4, x:165, y:180, label:'✅ Approve', w:64, h:28, leaf:true         },
    { id:5, x:275, y:180, label:'✅ Approve', w:64, h:28, leaf:true         },
    { id:6, x:385, y:180, label:'❌ Deny', w:64, h:28, leaf:true, bad:true  },
  ]
  const edges = [
    {from:0,to:1,label:'No'}, {from:0,to:2,label:'Yes'},
    {from:1,to:3,label:'No'}, {from:1,to:4,label:'Yes'},
    {from:2,to:5,label:'No'}, {from:2,to:6,label:'Yes'},
  ]
  const activeIds = step === 0 ? [0] : step === 1 ? [0,1] : step === 2 ? [0,1,4] : step === 3 ? [0,2] : [0,2,5]
  const activeEdges = step <= 1 ? [0] : step === 2 ? [0,2] : step === 3 ? [1] : [1,5]

  return (
    <svg viewBox="0 0 440 225" className="w-full" style={{maxHeight:200}}>
      {edges.map((e,i) => {
        const fn = nodes[e.from], tn = nodes[e.to]
        const x1=fn.x, y1=fn.y+fn.h/2, x2=tn.x, y2=tn.y
        const active = activeEdges.includes(i)
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={active ? '#8b5cf6' : 'rgba(255,255,255,0.1)'}
              strokeWidth={active ? 2 : 1}
              style={{transition:'all 0.4s ease'}} />
            <text x={(x1+x2)/2+4} y={(y1+y2)/2} fill="rgba(255,255,255,0.4)"
              fontSize={9} textAnchor="middle">{e.label}</text>
          </g>
        )
      })}
      {nodes.map(n => {
        const active = activeIds.includes(n.id)
        const bg = n.leaf ? (n.bad ? 'rgba(220,38,38,.3)' : 'rgba(22,163,74,.3)') : 'rgba(109,40,217,.15)'
        const stroke = active ? '#8b5cf6' : 'rgba(255,255,255,0.12)'
        return (
          <g key={n.id} style={{transition:'all 0.4s ease'}}>
            <rect x={n.x-n.w/2} y={n.y-n.h/2} width={n.w} height={n.h} rx={6}
              fill={active ? (n.leaf?(n.bad?'rgba(220,38,38,.4)':'rgba(22,163,74,.4)'):'rgba(109,40,217,.4)') : bg}
              stroke={stroke} strokeWidth={active ? 2 : 1}
              style={{filter: active ? 'drop-shadow(0 0 6px rgba(139,92,246,.5))' : 'none', transition:'all 0.4s ease'}} />
            <text x={n.x} y={n.y+4} fill={active ? '#e2e8f0' : 'rgba(255,255,255,0.5)'}
              fontSize={10} textAnchor="middle" fontFamily="Figtree,sans-serif" fontWeight={active?'600':'400'}
              style={{transition:'all 0.4s ease'}}>
              {n.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// ─── Random Forest Animation ──────────────────────────────────────────────────
function ForestAnim({ step }) {
  const trees = [0,1,2,3,4]
  const preds = ['✅','❌','✅','✅','❌']
  const active = step >= 1 ? trees.slice(0, step) : []
  const showVote = step >= 4

  return (
    <svg viewBox="0 0 440 200" className="w-full" style={{maxHeight:190}}>
      {/* Input node */}
      <rect x={175} y={10} width={90} height={28} rx={6}
        fill="rgba(109,40,217,.25)" stroke="rgba(109,40,217,.5)" strokeWidth={1.5} />
      <text x={220} y={28} textAnchor="middle" fill="#c4b5fd" fontSize={11} fontFamily="Figtree,sans-serif">Input Data</text>

      {/* Trees */}
      {trees.map((t,i) => {
        const x = 40 + i*80
        const isActive = active.includes(i)
        return (
          <g key={t}>
            <line x1={220} y1={38} x2={x+20} y2={82}
              stroke={isActive ? 'rgba(109,40,217,.5)' : 'rgba(255,255,255,.07)'}
              strokeWidth={isActive ? 1.5 : 1}
              style={{transition:'all .5s ease'}} strokeDasharray={isActive ? '0' : '4 4'} />
            <rect x={x} y={82} width={40} height={42} rx={6}
              fill={isActive ? 'rgba(8,145,178,.3)' : 'rgba(255,255,255,.04)'}
              stroke={isActive ? '#06b6d4' : 'rgba(255,255,255,.1)'}
              style={{filter: isActive ? 'drop-shadow(0 0 5px rgba(8,145,178,.4))' : 'none', transition:'all .5s ease'}} />
            <text x={x+20} y={105} textAnchor="middle" fill={isActive ? '#67e8f9' : 'rgba(255,255,255,.3)'}
              fontSize={10} fontFamily="Figtree,sans-serif" style={{transition:'all .5s'}}>Tree {i+1}</text>
            {isActive && (
              <text x={x+20} y={136} textAnchor="middle" fill="white" fontSize={13}
                style={{animation:'fade-in .3s ease'}}>
                {preds[i]}
              </text>
            )}
          </g>
        )
      })}

      {/* Vote aggregation */}
      {showVote && (
        <g>
          <rect x={160} y={162} width={120} height={28} rx={6}
            fill="rgba(22,163,74,.3)" stroke="#16a34a" strokeWidth={1.5}
            style={{filter:'drop-shadow(0 0 8px rgba(22,163,74,.4))'}} />
          <text x={220} y={180} textAnchor="middle" fill="#86efac" fontSize={11} fontWeight="600" fontFamily="Figtree,sans-serif">
            Vote: ✅ Approve (3/5)
          </text>
        </g>
      )}
    </svg>
  )
}

// ─── Gradient Boosting Animation ─────────────────────────────────────────────
function BoostingAnim({ step }) {
  const rounds = [
    { label:'Round 1\nWeak Model', err:'40% error', color:'rgba(220,38,38,.25)', tc:'#fca5a5' },
    { label:'Round 2\n+Corrections', err:'22% error', color:'rgba(217,119,6,.25)', tc:'#fde68a' },
    { label:'Round 3\n+More Fixes', err:'12% error', color:'rgba(109,40,217,.25)', tc:'#c4b5fd' },
    { label:'Final\nEnsemble', err:'5% error', color:'rgba(22,163,74,.25)', tc:'#86efac' },
  ]
  return (
    <svg viewBox="0 0 440 180" className="w-full" style={{maxHeight:175}}>
      {rounds.map((r,i) => {
        const x = 20 + i*108
        const active = step > i
        return (
          <g key={i}>
            <rect x={x} y={40} width={92} height={70} rx={8}
              fill={active ? r.color : 'rgba(255,255,255,.03)'}
              stroke={active ? r.tc : 'rgba(255,255,255,.08)'}
              strokeWidth={active ? 1.5 : 1}
              style={{filter: active ? `drop-shadow(0 0 8px ${r.color})` : 'none', transition:'all .5s ease'}} />
            {r.label.split('\n').map((l,li) => (
              <text key={li} x={x+46} y={72+li*14} textAnchor="middle"
                fill={active ? r.tc : 'rgba(255,255,255,.25)'}
                fontSize={10} fontFamily="Figtree,sans-serif" style={{transition:'all .5s'}}>
                {l}
              </text>
            ))}
            {active && (
              <text x={x+46} y={122} textAnchor="middle" fill={r.tc} fontSize={9} fontFamily="Figtree,sans-serif">
                {r.err}
              </text>
            )}
            {i < rounds.length-1 && (
              <g>
                <line x1={x+92} y1={75} x2={x+108} y2={75}
                  stroke={step > i ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.08)'}
                  strokeWidth={1.5} markerEnd="url(#arr)" />
              </g>
            )}
          </g>
        )
      })}
      <defs>
        <marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L0,6 L6,3 z" fill="rgba(255,255,255,.4)" />
        </marker>
      </defs>
    </svg>
  )
}

// ─── Neural Network Animation ─────────────────────────────────────────────────
function NeuralAnim({ step }) {
  const layers = [
    { name:'Input', nodes:[0,1,2,3], x:60  },
    { name:'Hidden 1', nodes:[0,1,2,3,4], x:175 },
    { name:'Hidden 2', nodes:[0,1,2,3], x:290 },
    { name:'Output', nodes:[0,1], x:400 },
  ]
  const nodeR = 10
  const nodeH = 28

  const getY = (idx, total) => 30 + idx * (140 / (total-1))

  const activeLayer = step === 0 ? 0 : step === 1 ? 1 : step === 2 ? 2 : 3

  return (
    <svg viewBox="0 0 460 175" className="w-full" style={{maxHeight:175}}>
      {/* Edges */}
      {layers.slice(0,-1).map((layer,li) =>
        layer.nodes.map((_,i) =>
          layers[li+1].nodes.map((_,j) => (
            <line key={`${li}-${i}-${j}`}
              x1={layer.x} y1={getY(i,layer.nodes.length)}
              x2={layers[li+1].x} y2={getY(j,layers[li+1].nodes.length)}
              stroke={li < activeLayer ? 'rgba(139,92,246,.35)' : 'rgba(255,255,255,.05)'}
              strokeWidth={li < activeLayer ? 0.8 : 0.5}
              style={{transition:'all .4s ease'}} />
          ))
        )
      )}

      {/* Nodes */}
      {layers.map((layer, li) => (
        <g key={li}>
          {layer.nodes.map((_, i) => {
            const isActive = li <= activeLayer
            const isCurrent = li === activeLayer
            return (
              <circle key={i}
                cx={layer.x} cy={getY(i,layer.nodes.length)} r={nodeR}
                fill={isCurrent ? 'rgba(219,39,119,.5)' : isActive ? 'rgba(109,40,217,.3)' : 'rgba(255,255,255,.05)'}
                stroke={isCurrent ? '#ec4899' : isActive ? '#8b5cf6' : 'rgba(255,255,255,.1)'}
                strokeWidth={isCurrent ? 2 : 1}
                style={{
                  filter: isCurrent ? 'drop-shadow(0 0 8px rgba(219,39,119,.6))' : isActive ? 'drop-shadow(0 0 4px rgba(109,40,217,.4))' : 'none',
                  transition:'all .4s ease'
                }} />
            )
          })}
          <text x={layer.x} y={162} textAnchor="middle"
            fill={li <= activeLayer ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.2)'}
            fontSize={9} fontFamily="Figtree,sans-serif" style={{transition:'all .4s'}}>
            {layer.name}
          </text>
        </g>
      ))}
    </svg>
  )
}

// ─── Linear Model Animation ───────────────────────────────────────────────────
function LinearAnim({ step }) {
  const features = ['Income', 'Age', 'Debt', 'Score']
  const weights  = [0.72, 0.45, -0.38, 0.61]
  const showLine = step >= 2
  const showResult = step >= 3

  return (
    <svg viewBox="0 0 440 190" className="w-full" style={{maxHeight:185}}>
      {/* Feature → Weight → Sum */}
      {features.map((f,i) => {
        const y = 28 + i*38
        const active = step > 0
        const w = weights[i]
        const wColor = w > 0 ? '#86efac' : '#fca5a5'
        return (
          <g key={i}>
            {/* Feature box */}
            <rect x={10} y={y-12} width={70} height={24} rx={5}
              fill="rgba(109,40,217,.15)" stroke="rgba(109,40,217,.35)" strokeWidth={1} />
            <text x={45} y={y+4} textAnchor="middle" fill="#c4b5fd" fontSize={10} fontFamily="Figtree,sans-serif">{f}</text>
            {/* Arrow */}
            {active && <line x1={80} y1={y} x2={140} y2={y} stroke="rgba(255,255,255,.2)" strokeWidth={1} strokeDasharray="3 2" />}
            {/* Weight */}
            {active && (
              <g>
                <rect x={140} y={y-12} width={58} height={24} rx={5}
                  fill={w > 0 ? 'rgba(22,163,74,.15)' : 'rgba(220,38,38,.15)'}
                  stroke={w > 0 ? 'rgba(22,163,74,.4)' : 'rgba(220,38,38,.4)'} strokeWidth={1} />
                <text x={169} y={y+4} textAnchor="middle" fill={wColor} fontSize={10} fontFamily="Fira Code,monospace">
                  w={w > 0 ? '+':''}{w}
                </text>
              </g>
            )}
            {active && <line x1={198} y1={y} x2={240} y2={95} stroke="rgba(255,255,255,.1)" strokeWidth={1} />}
          </g>
        )
      })}

      {/* Summation node */}
      {step >= 1 && (
        <g>
          <circle cx={252} cy={95} r={22} fill="rgba(109,40,217,.25)" stroke="#8b5cf6" strokeWidth={2}
            style={{filter:'drop-shadow(0 0 8px rgba(109,40,217,.4))'}} />
          <text x={252} y={99} textAnchor="middle" fill="#c4b5fd" fontSize={14} fontFamily="Figtree,sans-serif">Σ</text>
        </g>
      )}

      {/* Activation */}
      {showLine && (
        <g>
          <line x1={274} y1={95} x2={320} y2={95} stroke="rgba(255,255,255,.3)" strokeWidth={1.5} />
          <rect x={320} y={82} width={70} height={26} rx={6}
            fill="rgba(217,119,6,.2)" stroke="rgba(217,119,6,.5)" strokeWidth={1.5} />
          <text x={355} y={98} textAnchor="middle" fill="#fde68a" fontSize={10} fontFamily="Figtree,sans-serif">σ(x)</text>
        </g>
      )}

      {/* Output */}
      {showResult && (
        <g>
          <line x1={390} y1={95} x2={420} y2={95} stroke="rgba(255,255,255,.3)" strokeWidth={1.5} />
          <rect x={420} y={80} width={14} height={30} rx={4} fill="#16a34a" />
          <text x={427} y={133} textAnchor="middle" fill="#86efac" fontSize={9} fontFamily="Figtree,sans-serif">ŷ</text>
        </g>
      )}
    </svg>
  )
}

// ─── SVM Animation ────────────────────────────────────────────────────────────
function SVMAnim({ step }) {
  const positives = [[60,50],[80,40],[70,70],[100,55],[90,35],[65,80]]
  const negatives = [[200,90],[220,110],[240,80],[210,130],[195,110],[235,120]]
  const showMargin = step >= 2
  const showSVs    = step >= 1

  return (
    <svg viewBox="0 0 440 180" className="w-full" style={{maxHeight:175}}>
      {/* Grid */}
      {[0,1,2,3,4,5].map(i => (
        <line key={i} x1={i*70} y1={0} x2={i*70} y2={180} stroke="rgba(255,255,255,.04)" strokeWidth={1} />
      ))}
      {/* Decision boundary */}
      {step >= 2 && <line x1={140} y1={0} x2={180} y2={180} stroke="#8b5cf6" strokeWidth={2}
        style={{filter:'drop-shadow(0 0 4px rgba(139,92,246,.5))'}} />}
      {/* Margin lines */}
      {showMargin && (
        <>
          <line x1={105} y1={0} x2={145} y2={180} stroke="rgba(139,92,246,.35)" strokeWidth={1.5} strokeDasharray="5 3" />
          <line x1={175} y1={0} x2={215} y2={180} stroke="rgba(139,92,246,.35)" strokeWidth={1.5} strokeDasharray="5 3" />
          <text x={150} y={90} fill="rgba(139,92,246,.7)" fontSize={9} fontFamily="Figtree,sans-serif">margin</text>
        </>
      )}
      {/* Data points */}
      {positives.map(([x,y],i) => (
        <circle key={`p${i}`} cx={x} cy={y} r={showSVs&&i<2?7:5}
          fill="rgba(22,163,74,.5)" stroke={showSVs&&i<2?'#16a34a':'rgba(22,163,74,.5)'}
          strokeWidth={showSVs&&i<2?2:1}
          style={{filter:showSVs&&i<2?'drop-shadow(0 0 5px rgba(22,163,74,.6))':'none', transition:'all .4s'}} />
      ))}
      {negatives.map(([x,y],i) => (
        <circle key={`n${i}`} cx={x} cy={y} r={showSVs&&i<2?7:5}
          fill="rgba(220,38,38,.5)" stroke={showSVs&&i<2?'#dc2626':'rgba(220,38,38,.5)'}
          strokeWidth={showSVs&&i<2?2:1}
          style={{filter:showSVs&&i<2?'drop-shadow(0 0 5px rgba(220,38,38,.6))':'none', transition:'all .4s'}} />
      ))}
      {/* Labels */}
      <text x={50}  y={170} fill="rgba(22,163,74,.7)"  fontSize={10} fontFamily="Figtree,sans-serif">Class A</text>
      <text x={210} y={170} fill="rgba(220,38,38,.7)" fontSize={10} fontFamily="Figtree,sans-serif">Class B</text>
      {step >= 1 && <text x={150} y={15} fill="rgba(139,92,246,.7)" fontSize={9} fontFamily="Figtree,sans-serif">Support Vectors circled</text>}
    </svg>
  )
}

// ─── KNN Animation ────────────────────────────────────────────────────────────
function KNNAnim({ step }) {
  const points = [
    {x:100,y:80, c:'rgba(22,163,74,.7)',  cl:'A'},
    {x:120,y:100,c:'rgba(22,163,74,.7)',  cl:'A'},
    {x:90, y:110,c:'rgba(22,163,74,.7)',  cl:'A'},
    {x:200,y:80, c:'rgba(220,38,38,.7)', cl:'B'},
    {x:220,y:100,c:'rgba(220,38,38,.7)', cl:'B'},
    {x:210,y:60, c:'rgba(220,38,38,.7)', cl:'B'},
    {x:300,y:140,c:'rgba(22,163,74,.7)',  cl:'A'},
  ]
  const query    = {x:150, y:95}
  const dists    = points.map(p => Math.sqrt((p.x-query.x)**2+(p.y-query.y)**2))
  const sorted   = dists.map((d,i)=>({d,i})).sort((a,b)=>a.d-b.d)
  const kNearest = sorted.slice(0,3).map(x=>x.i)

  return (
    <svg viewBox="0 0 440 180" className="w-full" style={{maxHeight:175}}>
      {/* K=3 lines */}
      {step >= 2 && kNearest.map(ki => (
        <line key={ki} x1={query.x} y1={query.y} x2={points[ki].x} y2={points[ki].y}
          stroke="rgba(217,119,6,.6)" strokeWidth={1.5} strokeDasharray="4 2" />
      ))}
      {/* Radius circle */}
      {step >= 2 && (
        <circle cx={query.x} cy={query.y} r={Math.max(...kNearest.map(ki=>dists[ki]))+5}
          fill="none" stroke="rgba(217,119,6,.3)" strokeWidth={1} strokeDasharray="5 3" />
      )}
      {/* Training points */}
      {points.map((p,i) => (
        <circle key={i} cx={p.x} cy={p.y} r={kNearest.includes(i) && step>=2 ? 10 : 7}
          fill={p.c} stroke={kNearest.includes(i)&&step>=2?'#d97706':'transparent'} strokeWidth={2}
          style={{filter:kNearest.includes(i)&&step>=2?'drop-shadow(0 0 5px rgba(217,119,6,.5))':'none',transition:'all .4s'}} />
      ))}
      {/* Query point */}
      {step >= 1 && (
        <g>
          <circle cx={query.x} cy={query.y} r={9} fill="rgba(109,40,217,.5)" stroke="#8b5cf6" strokeWidth={2}
            style={{filter:'drop-shadow(0 0 8px rgba(109,40,217,.5))'}} />
          <text x={query.x} y={query.y+4} textAnchor="middle" fill="white" fontSize={10} fontFamily="Figtree,sans-serif">?</text>
        </g>
      )}
      {/* Result */}
      {step >= 3 && (
        <g>
          <rect x={320} y={60} width={110} height={50} rx={8}
            fill="rgba(22,163,74,.2)" stroke="#16a34a" strokeWidth={1.5} />
          <text x={375} y={82} textAnchor="middle" fill="#86efac" fontSize={11} fontFamily="Figtree,sans-serif">K=3 neighbors:</text>
          <text x={375} y={98} textAnchor="middle" fill="white" fontSize={11} fontFamily="Figtree,sans-serif">2A, 1B → Class A</text>
        </g>
      )}
    </svg>
  )
}

// ─── Animation renderer ───────────────────────────────────────────────────────
function AnimFrame({ animType, step, total }) {
  const map = {
    tree:     <TreeAnim     step={step} total={total} />,
    forest:   <ForestAnim   step={step} />,
    boosting: <BoostingAnim step={step} />,
    neural:   <NeuralAnim   step={step} />,
    linear:   <LinearAnim   step={step} />,
    svm:      <SVMAnim      step={step} />,
    knn:      <KNNAnim      step={step} />,
  }
  return map[animType] || map.linear
}

const ANIM_STEPS = {
  tree: 5, forest: 6, boosting: 5, neural: 5, linear: 5, svm: 4, knn: 5,
}
const STEP_LABELS = {
  tree:     ['Start','Test root node','Follow left branch','Follow right branch','Reach leaf'],
  forest:   ['Input data','Tree 1 predicts','Tree 2 predicts','Tree 3 predicts','All trees done','Aggregate votes'],
  boosting: ['Initialize','Add weak model 1','Correct errors','Keep correcting','Final ensemble'],
  neural:   ['Initialize','Input layer active','Hidden layer 1','Hidden layer 2','Output produced'],
  linear:   ['Setup','Apply weights','Compute sum','Activation fn','Output result'],
  svm:      ['Data points','Mark support vectors','Draw decision boundary','Maximize margin'],
  knn:      ['Training data','New query point','Find K neighbors','Vote → prediction','Complete'],
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function AnimationEngine({ animType = 'tree', modelName }) {
  const type   = animType || 'tree'
  const meta   = ANIM_META[type] || ANIM_META.linear
  const total  = ANIM_STEPS[type] || 5
  const labels = STEP_LABELS[type] || []

  const [step,      setStep]    = useState(0)
  const [playing,   setPlaying] = useState(false)
  const [speedIdx,  setSpeedIdx]= useState(1)
  const intervalRef = useRef(null)

  const speed = SPEEDS[speedIdx]
  const delay = Math.round(1200 / speed)

  const tick = useCallback(() => {
    setStep(s => {
      if (s >= total - 1) { setPlaying(false); return s }
      return s + 1
    })
  }, [total])

  useEffect(() => {
    if (playing) {
      intervalRef.current = setInterval(tick, delay)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [playing, delay, tick])

  const restart = () => { setStep(0); setPlaying(false); }
  const toggle  = () => {
    if (step >= total - 1) { restart(); setTimeout(() => setPlaying(true), 50) }
    else setPlaying(p => !p)
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{background:'rgba(0,0,0,.3)', border:'1px solid rgba(255,255,255,.06)'}}>
      {/* Header */}
      <div className="px-5 py-3 flex items-center justify-between"
        style={{background:`${meta.color}12`, borderBottom:'1px solid rgba(255,255,255,.05)'}}>
        <div className="flex items-center gap-2">
          <Zap size={13} style={{color:meta.color}} />
          <span className="text-sm font-semibold" style={{color:meta.color}}>
            {modelName || meta.label}
          </span>
        </div>
        <span className="text-xs text-muted font-mono">Step {step+1}/{total}</span>
      </div>

      {/* Canvas */}
      <div className="px-4 py-4">
        <AnimFrame animType={type} step={step} total={total} />
      </div>

      {/* Step indicator */}
      <div className="px-5 pb-3">
        <div className="flex gap-1.5 mb-2">
          {Array.from({length:total}).map((_,i) => (
            <button key={i} onClick={() => {setStep(i);setPlaying(false)}}
              className="flex-1 h-1.5 rounded-full transition-all"
              style={{background: i <= step ? meta.color : 'rgba(255,255,255,.08)'}} />
          ))}
        </div>
        {labels[step] && (
          <div className="text-xs text-center" style={{color:`${meta.color}cc`}}>
            {labels[step]}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-5 pb-4 flex items-center gap-3">
        <button onClick={restart}
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:bg-white/5"
          style={{border:'1px solid rgba(255,255,255,.1)', color:'#64748b'}}>
          <RotateCcw size={13} />
        </button>
        <button onClick={toggle}
          className="flex-1 h-8 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold transition-all hover:opacity-90"
          style={{background:`${meta.color}20`, border:`1px solid ${meta.color}40`, color:meta.color}}>
          {playing ? <><Pause size={12}/> Pause</> : <><Play size={12}/> {step >= total-1 ? 'Replay' : 'Play'}</>}
        </button>
        <div className="flex gap-1">
          {SPEEDS.map((s,i) => (
            <button key={i} onClick={() => setSpeedIdx(i)}
              className="px-2 h-8 rounded-md text-xs font-mono transition-all"
              style={{
                background: i===speedIdx ? `${meta.color}20` : 'transparent',
                border: `1px solid ${i===speedIdx ? meta.color+'50' : 'rgba(255,255,255,.08)'}`,
                color: i===speedIdx ? meta.color : '#64748b',
              }}>
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Description */}
      <div className="mx-5 mb-4 px-4 py-3 rounded-xl text-xs leading-relaxed text-slate-400"
        style={{background:'rgba(255,255,255,.03)', border:'1px solid rgba(255,255,255,.04)'}}>
        {meta.desc}
      </div>
    </div>
  )
}
