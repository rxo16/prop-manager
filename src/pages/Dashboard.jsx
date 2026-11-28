import { Link } from 'react-router-dom'
import { PageHeader, WorkspaceIcon } from '../components/Workspace'
import { LoadingIndicator } from '../components/Feedback'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { format } from 'date-fns'

function StatCard({ icon, label, value, sub, tone }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}><WorkspaceIcon name={icon} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

function StatusBadge({ status }) {
  const map = { Paid: 'badge-green', Partial: 'badge-yellow', Unpaid: 'badge-red' }
  return <span className={`badge ${map[status] || 'badge-blue'}`}>{status}</span>
}

function InitMonthButton({ month, onDone }) {
  const [loading, setLoading] = useState(false)
  const [msg, setMsg]         = useState('')
  async function go() {
    setLoading(true); setMsg('')
    const { data, error } = await supabase.rpc('initialize_month', { p_month: month })
    setMsg(error ? '❌ ' + error.message : '✅ ' + data)
    setLoading(false)
    if (!error) onDone()
  }
  return (
    <div>
      <button className="btn btn-primary btn-full" onClick={go} disabled={loading}
        style={{ padding: '12px', fontSize: '14px' }}>
        {loading ? 'Initializing…' : '⚡  Initialize ' + format(new Date(month), 'MMMM yyyy')}
      </button>
      {msg && <p style={{ fontSize: 12, marginTop: 8, color: msg.startsWith('✅') ? 'var(--green)' : 'var(--red)', textAlign: 'center' }}>{msg}</p>}
    </div>
  )
}

function getMonthOptions() {
  const opts = []
  const start = new Date(2026, 0, 1)
  const end   = new Date()
  let cur = new Date(start)
  while (cur <= end) {
    opts.push({ val: format(cur, 'yyyy-MM'), label: format(cur, 'MMM yyyy') })
    cur.setMonth(cur.getMonth() + 1)
  }
  return opts.reverse()
}

export default function Dashboard() {
  const [stats, setStats]     = useState(null)
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)
  const [month, setMonth]     = useState(format(new Date(), 'yyyy-MM'))
  const [lastRefresh, setLastRefresh] = useState(Date.now())

  const billingMonth = month + '-01'
  const monthOptions = getMonthOptions()
  const fmt = n => '₹' + (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })

  const load = useCallback(async () => {
    setLoading(true)

    const [ledgerRes, propsRes] = await Promise.all([
      supabase
        .from('monthly_ledger')
        .select('status,total_due,paid,balance,unit_id,allottee_id')
        .eq('billing_month', billingMonth),
      supabase.from('properties').select('id', { count: 'exact', head: true }),
    ])

    const allRows = ledgerRes.data || []

    // Only allotted units (allottee_id is not null)
    const allottedRows = allRows.filter(r => r.allottee_id !== null)

    const totalDue     = allottedRows.reduce((s, r) => s + (r.total_due  || 0), 0)
    const totalPaid    = allottedRows.reduce((s, r) => s + (r.paid       || 0), 0)
    const totalBalance = allottedRows.reduce((s, r) => s + (r.balance    || 0), 0)

    // Paid + Partial count as "collected" for progress bar
    const collectedCount = allottedRows.filter(r => r.status === 'Paid' || r.status === 'Partial').length
    const unpaidCount    = allottedRows.filter(r => r.status === 'Unpaid').length
    const paidCount      = allottedRows.filter(r => r.status === 'Paid').length
    const totalAllotted  = allottedRows.length

    setStats({
      totalDue, totalPaid, totalBalance,
      collectedCount, unpaidCount, paidCount,
      totalAllotted,
      properties: propsRes.count || 0,
    })

    // Pending = only Unpaid rows from allotted units, sorted by balance descending
    const unpaidRows = allottedRows
      .filter(r => r.status === 'Unpaid')
      .sort((a, b) => (b.balance || 0) - (a.balance || 0))

    if (unpaidRows.length > 0) {
      const aIds = [...new Set(unpaidRows.map(r => r.allottee_id).filter(Boolean))]
      const uIds = [...new Set(unpaidRows.map(r => r.unit_id))]
      const [{ data: allottees }, { data: units }] = await Promise.all([
        supabase.from('allottees').select('id,full_name').in('id', aIds),
        supabase.from('units').select('id,unit_number').in('id', uIds),
      ])
      const nameMap = {}; allottees?.forEach(a => { nameMap[a.id] = a.full_name })
      const unitMap = {}; units?.forEach(u => { unitMap[u.id] = u.unit_number })
      setPending(unpaidRows.map(r => ({
        ...r,
        allottee_name: nameMap[r.allottee_id] || '—',
        unit_number:   unitMap[r.unit_id] || '—',
      })))
    } else {
      setPending([])
    }

    setLoading(false)
  }, [billingMonth, lastRefresh])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const interval = setInterval(() => setLastRefresh(Date.now()), 30000)
    return () => clearInterval(interval)
  }, [])

  function refresh() { setLastRefresh(Date.now()) }

  const isCurrentMonth = month === format(new Date(), 'yyyy-MM')

  if (loading && !stats) return <LoadingIndicator />

  // Progress: (Paid + Partial) / total allotted units
  const progressPct = stats && stats.totalAllotted > 0
    ? Math.round((stats.collectedCount / stats.totalAllotted) * 100)
    : 0

  return (
    <div className="page-content">

      <PageHeader title="Dashboard" description="Track billing and collections across your properties.">
        <div className="workspace-inline-actions">
          <select
            className="form-input form-select"
            aria-label="Billing month"
            value={month}
            onChange={e => setMonth(e.target.value)}
          >
            {monthOptions.map(o => (
              <option key={o.val} value={o.val}>{o.label}</option>
            ))}
          </select>
          <button className="btn btn-secondary" onClick={refresh} aria-label="Refresh dashboard"><WorkspaceIcon name="refresh" size={18} /></button>
        </div>
      </PageHeader>

      {/* Stats */}
      {stats && (
        <div className="stats-grid">
          <StatCard icon="property" label="Properties"  value={stats.properties}        sub={`${stats.totalAllotted} allotted units`}                          tone="blue" />
          <StatCard icon="ledger" label="Billed"       value={fmt(stats.totalDue)}     sub={format(new Date(billingMonth), 'MMMM yyyy')}                      tone="violet" />
          <StatCard icon="payment" label="Collected"    value={fmt(stats.totalPaid)}    sub={`${stats.paidCount} fully paid`}                                  tone="green" />
          <StatCard icon="arrears" label="Outstanding"  value={fmt(stats.totalBalance)} sub={`${stats.unpaidCount} unpaid`}                                    tone="red" />
        </div>
      )}

      <div className="dashboard-actions" aria-label="Billing shortcuts">
        <Link to="/ledger"><WorkspaceIcon name="ledger" />Monthly ledger<WorkspaceIcon name="arrow" size={16} /></Link>
        <Link to="/payments"><WorkspaceIcon name="payment" />Payments<WorkspaceIcon name="arrow" size={16} /></Link>
        <Link to="/arrears"><WorkspaceIcon name="arrears" />Arrears<WorkspaceIcon name="arrow" size={16} /></Link>
      </div>

      {/* Collection progress bar — (Paid + Partial) / total allotted */}
      {stats && stats.totalAllotted > 0 && (
        <div className="card card-sm" style={{ marginBottom:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
            <span style={{ fontSize:12, fontWeight:600, color:'var(--text2)' }}>
              Collection Progress
            </span>
            <span style={{ fontSize:12, fontWeight:700, color: progressPct === 100 ? 'var(--green)' : 'var(--accent)' }}>
              {progressPct}%
            </span>
          </div>
          <div style={{ height:8, background:'var(--bg3)', borderRadius:4, overflow:'hidden' }}>
            <div style={{
              height:'100%',
              width:`${progressPct}%`,
              background: progressPct === 100 ? 'var(--green)' : 'var(--accent)',
              borderRadius:4,
              transition:'width 0.5s ease',
            }} />
          </div>
          <div style={{ display:'flex', justifyContent:'space-between', marginTop:6 }}>
            <span style={{ fontSize:11, color:'var(--green)' }}>
              {stats.collectedCount} collected (paid + partial)
            </span>
            <span style={{ fontSize:11, color:'var(--red)' }}>
              {stats.unpaidCount} unpaid · {stats.totalAllotted} total
            </span>
          </div>
        </div>
      )}

      {/* Unpaid list — sorted by balance descending */}
      <div className="section-header">
        <h2 className="section-title">Unpaid units</h2>
        {pending.length > 0 && <span className="badge badge-red">{pending.length}</span>}
      </div>

      {loading ? (
        <div style={{ textAlign:'center', padding:'20px', color:'var(--text3)', fontSize:13 }}>Refreshing…</div>
      ) : pending.length === 0 ? (
        <div className="card" style={{ textAlign:'center', padding:'32px' }}>
          <div style={{ fontSize:32, marginBottom:10 }}>🎉</div>
          <p style={{ fontWeight:600, color:'var(--green)' }}>
            No unpaid units for {format(new Date(billingMonth), 'MMMM yyyy')}!
          </p>
        </div>
      ) : (
        <>
          {/* Mobile */}
          <div className="mobile-list">
            {pending.map((row, idx) => (
              <div key={row.unit_id} className="list-card">
                <div className="list-card-row">
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <div style={{
                      width:24, height:24, borderRadius:'50%',
                      background:'var(--red-bg)', border:'1px solid var(--red-border)',
                      display:'flex', alignItems:'center', justifyContent:'center',
                      fontSize:11, fontWeight:700, color:'var(--red)', flexShrink:0,
                    }}>{idx + 1}</div>
                    <div>
                      <div style={{ fontWeight:700, fontSize:15, color:'var(--text)' }}>{row.unit_number}</div>
                      <div style={{ color:'var(--text2)', fontSize:12 }}>{row.allottee_name}</div>
                    </div>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
                <div className="list-card-row" style={{ marginTop:10 }}>
                  <div><div className="list-card-label">Total Due</div><div className="list-card-value">{fmt(row.total_due)}</div></div>
                  <div style={{ textAlign:'center' }}><div className="list-card-label">Paid</div><div className="list-card-value" style={{ color:'var(--green)' }}>{fmt(row.paid)}</div></div>
                  <div style={{ textAlign:'right' }}><div className="list-card-label">Balance</div><div className="list-card-value" style={{ color:'var(--red)', fontWeight:700 }}>{fmt(row.balance)}</div></div>
                </div>
              </div>
            ))}
          </div>
          {/* Desktop */}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Unit</th>
                  <th>Tenant</th>
                  <th>Total Due</th>
                  <th>Paid</th>
                  <th>Balance ↓</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((row, idx) => (
                  <tr key={row.unit_id}>
                    <td style={{ color:'var(--text3)', fontWeight:600 }}>{idx + 1}</td>
                    <td style={{ fontWeight:600, color:'var(--text)' }}>{row.unit_number}</td>
                    <td>{row.allottee_name}</td>
                    <td>{fmt(row.total_due)}</td>
                    <td style={{ color:'var(--green)' }}>{fmt(row.paid)}</td>
                    <td style={{ color:'var(--red)', fontWeight:700 }}>{fmt(row.balance)}</td>
                    <td><StatusBadge status={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Initialize month */}
      {isCurrentMonth && (
        <div className="card" style={{ marginTop:20 }}>
          <p style={{ fontSize:13, color:'var(--text2)', marginBottom:14 }}>
            Run once at the start of each month to create billing rows for all units.
          </p>
          <InitMonthButton month={billingMonth} onDone={refresh} />
        </div>
      )}
    </div>
  )
}
