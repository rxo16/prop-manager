import { Brand, WorkspaceIcon } from '../components/Workspace'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { Alert } from '../components/Feedback'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const { error } = await signIn(email, password)
      if (error && !isAuthRetryableFetchError(error)) {
        setError(error.message)
      } else if (error) {
        setError('Unable to reach the sign-in service. Check your connection and try again.')
      }
    } catch {
      setError('Unable to reach the sign-in service. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-shell">
      <aside className="login-brand-panel">
        <Brand />
        <div className="login-brand-copy">
          <h2>Property management</h2>
        </div>
      </aside>
      <div className="login-main">
        <div className="login-mobile-brand"><Brand /></div>
        <div className="login-form-panel">
          <h1>Sign in</h1>
          <p>Access your property workspace or tenant portal.</p>
          {error && <Alert variant="error">{error}</Alert>}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email address</label>
              <input id="login-email" className="form-input" type="email" autoComplete="username"
                value={email} onChange={event => setEmail(event.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input id="login-password" className="form-input" type="password" autoComplete="current-password"
                value={password} onChange={event => setPassword(event.target.value)} required />
            </div>
            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}<WorkspaceIcon name="arrow" size={18} />
            </button>
          </form>
          <p className="login-help">New tenant? Use the invitation from your property manager to set up your account.</p>
        </div>
      </div>
    </main>
  )
}
