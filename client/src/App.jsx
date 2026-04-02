import { Routes, Route } from 'react-router-dom'
import Layout  from './components/layout/Layout'
import Home    from './pages/Home'
import Audit   from './pages/Audit'
import Results from './pages/Results'
import Reports from './pages/Reports'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/"        element={<Home />}    />
        <Route path="/audit"   element={<Audit />}   />
        <Route path="/results" element={<Results />} />
        <Route path="/reports" element={<Reports />} />
      </Routes>
    </Layout>
  )
}
