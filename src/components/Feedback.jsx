export function Alert({ variant, children, style }) {
  return (
    <div className={`alert alert-${variant}`} role={variant === 'error' ? 'alert' : undefined} style={style}>
      {children}
    </div>
  )
}

export function LoadingIndicator() {
  return (
    <div className="loader" role="status" aria-label="Loading">
      <span className="spinner" aria-hidden="true" />
    </div>
  )
}
