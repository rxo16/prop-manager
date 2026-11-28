import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Alert, LoadingIndicator } from '../components/Feedback'
import { ledgerMoney, LedgerStatement } from '../components/LedgerStatement'
import { WorkspaceIcon } from '../components/Workspace'
import { supabase } from '../lib/supabase'

const pageSize = 30

export default function AllotteeLedger() {
  const [directory, setDirectory] = useState({ items: [], loading: true, error: false })
  const [search, setSearch] = useState('')
  const [allotteeId, setAllotteeId] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function loadDirectory() {
      const items = []
      try {
        let offset = 0
        while (!controller.signal.aborted) {
          const { data, error } = await supabase.from('allottees')
            .select('id,full_name,move_in_date,units(unit_number,properties(name))')
            .order('full_name').order('id')
            .range(offset, offset + 199)
            .abortSignal(controller.signal)
          if (error) throw error
          items.push(...data)
          if (data.length < 200) {
            if (!controller.signal.aborted) setDirectory({ items, loading: false, error: false })
            return
          }
          offset += data.length
        }
      } catch {
        if (!controller.signal.aborted) setDirectory({ items: [], loading: false, error: true })
      }
    }
    loadDirectory()
    return () => controller.abort()
  }, [attempt])

  const selected = directory.items.find(item => String(item.id) === allotteeId)
  const filter = search.trim().toLowerCase()
  const matches = directory.items.filter(item => item === selected || item.full_name?.toLowerCase().includes(filter))

  if (directory.loading) return <LoadingIndicator />
  if (directory.error) {
    return (
      <Alert variant="error">
        Couldn’t load allottees.{' '}
        <button className="btn btn-secondary btn-sm" onClick={() => {
          setDirectory({ items: [], loading: true, error: false })
          setAttempt(value => value + 1)
        }}>Retry</button>
      </Alert>
    )
  }

  return (
    <>
      <div className="workspace-toolbar ledger-filter">
        <label>
          Find an allottee
          <input className="form-input" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name" />
        </label>
        <label>
          Allottee
          <select className="form-input form-select" aria-label="Allottee" value={allotteeId} onChange={event => setAllotteeId(event.target.value)}>
            <option value="">{matches.length ? 'Select an allottee' : 'No matching allottees'}</option>
            {matches.map(item => (
              <option key={item.id} value={item.id}>
                {[
                  item.full_name, item.units?.properties?.name,
                  item.units?.unit_number != null && `Unit ${item.units.unit_number}`,
                  item.move_in_date,
                ].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
        </label>
      </div>
      {selected && <AllotteeHistory key={allotteeId} allottee={selected} />}
    </>
  )
}

async function loadTransactions(allotteeId, invoices, signal) {
  const rows = []
  const batchSize = 200
  while (!signal.aborted) {
    const query = invoices
      ? supabase.from('monthly_ledger').select('*,units(unit_number,properties(name))').order('billing_month', { ascending: false })
      : supabase.from('payments').select('id,payment_date,billing_month,amount,mode,reference,units(unit_number)').order('payment_date', { ascending: false })
    const { data, error } = await query.eq('allottee_id', allotteeId).order('id', { ascending: false })
      .range(rows.length, rows.length + batchSize - 1).abortSignal(signal)
    if (error) throw error
    rows.push(...data)
    if (data.length < batchSize) return rows
  }
  return []
}

function totalAmount(transactions) {
  let paise = 0
  for (const { amount } of transactions) {
    if (amount == null || amount === '' || !Number.isFinite(Number(amount))) return null
    paise += Math.round(Number(amount) * 100)
  }
  return paise / 100
}

function AllotteeHistory({ allottee }) {
  const [history, setHistory] = useState({ loading: true, invoices: [], payments: [] })
  const [attempt, setAttempt] = useState(0)
  const [statement, setStatement] = useState(null)
  const [type, setType] = useState('all')
  const [limit, setLimit] = useState(pageSize)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const [invoices, payments] = await Promise.allSettled([
        loadTransactions(allottee.id, true, controller.signal),
        loadTransactions(allottee.id, false, controller.signal),
      ])
      if (controller.signal.aborted) return
      setHistory({
        loading: false,
        invoices: invoices.status === 'fulfilled' ? invoices.value : null,
        payments: payments.status === 'fulfilled' ? payments.value : null,
      })
    }
    load()
    return () => controller.abort()
  }, [allottee.id, attempt])

  const invoices = (history.invoices || []).map(row => ({
    row, type: 'invoice', date: row.billing_month, amount: row.gross_bill,
  }))
  const payments = (history.payments || []).map(row => ({
    row, type: 'payment', date: row.payment_date, amount: row.amount,
  }))
  const transactions = [...invoices, ...payments]
    .filter(entry => type === 'all' || type === entry.type)
    .sort((left, right) => (right.date || '').localeCompare(left.date || ''))
  const cards = [
    { label: 'Invoice total', icon: 'ledger', value: history.invoices && totalAmount(invoices), detail: 'Gross charges across all recorded months.' },
    { label: 'Payments received', icon: 'payment', value: history.payments && totalAmount(payments), detail: 'Receipts across all recorded dates.' },
    { label: 'Overdue balance', icon: 'arrears', value: null, detail: 'Requires invoice due dates and verified payment allocations.' },
  ]
  const hasError = !history.invoices || !history.payments

  return (
    <section className="allottee-dashboard" aria-label="Allottee financial dashboard">
      <header className="allottee-dashboard-heading">
        <span className="property-icon"><WorkspaceIcon name="people" /></span>
        <div>
          <h2>{allottee.full_name}</h2>
          <p>{[allottee.units?.properties?.name, allottee.units?.unit_number != null && `Unit ${allottee.units.unit_number}`].filter(Boolean).join(' · ')}</p>
        </div>
      </header>

      {history.loading ? <LoadingIndicator /> : (
        <>
          <dl className="allottee-summary">
            {cards.map(card => (
              <div className="card allottee-summary-card" key={card.label}>
                <dt><WorkspaceIcon name={card.icon} size={18} />{card.label}</dt>
                <dd>{card.value == null ? <span className="allottee-unavailable">Unavailable</span> : ledgerMoney(card.value)}</dd>
                <dd className="allottee-summary-detail">{card.detail}</dd>
              </div>
            ))}
          </dl>
          {hasError && (
            <Alert variant="error">
              Couldn’t load all of this allottee’s transactions.{' '}
              <button className="btn btn-secondary btn-sm" onClick={() => {
                setHistory(previous => ({ ...previous, loading: true }))
                setAttempt(value => value + 1)
              }}>Retry</button>
            </Alert>
          )}
          <div className="allottee-transactions-heading">
            <h3>Transactions</h3>
            <label>
              Transaction type
              <select className="form-input form-select" aria-label="Transaction type" value={type} onChange={event => {
                setType(event.target.value)
                setLimit(pageSize)
              }}>
                <option value="all">All transactions</option>
                <option value="invoice">Invoices</option>
                <option value="payment">Payments</option>
              </select>
            </label>
          </div>
          <div className="card allottee-transactions">
            {transactions.length ? (
              <ul className="allottee-entries">
                {transactions.slice(0, limit).map(entry => (
                  <Transaction key={`${entry.type}-${entry.row.id}`} entry={entry} onStatement={setStatement} />
                ))}
              </ul>
            ) : <p className="ledger-muted">{hasError ? 'No transactions available in this view.' : 'No matching transactions recorded.'}</p>}
            {transactions.length > limit && <button className="btn btn-secondary btn-sm" onClick={() => setLimit(value => value + pageSize)}>Load more</button>}
          </div>
        </>
      )}
      {statement && <LedgerStatement row={{ ...statement, allottees: allottee }} onClose={() => setStatement(null)} historical />}
    </section>
  )
}

function Transaction({ entry, onStatement }) {
  const { row, date, amount } = entry
  const invoice = entry.type === 'invoice'
  const label = invoice ? 'Invoice' : 'Payment'
  const displayDate = (value, pattern) => value ? format(parseISO(value), pattern) : '—'

  return (
    <li>
      <span className={`allottee-transaction-icon ${invoice ? '' : 'payment'}`}>
        <WorkspaceIcon name={invoice ? 'ledger' : 'payment'} size={18} />
      </span>
      <div className="allottee-transaction-description">
        <strong>{label}</strong>
        <p>{displayDate(date, invoice ? 'MMMM yyyy' : 'dd MMM yyyy')}</p>
        <p className="ledger-muted">
          {[
            row.units?.unit_number != null && `Unit ${row.units.unit_number}`,
            !invoice && row.mode,
            !invoice && row.billing_month && `Billing month ${displayDate(row.billing_month, 'MMM yyyy')}`,
            !invoice && row.reference,
          ].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="allottee-entry-value">
        <strong>{ledgerMoney(amount)}</strong>
        {invoice && <button className="btn btn-secondary btn-sm" onClick={() => onStatement(row)}>View bill</button>}
      </div>
    </li>
  )
}
