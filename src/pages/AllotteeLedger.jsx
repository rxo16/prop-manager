import { useEffect, useId, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Alert, LoadingIndicator } from '../components/Feedback'
import { ledgerMoney, LedgerStatement } from '../components/LedgerStatement'
import LedgerSummary from '../components/LedgerSummary'
import { WorkspaceIcon } from '../components/Workspace'
import { supabase } from '../lib/supabase'

const pageSize = 30

export default function AllotteeLedger() {
  const [directory, setDirectory] = useState({ items: [], loading: true, error: false })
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
            .select('id,full_name,units(unit_number,properties(name))')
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
      <CustomerPicker customers={directory.items} onSelect={id => setAllotteeId(id == null ? '' : String(id))} />
      {selected && <AllotteeHistory key={allotteeId} allottee={selected} />}
    </>
  )
}

function customerLabel(customer) {
  const unit = customer.units?.unit_number
  return unit == null ? customer.full_name : `${customer.full_name} · Unit ${unit}`
}

function CustomerPicker({ customers, onSelect }) {
  const id = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const matches = customers.filter(customer => {
    const label = customerLabel(customer).toLowerCase()
    return text.trim().toLowerCase().split(/[\s·]+/).every(term => label.includes(term))
  })
  const optionId = index => `${id}-option-${index}`

  function select(customer) {
    setText(customerLabel(customer))
    setOpen(false)
    setActive(-1)
    onSelect(customer.id)
  }

  function handleKey(event) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      setActive(-1)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (matches.length) {
        const next = event.key === 'ArrowDown'
          ? Math.min(active + 1, matches.length - 1)
          : active < 0 ? matches.length - 1 : Math.max(active - 1, 0)
        setActive(next)
      }
    } else if (event.key === 'Enter' && open && matches[active]) {
      event.preventDefault()
      select(matches[active])
    }
  }

  useEffect(() => {
    if (open && active >= 0) {
      document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' })
    }
  }, [active, id, open])

  return (
    <div className="workspace-toolbar customer-picker-toolbar">
      <div className="customer-picker">
        <label htmlFor={id}>Customer</label>
        <input id={id} className="form-input" role="combobox" aria-autocomplete="list"
          aria-expanded={open} aria-controls={`${id}-results`}
          aria-activedescendant={open && matches[active] ? optionId(active) : undefined}
          autoComplete="off" placeholder="Search name or unit number" value={text}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
          onBlur={() => { setOpen(false); setActive(-1) }}
          onChange={event => {
            setText(event.target.value)
            onSelect(null)
            setOpen(true)
            setActive(-1)
          }}
          onKeyDown={handleKey} />
        <div className="customer-picker-menu" hidden={!open}>
          <ul id={`${id}-results`} role="listbox" aria-label="Matching customers">
            {open && matches.map((customer, index) => (
              <li key={customer.id} id={optionId(index)} role="option" aria-selected={index === active}
                onMouseDown={event => event.preventDefault()} onClick={() => select(customer)}>
                {customerLabel(customer)}
              </li>
            ))}
          </ul>
          {open && !matches.length && <p role="status">No matching customers.</p>}
        </div>
      </div>
    </div>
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
    .sort((left, right) => {
      const leftMonth = left.row.billing_month?.slice(0, 7) ?? ''
      const rightMonth = right.row.billing_month?.slice(0, 7) ?? ''
      if (leftMonth !== rightMonth) return rightMonth.localeCompare(leftMonth)
      if (left.type !== right.type) return left.type === 'payment' ? -1 : 1
      return (right.date || '').localeCompare(left.date || '')
    })
  const latestMonth = history.invoices?.find(row => row.billing_month)?.billing_month
  const latestBills = latestMonth ? history.invoices.filter(row => row.billing_month === latestMonth) : []
  const monthLabel = latestMonth ? format(parseISO(latestMonth), 'MMMM yyyy') : null
  const latestBill = latestBills.length === 1 ? latestBills[0] : null
  const unavailableDetail = latestBills.length > 1
    ? 'Multiple bills in this month. Open each bill to see its amounts.'
    : 'No bill available.'
  const cards = [
    { label: 'Total due', icon: 'ledger', tone: 'blue', value: latestBill?.total_due, detail: 'Includes any carried arrears.' },
    { label: 'Paid against bill', icon: 'payment', tone: 'green', value: latestBill?.paid },
    { label: 'Recorded outstanding', icon: 'arrears', tone: 'amber', value: latestBill?.balance },
  ]
  const amounts = latestBill ? [latestBill.total_due, latestBill.paid, latestBill.balance] : []
  const hasMismatch = amounts.length === 3 && amounts.every(value => value != null && Number.isFinite(Number(value))) &&
    Math.round(Number(amounts[0]) * 100) - Math.round(Number(amounts[1]) * 100) !== Math.round(Number(amounts[2]) * 100)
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
          <h3 className="allottee-bill-summary-heading">{monthLabel ? `${monthLabel} bill summary` : 'Latest bill summary'}</h3>
          {latestBill ? <LedgerSummary cards={cards} /> : <p className="ledger-muted">{unavailableDetail}</p>}
          {hasMismatch && <Alert variant="info">The recorded balance differs from Total due minus Paid against bill. Check the bill and payment history before collecting.</Alert>}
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
