import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { format } from 'date-fns'

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3 className="modal-title">{title}</h3><button className="modal-close" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  )
}

// ── PAYMENTS ──────────────────────────────────────────────
export function Payments() {
  const [payments, setPayments] = useState([])
  const [units, setUnits]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [month, setMonth]       = useState(format(new Date(),'yyyy-MM'))
  const billingMonth = month + '-01'
  const blank = { unit_id:'',amount:'',payment_date:format(new Date(),'yyyy-MM-dd'),mode:'UPI',reference:'',notes:'' }
  const [form, setForm] = useState(blank)
  const fmt = n => '₹'+Number(n||0).toLocaleString('en-IN')

  async function load() {
    setLoading(true)
    const [{ data:p },{ data:u }] = await Promise.all([
      supabase.from('payments').select('*,units(unit_number),allottees(full_name)').eq('billing_month',billingMonth).order('payment_date',{ascending:false}),
      supabase.from('units').select('id,unit_number').order('unit_number'),
    ])
    setPayments(p||[]); setUnits(u||[]); setLoading(false)
  }
  useEffect(() => { load() },[month])

  async function handleSave() {
    if (!form.unit_id||!form.amount) { setError('Unit and amount are required'); return }
    setSaving(true); setError('')
    const { data:allottees } = await supabase.from('allottees').select('id').eq('unit_id',form.unit_id).is('move_out_date',null).limit(1)
    const allottee_id = allottees?.[0]?.id||null
    const { error } = await supabase.from('payments').insert({...form,allottee_id,amount:parseFloat(form.amount),billing_month:billingMonth})
    if (error) { setError(error.message); setSaving(false); return }
    await load(); setSaving(false); setShowModal(false)
  }
  const f = k => e => setForm(p => ({...p,[k]:e.target.value}))
  const total = payments.reduce((s,p) => s+(p.amount||0),0)

  const monthOptions = (() => {
    const opts=[]; const start=new Date(2026,0,1); const end=new Date(); end.setMonth(end.getMonth()+1)
    let cur=new Date(start)
    while(cur<=end){ opts.push({val:format(cur,'yyyy-MM'),label:format(cur,'MMM yyyy')}); cur.setMonth(cur.getMonth()+1) }
    return opts
  })()

  return (
    <div className="page-content">
      <div className="page-header-row">
        <div className="page-header"><h1>Payments</h1><p>{payments.length} payments · {fmt(total)}</p></div>
        <button className="btn btn-primary" onClick={() => { setForm({...blank,billing_month:billingMonth}); setError(''); setShowModal(true) }}>＋ Log</button>
      </div>

      <div style={{ marginBottom:14 }}>
        <select className="form-input form-select" style={{ maxWidth:180 }} value={month} onChange={e => setMonth(e.target.value)}>
          {monthOptions.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
        </select>
      </div>

      {loading ? <div className="loader"><div className="spinner"/></div>
      : payments.length===0 ? (
        <div className="empty-state"><div className="empty-icon">💳</div><p>No payments for {format(new Date(billingMonth),'MMMM yyyy')}.</p></div>
      ) : (
        <>
          <div className="mobile-list">
            {payments.map(p => (
              <div key={p.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--green)' }}>{fmt(p.amount)}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>Unit {p.units?.unit_number} · {p.allottees?.full_name||'—'}</div>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <span className="badge badge-blue">{p.mode}</span>
                    <div style={{ fontSize:12,color:'var(--text3)',marginTop:4 }}>{p.payment_date?format(new Date(p.payment_date),'dd MMM'):''}</div>
                  </div>
                </div>
                {p.reference && <div style={{ fontSize:12,color:'var(--text3)',marginTop:6,fontFamily:'monospace' }}>{p.reference}</div>}
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Unit</th><th>Tenant</th><th>Amount</th><th>Mode</th><th>Reference</th></tr></thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td>{p.payment_date?format(new Date(p.payment_date),'dd MMM yyyy'):'—'}</td>
                    <td style={{ fontWeight:600,color:'var(--text)' }}>{p.units?.unit_number}</td>
                    <td>{p.allottees?.full_name||'—'}</td>
                    <td style={{ color:'var(--green)',fontWeight:600 }}>{fmt(p.amount)}</td>
                    <td><span className="badge badge-blue">{p.mode}</span></td>
                    <td style={{ color:'var(--text3)',fontFamily:'monospace',fontSize:12 }}>{p.reference||'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showModal && (
        <Modal title="Log Payment" onClose={() => setShowModal(false)}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group"><label className="form-label">Unit *</label>
            <select className="form-input form-select" value={form.unit_id} onChange={f('unit_id')}>
              <option value="">Select unit…</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.unit_number}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Amount (₹) *</label><input className="form-input" type="number" value={form.amount} onChange={f('amount')} placeholder="12000" autoFocus /></div>
            <div className="form-group"><label className="form-label">Date</label><input className="form-input" type="date" value={form.payment_date} onChange={f('payment_date')} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Mode</label>
              <select className="form-input form-select" value={form.mode} onChange={f('mode')}>
                {['UPI','NEFT','Cash','Cheque','Other'].map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Reference</label><input className="form-input" value={form.reference} onChange={f('reference')} placeholder="UPI ref / Cheque no." /></div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving?'Saving…':'Log Payment'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── ARREARS ──────────────────────────────────────────────
export function Arrears() {
  const [rows, setRows]   = useState([])
  const [loading, setLoading] = useState(true)
  const fmt = n => '₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0})

  async function load() {
    setLoading(true)

    // Step 1: Find the latest billing month that exists in the ledger
    const { data: latestEntry } = await supabase
      .from('monthly_ledger')
      .select('billing_month')
      .order('billing_month', { ascending: false })
      .limit(1)

    if (!latestEntry || latestEntry.length === 0) {
      setRows([]); setLoading(false); return
    }

    const latestMonth = latestEntry[0].billing_month

    // Step 2: Get ALL rows for that latest month only — regardless of status
    // Then filter to only those with outstanding balance
    const { data: monthRows } = await supabase
      .from('monthly_ledger')
      .select('*,units(unit_number,properties(name)),allottees(full_name)')
      .eq('billing_month', latestMonth)
      .not('allottee_id', 'is', null)  // only allotted units
      .gt('balance', 0)                // only those with balance due
      .order('balance', { ascending: false })

    setRows(monthRows || [])
    setLoading(false)
  }

  useEffect(() => { load() },[])

  const total = rows.reduce((s,r) => s+(r.balance||0),0)
  const displayMonth = rows.length > 0 && rows[0].billing_month
    ? format(new Date(rows[0].billing_month), 'MMMM yyyy')
    : ''

  return (
    <div className="page-content">
      <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:16 }}>
        <div className="page-header" style={{ marginBottom:0 }}>
          <h1>Arrears</h1>
          <p>Outstanding balance · {displayMonth || 'latest billing month'}</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load}>🔄 Refresh</button>
      </div>

      {rows.length>0 && (
        <div className="card" style={{ background:'var(--red-bg)',border:'1px solid var(--red-border)',marginBottom:16,display:'flex',alignItems:'center',justifyContent:'space-between' }}>
          <div><div style={{ fontSize:11,color:'var(--red)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:2 }}>Total Outstanding</div>
            <div style={{ fontFamily:'var(--font-head)',fontSize:'1.6rem',fontWeight:700,color:'var(--red)' }}>{fmt(total)}</div>
          </div>
          <div style={{ textAlign:'right' }}>
            <div style={{ fontSize:11,color:'var(--text3)' }}>Across</div>
            <div style={{ fontFamily:'var(--font-head)',fontSize:'1.3rem',fontWeight:700,color:'var(--text)' }}>{rows.length} units</div>
          </div>
        </div>
      )}

      {loading ? <div className="loader"><div className="spinner"/></div>
      : rows.length===0 ? (
        <div className="empty-state"><div className="empty-icon">✅</div><p style={{ color:'var(--green)',fontWeight:600 }}>No arrears! All units fully paid.</p></div>
      ) : (
        <>
          <div className="mobile-list">
            {rows.map(r => (
              <div key={r.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--text)' }}>Unit {r.units?.unit_number}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>{r.allottees?.full_name||'Vacant'} · {r.billing_month?format(new Date(r.billing_month),'MMM yyyy'):'—'}</div>
                  </div>
                  <span className={`badge ${r.status==='Partial'?'badge-yellow':'badge-red'}`}>{r.status}</span>
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginTop:10 }}>
                  <div><div className="list-card-label">Total Due</div><div className="list-card-value">{fmt(r.total_due)}</div></div>
                  <div><div className="list-card-label">Paid</div><div className="list-card-value" style={{ color:'var(--green)' }}>{fmt(r.paid)}</div></div>
                  <div><div className="list-card-label">Balance</div><div className="list-card-value" style={{ color:'var(--red)',fontWeight:700 }}>{fmt(r.balance)}</div></div>
                </div>
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Unit</th><th>Property</th><th>Tenant</th><th>Month</th><th>Total Due</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight:600,color:'var(--text)' }}>{r.units?.unit_number}</td>
                    <td style={{ color:'var(--text3)' }}>{r.units?.properties?.name}</td>
                    <td>{r.allottees?.full_name||'Vacant'}</td>
                    <td>{r.billing_month?format(new Date(r.billing_month),'MMM yyyy'):'—'}</td>
                    <td>{fmt(r.total_due)}</td>
                    <td style={{ color:'var(--green)' }}>{fmt(r.paid)}</td>
                    <td style={{ color:'var(--red)',fontWeight:700 }}>{fmt(r.balance)}</td>
                    <td><span className={`badge ${r.status==='Partial'?'badge-yellow':'badge-red'}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

// ── MY BILL (Tenant) ──────────────────────────────────────
export function MyBill() {
  const [rows, setRows]   = useState([])
  const [loading, setLoading] = useState(true)
  const fmt = n => n!=null ? '₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:0}) : '—'

  useEffect(() => {
  async function load() {
    setLoading(true)

    // Step 1: Find the latest billing month that exists in the ledger
    const { data: latestEntry } = await supabase
      .from('monthly_ledger')
      .select('billing_month')
      .order('billing_month', { ascending: false })
      .limit(1)

    if (!latestEntry || latestEntry.length === 0) {
      setRows([]); setLoading(false); return
    }

    const latestMonth = latestEntry[0].billing_month

    // Step 2: Get ALL rows for that latest month only — regardless of status
    // Then filter to only those with outstanding balance
    const { data: monthRows } = await supabase
      .from('monthly_ledger')
      .select('*,units(unit_number,properties(name)),allottees(full_name)')
      .eq('billing_month', latestMonth)
      .not('allottee_id', 'is', null)  // only allotted units
      .gt('balance', 0)                // only those with balance due
      .order('balance', { ascending: false })

    setRows(monthRows || [])
    setLoading(false)
  }
    load()
  },[])

  const current = rows[0]

  return (
    <div className="page-content">
      <div className="page-header"><h1>My Bill</h1><p>Your billing history</p></div>

      {current && (
        <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:20 }}>
          <div className="stat-card" style={{ gridColumn:'1/-1',background:current.balance>0?'var(--red-bg)':'var(--green-bg)',border:`1px solid ${current.balance>0?'var(--red-border)':'var(--green-border)'}` }}>
            <div className="stat-label">Amount Due — {current.billing_month?format(new Date(current.billing_month),'MMMM yyyy'):''}</div>
            <div className="stat-value" style={{ color:current.balance>0?'var(--red)':'var(--green)',fontSize:'2rem' }}>{fmt(current.balance)}</div>
            <span className={`badge ${current.status==='Paid'?'badge-green':current.status==='Partial'?'badge-yellow':'badge-red'}`} style={{ marginTop:6 }}>{current.status}</span>
          </div>
          <div className="stat-card"><div className="stat-label">Gross Bill</div><div className="stat-value" style={{ fontSize:'1.2rem' }}>{fmt(current.gross_bill)}</div></div>
          <div className="stat-card"><div className="stat-label">Paid</div><div className="stat-value" style={{ fontSize:'1.2rem',color:'var(--green)' }}>{fmt(current.paid)}</div></div>
        </div>
      )}

      {loading ? <div className="loader"><div className="spinner"/></div>
      : rows.length===0 ? (
        <div className="empty-state"><div className="empty-icon">📄</div><p>No billing history yet.</p></div>
      ) : (
        <>
          <div className="mobile-list">
            {rows.map(r => (
              <div key={r.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--text)' }}>{r.billing_month?format(new Date(r.billing_month),'MMMM yyyy'):'—'}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>Unit {r.units?.unit_number}</div>
                  </div>
                  <span className={`badge ${r.status==='Paid'?'badge-green':r.status==='Partial'?'badge-yellow':'badge-red'}`}>{r.status}</span>
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginTop:10 }}>
                  {[['Electricity',fmt(r.electricity_bill)],['Rent',fmt(r.rent)],['Maintenance',fmt(r.maintenance)],['Arrears B/F',fmt(r.arrears_bf)],['Total Due',fmt(r.total_due)],['Balance',fmt(r.balance)]].map(([l,v],i) => (
                    <div key={l}><div className="list-card-label">{l}</div><div className="list-card-value" style={{ color:i===5&&r.balance>0?'var(--red)':i===5?'var(--green)':undefined }}>{v}</div></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Month</th><th>Electricity</th><th>Rent</th><th>Maint.</th><th>Arrears B/F</th><th>Total Due</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight:600,color:'var(--text)' }}>{r.billing_month?format(new Date(r.billing_month),'MMM yyyy'):'—'}</td>
                    <td>{fmt(r.electricity_bill)}</td>
                    <td>{fmt(r.rent)}</td>
                    <td>{fmt(r.maintenance)}</td>
                    <td style={{ color:r.arrears_bf>0?'var(--red)':'var(--text3)' }}>{fmt(r.arrears_bf)}</td>
                    <td style={{ fontWeight:600 }}>{fmt(r.total_due)}</td>
                    <td style={{ color:'var(--green)' }}>{fmt(r.paid)}</td>
                    <td style={{ fontWeight:700,color:r.balance>0?'var(--red)':'var(--green)' }}>{fmt(r.balance)}</td>
                    <td><span className={`badge ${r.status==='Paid'?'badge-green':r.status==='Partial'?'badge-yellow':'badge-red'}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

// ── MY PAYMENTS (Tenant) ──────────────────────────────────
export function MyPayments() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading]   = useState(true)
  const fmt = n => '₹'+Number(n||0).toLocaleString('en-IN')

  useEffect(() => {
  async function load() {
    setLoading(true)

    // Step 1: Find the latest billing month that exists in the ledger
    const { data: latestEntry } = await supabase
      .from('monthly_ledger')
      .select('billing_month')
      .order('billing_month', { ascending: false })
      .limit(1)

    if (!latestEntry || latestEntry.length === 0) {
      setRows([]); setLoading(false); return
    }

    const latestMonth = latestEntry[0].billing_month

    // Step 2: Get ALL rows for that latest month only — regardless of status
    // Then filter to only those with outstanding balance
    const { data: monthRows } = await supabase
      .from('monthly_ledger')
      .select('*,units(unit_number,properties(name)),allottees(full_name)')
      .eq('billing_month', latestMonth)
      .not('allottee_id', 'is', null)  // only allotted units
      .gt('balance', 0)                // only those with balance due
      .order('balance', { ascending: false })

    setRows(monthRows || [])
    setLoading(false)
  }
    load()
  },[])

  const total = payments.reduce((s,p) => s+(p.amount||0),0)

  return (
    <div className="page-content">
      <div className="page-header"><h1>My Payments</h1><p>Total paid: {fmt(total)}</p></div>
      {loading ? <div className="loader"><div className="spinner"/></div>
      : payments.length===0 ? (
        <div className="empty-state"><div className="empty-icon">💳</div><p>No payments recorded yet.</p></div>
      ) : (
        <>
          <div className="mobile-list">
            {payments.map(p => (
              <div key={p.id} className="list-card">
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700,fontSize:15,color:'var(--green)' }}>{fmt(p.amount)}</div>
                    <div style={{ color:'var(--text2)',fontSize:12 }}>{p.billing_month?format(new Date(p.billing_month),'MMMM yyyy'):'—'}</div>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <span className="badge badge-blue">{p.mode}</span>
                    <div style={{ fontSize:12,color:'var(--text3)',marginTop:4 }}>{p.payment_date?format(new Date(p.payment_date),'dd MMM yyyy'):''}</div>
                  </div>
                </div>
                {p.reference && <div style={{ fontSize:12,color:'var(--text3)',marginTop:6,fontFamily:'monospace' }}>{p.reference}</div>}
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>For Month</th><th>Unit</th><th>Amount</th><th>Mode</th><th>Reference</th></tr></thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td>{p.payment_date?format(new Date(p.payment_date),'dd MMM yyyy'):'—'}</td>
                    <td>{p.billing_month?format(new Date(p.billing_month),'MMM yyyy'):'—'}</td>
                    <td>{p.units?.unit_number}</td>
                    <td style={{ color:'var(--green)',fontWeight:600 }}>{fmt(p.amount)}</td>
                    <td><span className="badge badge-blue">{p.mode}</span></td>
                    <td style={{ color:'var(--text3)',fontFamily:'monospace',fontSize:12 }}>{p.reference||'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
