import { useState } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const LANDLORD_NAV = [
  { to: '/dashboard',  icon: '🏠', label: 'Home' },
  { to: '/properties', icon: '🏢', label: 'Properties' },
  { to: '/units',      icon: '🚪', label: 'Units' },
  { to: '/allottees',  icon: '👤', label: 'Allottees' },
  { to: '/ledger',     icon: '📋', label: 'Ledger' },
  { to: '/payments',   icon: '💳', label: 'Payments' },
  { to: '/arrears',    icon: '⚠️', label: 'Arrears' },
]
const TENANT_NAV = [
  { to: '/my-bill',     icon: '📄', label: 'My Bill' },
  { to: '/my-payments', icon: '💳', label: 'Payments' },
]
const PAGE_TITLES = {
  '/dashboard':   'Dashboard', '/properties': 'Properties',
  '/units':       'Units',     '/allottees':  'Allottees',
  '/ledger':      'Ledger',    '/payments':   'Payments',
  '/arrears':     'Arrears',   '/my-bill':    'My Bill',
  '/my-payments': 'My Payments',
}

function MoreDrawer({ items, onSignOut, onClose }) {
  const navigate = useNavigate()
  return (
    <>
      <div onClick={onClose} style={{ position:'fixed',inset:0,zIndex:98,background:'rgba(0,0,0,0.3)',backdropFilter:'blur(2px)' }} />
      <div style={{
        position:'fixed',bottom:'var(--bottom-nav-h)',left:0,right:0,
        background:'var(--bg2)',borderTop:'1px solid var(--border)',
        borderRadius:'var(--radius) var(--radius) 0 0',
        zIndex:99,padding:'8px 8px 4px',
        boxShadow:'var(--shadow-lg)',animation:'slideUp 0.2s ease',
      }}>
        <div style={{ width:36,height:4,background:'var(--border2)',borderRadius:2,margin:'0 auto 14px' }} />
        <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,padding:'0 4px 8px' }}>
          {items.map(item => (
            <button key={item.to} onClick={() => { navigate(item.to); onClose() }} style={{
              display:'flex',flexDirection:'column',alignItems:'center',gap:6,
              padding:'14px 8px',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',
              background:'var(--bg)',cursor:'pointer',transition:'var(--transition)',
            }}>
              <span style={{ fontSize:22 }}>{item.icon}</span>
              <span style={{ fontSize:12,fontWeight:600,color:'var(--text2)' }}>{item.label}</span>
            </button>
          ))}
          <button onClick={onSignOut} style={{
            display:'flex',flexDirection:'column',alignItems:'center',gap:6,
            padding:'14px 8px',border:'1px solid var(--red-border)',borderRadius:'var(--radius-sm)',
            background:'var(--red-bg)',cursor:'pointer',
          }}>
            <span style={{ fontSize:22 }}>↩</span>
            <span style={{ fontSize:12,fontWeight:600,color:'var(--red)' }}>Sign out</span>
          </button>
        </div>
      </div>
    </>
  )
}

export default function Sidebar() {
  const { user, role, signOut } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()
  const [drawer, setDrawer] = useState(false)
  const navItems  = role === 'landlord' ? LANDLORD_NAV : TENANT_NAV
  const bottomItems = navItems.slice(0, 4)
  const extraItems  = navItems.slice(4)
  const initials  = user?.email?.slice(0,2).toUpperCase() || '??'
  const pageTitle = PAGE_TITLES[location.pathname] || 'PropManager'

  async function handleSignOut() { await signOut(); navigate('/login') }

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h2>Prop<span>Manager</span></h2>
        </div>
        <div style={{ flex:1,paddingTop:8 }}>
          <div className="sidebar-section">{role === 'landlord' ? 'Management' : 'Tenant Portal'}</div>
          {navItems.map(item => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </NavLink>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="user-chip">
            <div className="user-avatar">{initials}</div>
            <div className="user-info">
              <div className="user-email">{user?.email}</div>
              <div className="user-role">{role}</div>
            </div>
          </div>
          <button className="nav-item" onClick={handleSignOut} style={{ marginTop:4,color:'var(--text3)' }}>
            <span className="nav-icon">↩</span>Sign out
          </button>
        </div>
      </aside>

      {/* MOBILE TOP BAR */}
      <header className="mobile-topbar">
        <span className="mobile-topbar-logo">Prop<span>Manager</span></span>
        <span className="mobile-topbar-title" style={{ color:'var(--text2)',fontSize:'0.85rem' }}>{pageTitle}</span>
        <div style={{ width:32 }} />
      </header>

      {/* MOBILE BOTTOM NAV */}
      <nav className="bottom-nav">
        <div className="bottom-nav-inner">
          {bottomItems.map(item => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) => `bottom-nav-item${isActive ? ' active' : ''}`}>
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
          <button className="bottom-nav-item" onClick={() => setDrawer(true)}>
            <span className="nav-icon">⋯</span>
            More
          </button>
        </div>
      </nav>

      {drawer && (
        <MoreDrawer
          items={extraItems}
          onSignOut={handleSignOut}
          onClose={() => setDrawer(false)}
        />
      )}
    </>
  )
}
