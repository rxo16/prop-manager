import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert } from './Feedback'
import Modal from './Modal'
import { Brand, WorkspaceIcon } from './Workspace'

const landlordGroups = [
  { label: 'Portfolio', items: [
    { to: '/dashboard', icon: 'dashboard', label: 'Dashboard', mobileLabel: 'Home' },
    { to: '/properties', icon: 'property', label: 'Properties' },
    { to: '/units', icon: 'units', label: 'Units' },
    { to: '/allottees', icon: 'people', label: 'Allottees' },
  ] },
  { label: 'Billing', items: [
    { to: '/ledger', icon: 'ledger', label: 'Monthly Ledger', mobileLabel: 'Ledger' },
    { to: '/payments', icon: 'payment', label: 'Payments' },
    { to: '/arrears', icon: 'arrears', label: 'Arrears' },
  ] },
]
const tenantGroups = [
  { label: 'Tenant portal', items: [
    { to: '/my-bill', icon: 'ledger', label: 'My Bill' },
    { to: '/my-payments', icon: 'payment', label: 'My Payments', mobileLabel: 'Payments' },
  ] },
]
const mobileLandlordPaths = ['/dashboard', '/properties', '/ledger', '/payments']

export default function Sidebar() {
  const { user, role, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const landlord = role === 'landlord'
  const groups = landlord ? landlordGroups : tenantGroups
  const items = groups.flatMap(group => group.items)
  const [bottom, more] = [
    items.filter(item => !landlord || mobileLandlordPaths.includes(item.to)),
    items.filter(item => landlord && !mobileLandlordPaths.includes(item.to)),
  ]
  const page = items.find(item => item.to === pathname)
  const initials = user?.email?.slice(0, 2).toUpperCase() || 'PM'

  async function handleSignOut() {
    setSignOutError(false)
    const { error } = await signOut()
    if (error) {
      setSignOutError(true)
      return
    }
    navigate('/login', { replace: true })
  }

  return (
    <>
      <aside className="workspace-sidebar">
        <Brand />
        <nav className="workspace-nav" aria-label="Main navigation">
          {groups.map(group => (
            <section key={group.label} aria-label={group.label}>
              <p className="workspace-nav-label">{group.label}</p>
              {group.items.map(item => (
                <NavLink key={item.to} to={item.to} className="workspace-nav-link">
                  <WorkspaceIcon name={item.icon} />{item.label}
                </NavLink>
              ))}
            </section>
          ))}
        </nav>
        <div className="workspace-account">
          <div className="workspace-account-profile">
            <span className="workspace-avatar" aria-hidden="true">{initials}</span>
            <div><strong>{landlord ? 'Landlord' : 'Tenant'}</strong><small>{user?.email}</small></div>
          </div>
          {signOutError && <Alert variant="error">Unable to sign out. Please try again.</Alert>}
          <button type="button" className="workspace-nav-link" onClick={handleSignOut}>
            <WorkspaceIcon name="signout" />Sign out
          </button>
        </div>
      </aside>

      <header className="workspace-mobile-header">
        <Brand />
        <span>{page?.label}</span>
      </header>

      <nav className="workspace-bottom-nav" aria-label="Mobile navigation">
        {bottom.map(item => (
          <NavLink key={item.to} to={item.to}>
            <WorkspaceIcon name={item.icon} />{item.mobileLabel || item.label}
          </NavLink>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={drawer}
          className={more.some(item => item.to === pathname) ? 'active' : undefined}
          onClick={() => setDrawer(true)}>
          <WorkspaceIcon name="more" />More
        </button>
      </nav>

      {drawer && (
        <Modal title={landlord ? 'More' : 'Account'} onClose={() => setDrawer(false)}>
          <nav className="workspace-drawer" aria-label="More navigation">
            {more.map(item => (
              <NavLink key={item.to} to={item.to} onClick={() => setDrawer(false)}>
                <WorkspaceIcon name={item.icon} />{item.label}
              </NavLink>
            ))}
          </nav>
          {signOutError && <Alert variant="error">Unable to sign out. Please try again.</Alert>}
          <button type="button" className="btn btn-secondary btn-full" onClick={handleSignOut}>
            <WorkspaceIcon name="signout" />Sign out
          </button>
        </Modal>
      )}
    </>
  )
}
