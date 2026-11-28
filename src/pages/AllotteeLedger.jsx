import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Alert, LoadingIndicator } from '../components/Feedback'
import { ledgerMoney, LedgerStatement, LedgerStatus } from '../components/LedgerStatement'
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

function AllotteeHistory({ allottee }) {
  const [outstandingOnly, setOutstandingOnly] = useState(false)
  const [statement, setStatement] = useState(null)

  return (
    <>
      <div className="ledger-account-heading">
        <h2>{allottee.full_name}</h2>
        <label><input type="checkbox" checked={outstandingOnly} onChange={event => setOutstandingOnly(event.target.checked)} /> Outstanding invoices only</label>
      </div>
      <div className="allottee-history">
        <HistorySection key={String(outstandingOnly)} allotteeId={allottee.id} invoices outstandingOnly={outstandingOnly} onStatement={setStatement} />
        <HistorySection allotteeId={allottee.id} />
      </div>
      {statement && <LedgerStatement row={{ ...statement, allottees: allottee }} onClose={() => setStatement(null)} />}
    </>
  )
}

function HistorySection({ allotteeId, invoices, outstandingOnly, onStatement }) {
  const [limit, setLimit] = useState(pageSize)
  const [items, setItems] = useState([])
  const [loadedLimit, setLoadedLimit] = useState(0)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const offset = items.length
        const query = invoices
          ? supabase.from('monthly_ledger').select('*,units(unit_number,properties(name))').order('billing_month', { ascending: false })
          : supabase.from('payments').select('id,payment_date,billing_month,amount,mode,reference,units(unit_number)').order('payment_date', { ascending: false })
        if (outstandingOnly) query.gt('balance', 0)
        const { data, error } = await query.eq('allottee_id', allotteeId).order('id', { ascending: false })
          .range(offset, offset + pageSize)
          .abortSignal(controller.signal)
        if (error) throw error
        if (controller.signal.aborted) return
        setItems(previous => [...previous, ...data.slice(0, pageSize)])
        setHasMore(data.length > pageSize)
        setLoadedLimit(limit)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    if (loadedLimit !== limit) load()
    return () => controller.abort()
  }, [allotteeId, invoices, outstandingOnly, limit, loadedLimit, attempt, items.length])

  return (
    <section className="card allottee-history-panel">
      <h3>{invoices ? 'Invoices' : 'Payments received'}</h3>
      {invoices && <p className="ledger-muted">Recorded balances can include arrears carried forward from earlier invoices.</p>}
      {items.length > 0 && (
        <ul className="allottee-entries">
          {items.map(item => (
            <li key={item.id}>
              <div>
                <strong>{invoices ? displayDate(item.billing_month, 'MMM yyyy') : displayDate(item.payment_date, 'dd MMM yyyy')}</strong>
                <p className="ledger-muted">
                  {[item.units?.unit_number != null && `Unit ${item.units.unit_number}`,
                    !invoices && item.mode,
                    !invoices && item.billing_month && `Billing month ${displayDate(item.billing_month, 'MMM yyyy')}`,
                    !invoices && item.reference,
                  ].filter(Boolean).join(' · ')}
                </p>
                {invoices && <LedgerStatus status={item.status} />}
              </div>
              <div className="allottee-entry-value">
                <strong>{ledgerMoney(invoices ? item.balance : item.amount)}</strong>
                {invoices && <button className="btn btn-secondary btn-sm" onClick={() => onStatement(item)}>View bill</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <Alert variant="error">
          Couldn’t load {invoices ? 'invoices' : 'payments'}.{' '}
          <button className="btn btn-secondary btn-sm" onClick={() => {
            setError(false)
            setAttempt(value => value + 1)
          }}>Retry</button>
        </Alert>
      ) : loadedLimit !== limit ? <LoadingIndicator />
        : items.length === 0 ? <p className="ledger-muted">No {invoices ? (outstandingOnly ? 'outstanding invoices' : 'invoices') : 'payments'} recorded.</p>
        : hasMore && <button className="btn btn-secondary btn-sm" onClick={() => setLimit(value => value + pageSize)}>Load more</button>}
    </section>
  )
}

function displayDate(value, pattern) {
  return value ? format(parseISO(value), pattern) : '—'
}
