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
    const { error } = await signIn(email, password)
    if (error) {
      setError(isAuthRetryableFetchError(error)
        ? 'Unable to reach the sign-in service. Check your connection and try again.'
        : error.message)
    }
    setLoading(false)
  }

  return (
    <div style={{
      minHeight:'100vh',display:'flex',flexDirection:'column',
      alignItems:'center',justifyContent:'center',
      background:'linear-gradient(135deg,#EFF4FF 0%,#F5F7FA 50%,#EFF4FF 100%)',
      padding:'20px',
    }}>
      {/* Logo */}
      <div style={{ textAlign:'center',marginBottom:32 }}>
        <div style={{
          width:60,height:60,borderRadius:18,background:'var(--accent)',
          display:'flex',alignItems:'center',justifyContent:'center',
          fontSize:28,margin:'0 auto 14px',
          boxShadow:'0 8px 24px rgba(37,99,235,0.3)',
        }}>🏢</div>
        <h1 style={{ fontSize:'1.6rem',marginBottom:4 }}>
          Prop<span style={{ color:'var(--accent)' }}>Manager</span>
        </h1>
        <p style={{ color:'var(--text2)',fontSize:13 }}>Property management, simplified</p>
      </div>

      {/* Card */}
      <div className="card" style={{ width:'100%',maxWidth:380,padding:'28px 24px' }}>
        <h2 style={{ marginBottom:4,fontSize:'1.05rem' }}>Welcome back</h2>
        <p style={{ color:'var(--text2)',fontSize:13,marginBottom:22 }}>Sign in to continue</p>

        {error && <Alert variant="error">{error}</Alert>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email address</label>
            <input id="login-email" className="form-input" type="email" autoComplete="username" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="form-group" style={{ marginBottom:20 }}>
            <label className="form-label" htmlFor="login-password">Password</label>
            <input id="login-password" className="form-input" type="password" autoComplete="current-password" placeholder="••••••••"
              value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary btn-full" type="submit" disabled={loading}
            style={{ padding:'13px',fontSize:'14px',borderRadius:'var(--radius-sm)' }}>
            {loading ? 'Signing in…' : 'Sign in →'}
          </button>
        </form>
      </div>

      <p style={{ color:'var(--text3)',fontSize:12,marginTop:20,textAlign:'center' }}>
        Tenants: use the link sent to your email to set your password
      </p>
    </div>
  )
}
