const paths = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  property: 'M4 21V4h12v17 M16 9h4v12 M2 21h20 M8 8h4 M8 12h4 M8 16h4',
  units: 'M4 21h16 M6 21V3h12v18 M14 12h.01',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  ledger: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
  payment: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  arrears: 'M12 3 2 20h20z M12 9v4 M12 16h.01',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  signout: 'M10 4H4v16h6 M10 12h11 M17 8l4 4-4 4',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  refresh: 'M20 10a8 8 0 1 0-2 8 M20 4v6h-6',
}

export function WorkspaceIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="workspace-brand">
      <span className="workspace-brand-mark"><WorkspaceIcon name="property" /></span>
      <span>PropManager</span>
    </span>
  )
}

export function PageHeader({ title, description, children }) {
  return (
    <header className="workspace-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="workspace-page-actions">{children}</div>}
    </header>
  )
}
