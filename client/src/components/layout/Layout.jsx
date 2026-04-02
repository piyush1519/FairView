import { Link, useLocation } from 'react-router-dom'
import { Eye, BarChart2, FileText, Home, Zap, Activity, BookOpen, Wrench } from 'lucide-react'
import { AuditProvider, useAudit } from '../../context/AuditContext'

const nav = [
  { to:'/',        icon:Home,      label:'Home',           sub:'Overview'        },
  { to:'/audit',   icon:Zap,       label:'Run Audit',      sub:'Upload & analyze'},
  { to:'/results', icon:BarChart2, label:'Results',        sub:'Audit + Fix'     },
  { to:'/reports', icon:FileText,  label:'History',        sub:'Saved reports'   },
]

function SidebarInner({ children }) {
  const { pathname } = useLocation()
  const { studentMode } = useAudit()

  return (
    <div className="flex min-h-screen">
      <aside className="flex-shrink-0 flex flex-col relative" style={{
        width:224, background:'linear-gradient(180deg,#0c0c22 0%,#07071a 100%)',
        borderRight:'1px solid rgba(109,40,217,.13)',
      }}>
        <div className="absolute inset-0 grid-pattern opacity-35 pointer-events-none"/>

        {/* Logo */}
        <div className="relative px-5 py-5 border-b" style={{borderColor:'rgba(109,40,217,.13)'}}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:'linear-gradient(135deg,#6d28d9,#0891b2)'}}>
                <Eye size={16} className="text-white"/>
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-400 border-2" style={{borderColor:'#0c0c22'}}/>
            </div>
            <div>
              <div className="font-display text-lg text-white tracking-display leading-tight">FairView</div>
              <div className="text-xs" style={{color:'rgba(148,148,196,.5)'}}>ML Audit v3</div>
            </div>
          </div>
        </div>

        {/* Student mode indicator */}
        {studentMode && (
          <div className="relative mx-3 mt-3 px-3 py-2 rounded-xl flex items-center gap-2" style={{background:'rgba(22,163,74,.08)',border:'1px solid rgba(22,163,74,.2)'}}>
            <BookOpen size={11} className="text-green-400 flex-shrink-0"/>
            <span className="text-xs font-semibold text-green-400">Student Mode Active</span>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5 mt-2">
          {nav.map(({to,icon:Icon,label,sub})=>{
            const active=pathname===to
            return (
              <Link key={to} to={to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${active?'nav-active':'text-slate-500 hover:text-slate-200 hover:bg-white/[.03]'}`}>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all ${active?'bg-violet-500/20':'bg-white/[.04] group-hover:bg-white/[.07]'}`}>
                  <Icon size={13} className={active?'text-violet-400':''}/>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{label}</div>
                  <div className="text-xs truncate leading-tight" style={{color:'rgba(148,148,196,.38)'}}>{sub}</div>
                </div>
                {active&&<div className="w-1.5 h-1.5 rounded-full bg-violet-400 flex-shrink-0"/>}
              </Link>
            )
          })}
        </nav>

        {/* Status footer */}
        <div className="relative p-3 border-t" style={{borderColor:'rgba(109,40,217,.1)'}}>
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl" style={{background:'rgba(109,40,217,.06)',border:'1px solid rgba(109,40,217,.12)'}}>
            <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{background:'rgba(22,163,74,.15)'}}>
              <Activity size={11} className="text-green-400"/>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-300">System Active</div>
              <div className="text-xs leading-tight" style={{color:'rgba(148,148,196,.38)'}}>Accuracy Priority ON</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-auto" style={{background:'#060612'}}>
        <div className="mesh-bg min-h-screen">{children}</div>
      </main>
    </div>
  )
}

export default function Layout({ children }) {
  return (
    <AuditProvider>
      <SidebarInner>{children}</SidebarInner>
    </AuditProvider>
  )
}
