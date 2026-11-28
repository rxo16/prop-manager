import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { format } from 'date-fns'

function StatusBadge({ status }) {
  const map = { Paid:'badge-green', Partial:'badge-yellow', Unpaid:'badge-red' }
  return <span className={`badge ${map[status]||'badge-blue'}`}>{status||'Unpaid'}</span>
}

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function Ledger() {
  const [rows, setRows]             = useState([])
  const [loading, setLoading]       = useState(true)
  const [savingClose, setSavingClose] = useState(null)
  const [month, setMonth]           = useState('2026-01')
  const [filterStatus, setFilter]   = useState('all')
  const [initMsg, setInitMsg]       = useState('')
  const [initing, setIniting]       = useState(false)

  // Opening reading modal
  const [openModal, setOpenModal]   = useState(null)
  const [openVal, setOpenVal]       = useState('')
  const [openSaving, setOpenSaving] = useState(false)
  const [openMsg, setOpenMsg]       = useState('')

  // Arrears modal
  const [arrearsModal, setArrearsModal] = useState(null)
  const [arrearsVal, setArrearsVal]     = useState('')
  const [arrearsSaving, setArrearsSaving] = useState(false)
  const [arrearsMsg, setArrearsMsg]     = useState('')

  const billingMonth = month + '-01'

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('monthly_ledger')
      .select('*, units(unit_number, properties(name)), allottees(full_name)')
      .eq('billing_month', billingMonth)
      .order('units(unit_number)')
    setRows(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [month])

  const filtered = filterStatus === 'all' ? rows : rows.filter(r => r.status === filterStatus)

  async function handleInit() {
    setIniting(true); setInitMsg('')
    const { data, error } = await supabase.rpc('initialize_month', { p_month: billingMonth })
    setInitMsg(error ? '❌ ' + error.message : '✅ ' + data)
    await load()
    setIniting(false)
  }

  async function updateClosingReading(id, value) {
    const num = parseFloat(value)
    if (isNaN(num)) return
    setSavingClose(id)
    await supabase.from('monthly_ledger').update({ closing_reading: num }).eq('id', id)
    await load()
    setSavingClose(null)
  }

  async function handleSaveOpening() {
    const val = parseFloat(openVal)
    if (isNaN(val) || val < 0) { setOpenMsg('❌ Enter a valid reading'); return }
    setOpenSaving(true); setOpenMsg('')
    const { data, error } = await supabase.rpc('set_opening_reading', {
      p_unit_id:      openModal.unit_id,
      p_month:        billingMonth,
      p_opening_read: val,
    })
    if (error) { setOpenMsg('❌ ' + error.message) }
    else { setOpenMsg('✅ ' + data); await load() }
    setOpenSaving(false)
  }

  async function handleSaveArrears() {
    const val = parseFloat(arrearsVal)
    if (isNaN(val) || val < 0) { setArrearsMsg('❌ Enter a valid amount'); return }
    setArrearsSaving(true); setArrearsMsg('')
    const { data, error } = await supabase.rpc('set_opening_arrears', {
      p_unit_id: arrearsModal.unit_id,
      p_month:   billingMonth,
      p_arrears: val,
    })
    if (error) { setArrearsMsg('❌ ' + error.message) }
    else { setArrearsMsg('✅ ' + data); await load() }
    setArrearsSaving(false)
  }

  const fmt = n => n != null ? '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '—'

  const totals = rows.reduce((acc, r) => ({
    gross:   acc.gross   + (r.gross_bill || 0),
    due:     acc.due     + (r.total_due  || 0),
    paid:    acc.paid    + (r.paid       || 0),
    balance: acc.balance + (r.balance    || 0),
  }), { gross:0, due:0, paid:0, balance:0 })

  const monthOptions = (() => {
    const opts = []
    const start = new Date(2026, 0, 1)
    const end   = new Date(); end.setMonth(end.getMonth() + 1)
    let cur = new Date(start)
    while (cur <= end) {
      opts.push({ val: format(cur, 'yyyy-MM'), label: format(cur, 'MMM yyyy') })
      cur.setMonth(cur.getMonth() + 1)
    }
    return opts
  })()

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Monthly Ledger</h1>
        <p>Enter readings · Set opening units · Adjust arrears</p>
      </div>

      {/* Controls */}
      <div className="filter-row" style={{ display:'flex', gap:10, marginBottom:14, flexWrap:'wrap', alignItems:'center' }}>
        <select className="form-input form-select" style={{ width:150 }} value={month} onChange={e => setMonth(e.target.value)}>
          {monthOptions.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
        </select>
        <select className="form-input form-select" style={{ width:140 }} value={filterStatus} onChange={e => setFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="Unpaid">Unpaid</option>
          <option value="Partial">Partial</option>
          <option value="Paid">Paid</option>
        </select>
        <button className="btn btn-primary" onClick={handleInit} disabled={initing}>
          {initing ? 'Initializing…' : '⚡ Initialize Month'}
        </button>
        {initMsg && <span style={{ fontSize:12, color:initMsg.startsWith('✅')?'var(--green)':'var(--red)' }}>{initMsg}</span>}
      </div>

      {/* First month tip */}
      {month === '2026-01' && rows.length > 0 && (
        <div className="alert alert-info" style={{ marginBottom:14 }}>
          💡 <strong>First month setup:</strong> Use <strong>Edit Opening</strong> to set the meter reading at the start of January, and <strong>Edit Arrears</strong> to enter any dues owed before you started using this app.
        </div>
      )}

      {/* Summary bar */}
      {rows.length > 0 && (
        <div className="summary-bar" style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10, marginBottom:16 }}>
          {[
            { label:'Gross Billed', value:fmt(totals.gross),   color:'var(--text)' },
            { label:'Total Due',    value:fmt(totals.due),     color:'var(--accent)' },
            { label:'Collected',    value:fmt(totals.paid),    color:'var(--green)' },
            { label:'Outstanding',  value:fmt(totals.balance), color:'var(--red)' },
          ].map(s => (
            <div key={s.label} className="card card-sm" style={{ textAlign:'center' }}>
              <div style={{ fontSize:10, color:'var(--text3)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.8px', fontWeight:600 }}>{s.label}</div>
              <div style={{ fontFamily:'var(--font-head)', fontSize:'1rem', fontWeight:700, color:s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="loader"><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <p>No ledger rows for {format(new Date(billingMonth), 'MMMM yyyy')}.</p>
          <p style={{ fontSize:12, marginTop:8 }}>Click <strong>Initialize Month</strong> above to create rows for all units.</p>
        </div>
      ) : (
        <>
          {/* ── MOBILE LIST ── */}
          <div className="mobile-list">
            {filtered.map(row => (
              <div key={row.id} className="list-card">
                {/* Header */}
                <div className="list-card-row">
                  <div>
                    <div style={{ fontWeight:700, fontSize:15, color:'var(--text)' }}>
                      Unit {row.units?.unit_number}
                    </div>
                    <div style={{ color:'var(--text2)', fontSize:12 }}>
                      {row.allottees?.full_name || 'Vacant'} · {row.units?.properties?.name}
                    </div>
                  </div>
                  <StatusBadge status={row.status} />
                </div>

                {/* Readings row */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:12 }}>
                  {/* Opening reading */}
                  <div style={{ background:'var(--bg3)', borderRadius:'var(--radius-xs)', padding:'10px 12px' }}>
                    <div style={{ fontSize:10, color:'var(--text3)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:4 }}>Opening Units</div>
                    <div style={{ fontFamily:'monospace', fontSize:15, fontWeight:700, color:'var(--text)', marginBottom:6 }}>
                      {row.opening_reading ?? '—'}
                    </div>
                    <button className="btn btn-secondary btn-sm" style={{ width:'100%', justifyContent:'center' }}
                      onClick={() => { setOpenModal(row); setOpenVal(row.opening_reading||''); setOpenMsg('') }}>
                      ✏️ Edit Opening
                    </button>
                  </div>
                  {/* Closing reading */}
                  <div style={{ background:'var(--yellow-bg)', border:'1px dashed var(--yellow-border)', borderRadius:'var(--radius-xs)', padding:'10px 12px' }}>
                    <div style={{ fontSize:10, color:'var(--yellow)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:4 }}>Closing Units</div>
                    <ClosingReadingInput
                      row={row}
                      saving={savingClose === row.id}
                      onSave={val => updateClosingReading(row.id, val)}
                    />
                  </div>
                </div>

                {/* Bill breakdown */}
                <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8, marginTop:10 }}>
                  {[
                    ['kWh Used', row.units_consumed ?? '—'],
                    ['Elec Bill', fmt(row.electricity_bill)],
                    ['Rent', fmt(row.rent)],
                    ['Maintenance', fmt(row.maintenance)],
                    ['Gross Bill', fmt(row.gross_bill)],
                    ['Arrears B/F', fmt(row.arrears_bf)],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <div className="list-card-label">{l}</div>
                      <div className="list-card-value">{v}</div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, marginTop:10, padding:'10px', background:'var(--bg3)', borderRadius:'var(--radius-xs)' }}>
                  <div>
                    <div className="list-card-label">Total Due</div>
                    <div style={{ fontWeight:700, color:'var(--accent)', fontSize:14 }}>{fmt(row.total_due)}</div>
                  </div>
                  <div>
                    <div className="list-card-label">Paid</div>
                    <div style={{ fontWeight:700, color:'var(--green)', fontSize:14 }}>{fmt(row.paid)}</div>
                  </div>
                  <div>
                    <div className="list-card-label">Balance</div>
                    <div style={{ fontWeight:700, color:row.balance>0?'var(--red)':'var(--green)', fontSize:14 }}>{fmt(row.balance)}</div>
                  </div>
                </div>

                {/* Action buttons */}
                <button className="btn btn-secondary btn-sm" style={{ width:'100%', justifyContent:'center', marginTop:10 }}
                  onClick={() => { setArrearsModal(row); setArrearsVal(row.arrears_bf||''); setArrearsMsg('') }}>
                  Edit Arrears B/F
                </button>
              </div>
            ))}
          </div>

          {/* ── DESKTOP TABLE ── */}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Unit</th>
                  <th>Tenant</th>
                  <th>Opening ✏️</th>
                  <th>Closing ✏️</th>
                  <th>kWh</th>
                  <th>Elec</th>
                  <th>Rent</th>
                  <th>Maint.</th>
                  <th>Gross</th>
                  <th>Arrears B/F</th>
                  <th>Total Due</th>
                  <th>Paid</th>
                  <th>Balance</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => (
                  <tr key={row.id}>
                    <td style={{ fontWeight:600, color:'var(--text)' }}>{row.units?.unit_number}</td>
                    <td>
                      <div>{row.allottees?.full_name || <span style={{ color:'var(--text3)' }}>Vacant</span>}</div>
                      <div style={{ fontSize:11, color:'var(--text3)' }}>{row.units?.properties?.name}</div>
                    </td>
                    {/* Opening — inline editable */}
                    <td>
                      <div
                        onClick={() => { setOpenModal(row); setOpenVal(row.opening_reading||''); setOpenMsg('') }}
                        style={{
                          cursor:'pointer', padding:'5px 8px', borderRadius:6,
                          background:'var(--bg3)', border:'1px dashed var(--border2)',
                          fontSize:12, fontFamily:'monospace', display:'inline-block',
                          minWidth:60, transition:'var(--transition)',
                        }}
                        title="Click to edit opening reading"
                      >
                        {row.opening_reading ?? '—'}
                      </div>
                    </td>
                    {/* Closing — inline editable */}
                    <td>
                      <ClosingReadingInput
                        row={row}
                        saving={savingClose === row.id}
                        onSave={val => updateClosingReading(row.id, val)}
                      />
                    </td>
                    <td style={{ color:'var(--accent)' }}>{row.units_consumed ?? '—'}</td>
                    <td>{fmt(row.electricity_bill)}</td>
                    <td>{fmt(row.rent)}</td>
                    <td>{fmt(row.maintenance)}</td>
                    <td style={{ fontWeight:600 }}>{fmt(row.gross_bill)}</td>
                    <td style={{ color:row.arrears_bf>0?'var(--red)':'var(--text3)' }}>{fmt(row.arrears_bf)}</td>
                    <td style={{ fontWeight:700, color:'var(--accent)' }}>{fmt(row.total_due)}</td>
                    <td style={{ color:'var(--green)' }}>{fmt(row.paid)}</td>
                    <td style={{ fontWeight:700, color:row.balance>0?'var(--red)':'var(--green)' }}>{fmt(row.balance)}</td>
                    <td><StatusBadge status={row.status} /></td>
                    <td>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => { setArrearsModal(row); setArrearsVal(row.arrears_bf||''); setArrearsMsg('') }}>
                        Arrears
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── OPENING READING MODAL ── */}
      {openModal && (
        <Modal
          title={`Opening Reading — Unit ${openModal.units?.unit_number}`}
          onClose={() => setOpenModal(null)}
        >
          <p style={{ color:'var(--text2)', fontSize:13, marginBottom:16 }}>
            Set the meter reading at the <strong>start of {format(new Date(billingMonth),'MMMM yyyy')}</strong>.
            This is the reading from which consumption will be calculated.
          </p>
          <div style={{ background:'var(--bg3)', borderRadius:'var(--radius-sm)', padding:'12px 14px', marginBottom:16 }}>
            <div style={{ fontSize:11, color:'var(--text3)', marginBottom:2 }}>Current opening reading</div>
            <div style={{ fontFamily:'monospace', fontSize:18, fontWeight:700 }}>{openModal.opening_reading ?? 'Not set'}</div>
          </div>
          <div className="form-group">
            <label className="form-label">New Opening Reading (units)</label>
            <input
              className="form-input"
              type="number"
              value={openVal}
              onChange={e => setOpenVal(e.target.value)}
              placeholder="e.g. 1285"
              autoFocus
            />
          </div>
          {openMsg && (
            <div style={{ fontSize:13, color:openMsg.startsWith('✅')?'var(--green)':'var(--red)', marginBottom:8 }}>
              {openMsg}
            </div>
          )}
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setOpenModal(null)}>Close</button>
            <button className="btn btn-primary" onClick={handleSaveOpening} disabled={openSaving}>
              {openSaving ? 'Saving…' : 'Save Opening Reading'}
            </button>
          </div>
        </Modal>
      )}

      {/* ── ARREARS MODAL ── */}
      {arrearsModal && (
        <Modal
          title={`Arrears B/F — Unit ${arrearsModal.units?.unit_number}`}
          onClose={() => setArrearsModal(null)}
        >
          <p style={{ color:'var(--text2)', fontSize:13, marginBottom:16 }}>
            Set arrears brought forward into <strong>{format(new Date(billingMonth),'MMMM yyyy')}</strong>.
            Use this for the first month to enter dues owed before you started using this app.
          </p>
          <div style={{ background:'var(--bg3)', borderRadius:'var(--radius-sm)', padding:'12px 14px', marginBottom:16 }}>
            <div style={{ fontSize:11, color:'var(--text3)', marginBottom:2 }}>Current arrears B/F</div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:18, fontWeight:700, color:arrearsModal.arrears_bf>0?'var(--red)':'var(--text)' }}>
              {arrearsModal.arrears_bf ? '₹'+Number(arrearsModal.arrears_bf).toLocaleString('en-IN') : '₹0'}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Arrears Amount (₹)</label>
            <input
              className="form-input"
              type="number"
              value={arrearsVal}
              onChange={e => setArrearsVal(e.target.value)}
              placeholder="e.g. 5000"
              autoFocus
            />
          </div>
          {arrearsMsg && (
            <div style={{ fontSize:13, color:arrearsMsg.startsWith('✅')?'var(--green)':'var(--red)', marginBottom:8 }}>
              {arrearsMsg}
            </div>
          )}
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setArrearsModal(null)}>Close</button>
            <button className="btn btn-primary" onClick={handleSaveArrears} disabled={arrearsSaving}>
              {arrearsSaving ? 'Saving…' : 'Save Arrears'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function ClosingReadingInput({ row, saving, onSave }) {
  const [val, setVal]         = useState(row.closing_reading ?? '')
  const [editing, setEditing] = useState(false)

  function handleBlur() {
    setEditing(false)
    if (val !== '' && parseFloat(val) !== row.closing_reading) onSave(val)
  }

  if (saving) return <span style={{ color:'var(--text3)', fontSize:12 }}>saving…</span>

  return editing ? (
    <input
      className="form-input"
      type="number"
      value={val}
      onChange={e => setVal(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={e => e.key === 'Enter' && handleBlur()}
      autoFocus
      style={{
        width:90, padding:'5px 8px', fontSize:13,
        borderColor: parseFloat(val) < row.opening_reading ? 'var(--red)' : 'var(--accent)',
      }}
    />
  ) : (
    <div
      onClick={() => setEditing(true)}
      style={{
        cursor:'pointer', padding:'5px 8px', borderRadius:6,
        background:'var(--yellow-bg)',
        color: row.closing_reading != null ? 'var(--text)' : 'var(--yellow)',
        border:'1px dashed var(--yellow-border)',
        fontSize:12, fontFamily:'monospace',
        minWidth:72, display:'inline-block',
      }}
    >
      {row.closing_reading ?? 'enter'}
    </div>
  )
}
