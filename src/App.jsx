import { Alert, LoadingIndicator } from './components/Feedback'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Sidebar from './components/Sidebar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Properties from './pages/Properties'
import Units from './pages/Units'
import Allottees from './pages/Allottees'
import Ledger from './pages/Ledger'
import { Payments, Arrears, MyBill, MyPayments } from './pages/OtherPages'

function ProtectedRoute({ children, allowedRoles }) {
  const { user, role, loading, roleError, signOut } = useAuth()
  if (loading) return <LoadingIndicator />
  if (!user) return <Navigate to="/login" replace />
  if (roleError) {
    return (
      <main className="page-content">
        <Alert variant="error">Unable to verify account access. Reload the page to try again.</Alert>
        <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>Reload page</button>{' '}
        <button className="btn btn-secondary" type="button" onClick={signOut}>Sign out</button>
      </main>
    )
  }
  if (allowedRoles && !allowedRoles.includes(role)) return <Navigate to="/" replace />
  return children
}

function AppShell({ children }) {
  return (
    <div className="app-shell">
      {/* Desktop sidebar — hidden on mobile via CSS */}
      <Sidebar />
      {/* Right side: mobile topbar (sticky) + scrollable content */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0, overflow:'hidden' }}>
        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  )
}

function RootRedirect() {
  const { role, loading } = useAuth()
  if (loading) return <LoadingIndicator />
  return <Navigate to={role === 'landlord' ? '/dashboard' : '/my-bill'} replace />
}

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
      <Route path="/" element={<ProtectedRoute><RootRedirect /></ProtectedRoute>} />

      {/* Landlord routes */}
      <Route path="/dashboard"  element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
      <Route path="/properties" element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Properties /></AppShell></ProtectedRoute>} />
      <Route path="/units"      element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Units /></AppShell></ProtectedRoute>} />
      <Route path="/allottees"  element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Allottees /></AppShell></ProtectedRoute>} />
      <Route path="/ledger"     element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Ledger /></AppShell></ProtectedRoute>} />
      <Route path="/payments"   element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Payments /></AppShell></ProtectedRoute>} />
      <Route path="/arrears"    element={<ProtectedRoute allowedRoles={['landlord']}><AppShell><Arrears /></AppShell></ProtectedRoute>} />

      {/* Tenant routes */}
      <Route path="/my-bill"     element={<ProtectedRoute allowedRoles={['tenant']}><AppShell><MyBill /></AppShell></ProtectedRoute>} />
      <Route path="/my-payments" element={<ProtectedRoute allowedRoles={['tenant']}><AppShell><MyPayments /></AppShell></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
