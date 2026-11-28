import { PageHeader, WorkspaceIcon } from '../components/Workspace'
import { Alert, LoadingIndicator } from '../components/Feedback'
import Modal from '../components/Modal'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { ledgerMoney as fmt, LedgerStatement, LedgerStatus } from '../components/LedgerStatement'
import AllotteeLedger from './AllotteeLedger'

export default function Ledger() {
  const [view, setView] = useState('month')

  return (
    <div className="page-content ledger-page">
      <PageHeader title="Ledger" description="Review monthly bills or look up an allottee’s invoices and payments." />
      <div className="ledger-switch" role="group" aria-label="Ledger view">
        <button type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>Monthly ledger</button>
        <button type="button" aria-pressed={view === 'allottee'} onClick={() => setView('allottee')}>Allottee ledger</button>
      </div>
      {view === 'month' ? <MonthlyLedger /> : <AllotteeLedger />}
    </div>
  )
}

function MonthlyLedger() {
  const [rows, setRows]             = useState([])
  const [loading, setLoading]       = useState(true)
  const [loadError, setLoadError]   = useState(false)
  const [readingError, setReadingError] = useState(false)
  const [search, setSearch]         = useState('')
  const [statement, setStatement]  = useState(null)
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
    const { data, error } = await supabase
      .from('monthly_ledger')
      .select('*, units(unit_number, properties(name)), allottees(full_name)')
      .eq('billing_month', billingMonth)
      .order('units(unit_number)')
    setRows(data || [])
    setLoadError(Boolean(error))
    setLoading(false)
  }

  useEffect(() => { load() }, [month])

  const searchTerm = search.trim().toLowerCase()
  const filtered = rows.filter(row =>
    (filterStatus === 'all' || row.status === filterStatus) &&
    [row.allottees?.full_name, row.units?.unit_number, row.units?.properties?.name]
      .some(value => String(value ?? '').toLowerCase().includes(searchTerm))
  )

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
    setReadingError(false)
    const { error } = await supabase.from('monthly_ledger').update({ closing_reading: num }).eq('id', id)
    setReadingError(Boolean(error))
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

  const totals = rows.reduce((acc, r) => ({
    gross:   acc.gross   + (Number(r.gross_bill) || 0),
    due:     acc.due     + (Number(r.total_due) || 0),
    paid:    acc.paid    + (Number(r.paid) || 0),
    balance: acc.balance + (Number(r.balance) || 0),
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
    <>
      <div className="ledger-month-heading">
        <h2>{format(parseISO(billingMonth), 'MMMM yyyy')}</h2>
        <button className="btn btn-secondary" onClick={handleInit} disabled={initing || loading || loadError}>
          {initing ? 'Initializing…' : 'Initialize month'}
        </button>
      </div>

      {/* Controls */}
      <div className="workspace-toolbar ledger-filter">
        <label>
          Billing month
          <select className="form-input form-select" value={month} disabled={loading || initing || savingClose !== null} onChange={e => { setInitMsg(''); setReadingError(false); setMonth(e.target.value) }}>
            {monthOptions.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
          </select>
        </label>
        <label>
          Payment status
          <select className="form-input form-select" value={filterStatus} onChange={e => setFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partial">Partial</option>
            <option value="Paid">Paid</option>
          </select>
        </label>
        <label>
          Search ledger
          <input className="form-input" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, unit or property" />
        </label>
      </div>
      {initMsg && <Alert variant={initMsg.startsWith('✅') ? 'success' : 'error'}>{initMsg.slice(2).trim()}</Alert>}
      {readingError && <Alert variant="error">The closing reading could not be saved. Check the reading and try again.</Alert>}

      {!loading && !loadError && rows.length > 0 && (
        <dl className="ledger-month-totals">
          {[
            ['Gross billed', totals.gross], ['Total due', totals.due],
            ['Collected', totals.paid], ['Outstanding', totals.balance],
          ].map(([label, amount]) => (
            <div key={label}><dt>{label}</dt><dd>{fmt(amount)}</dd></div>
          ))}
        </dl>
      )}

      {loading ? <LoadingIndicator /> : loadError ? (
        <Alert variant="error">
          Couldn’t load the monthly ledger.{' '}
          <button className="btn btn-secondary btn-sm" onClick={load}>Retry</button>
        </Alert>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <span className="property-icon"><WorkspaceIcon name="ledger" /></span>
          <h2>{rows.length ? 'No matching bills' : 'No bills for this month'}</h2>
          <p>{rows.length ? 'Try changing your search or payment status.' : 'Use Initialize month to create ledger rows.'}</p>
        </div>
      ) : (
        <section aria-label="Monthly bills" className="ledger-bills">
          {filtered.map(row => (
            <article key={row.id} className="card ledger-bill">
              <div className="ledger-bill-header">
                <div>
                  <h3>{row.allottees?.full_name || 'Vacant'}</h3>
                  <p>{[row.units?.unit_number != null && `Unit ${row.units.unit_number}`, row.units?.properties?.name].filter(Boolean).join(' · ')}</p>
                </div>
                <LedgerStatus status={row.status} />
              </div>
              <dl className="ledger-bill-totals">
                <div><dt>Total due</dt><dd>{fmt(row.total_due)}</dd></div>
                <div><dt>Paid</dt><dd>{fmt(row.paid)}</dd></div>
                <div><dt>Balance</dt><dd>{fmt(row.balance)}</dd></div>
              </dl>
              <button type="button" className="btn btn-secondary ledger-view-bill" onClick={() => setStatement(row)}>
                View bill <WorkspaceIcon name="arrow" size={16} />
              </button>
              <details className="ledger-operations">
                <summary>Meter readings and arrears</summary>
                <div>
                  <button className="btn btn-secondary btn-sm"
                    onClick={() => { setOpenModal(row); setOpenVal(row.opening_reading ?? ''); setOpenMsg('') }}>
                    Opening reading: {row.opening_reading ?? '—'}
                  </button>
                  <ClosingReadingInput row={row} saving={savingClose === row.id} onSave={val => updateClosingReading(row.id, val)} />
                  <span>{row.units_consumed ?? '—'} kWh used</span>
                  <button className="btn btn-secondary btn-sm"
                    onClick={() => { setArrearsModal(row); setArrearsVal(row.arrears_bf ?? ''); setArrearsMsg('') }}>
                    Edit opening arrears
                  </button>
                </div>
              </details>
            </article>
          ))}
        </section>
      )}
      {statement && <LedgerStatement row={statement} onClose={() => setStatement(null)} />}

      {openModal && (
        <Modal
          title={`Opening Reading — Unit ${openModal.units?.unit_number}`}
          onClose={() => setOpenModal(null)}
        >
          <p style={{ color:'var(--text2)', fontSize:13, marginBottom:16 }}>
            Set the meter reading at the <strong>start of {format(parseISO(billingMonth),'MMMM yyyy')}</strong>.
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
            Set arrears brought forward into <strong>{format(parseISO(billingMonth),'MMMM yyyy')}</strong>.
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
    </>
  )
}

function ClosingReadingInput({ row, saving, onSave }) {
  const [val, setVal]         = useState(row.closing_reading ?? '')
  const [editing, setEditing] = useState(false)

  function handleBlur() {
    setEditing(false)
    if (val !== '' && (row.closing_reading == null || parseFloat(val) !== Number(row.closing_reading))) onSave(val)
  }

  if (saving) return <span style={{ color:'var(--text3)', fontSize:12 }}>saving…</span>

  return editing ? (
    <input
      className="form-input"
      type="number"
      value={val}
      onChange={e => setVal(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
      aria-label="Closing reading"
      autoFocus
      style={{
        width:90, padding:'5px 8px', fontSize:13,
        borderColor: parseFloat(val) < row.opening_reading ? 'var(--red)' : 'var(--accent)',
      }}
    />
  ) : (
    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
      Closing reading: {row.closing_reading ?? '—'}
    </button>
  )
}
