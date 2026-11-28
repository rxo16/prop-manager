import { format, parseISO } from 'date-fns'
import Modal from './Modal'

export function ledgerMoney(value) {
  return value == null ? '—' : Number(value).toLocaleString('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
  })
}

export function LedgerStatus({ status }) {
  const styles = { Paid: 'badge-green', Partial: 'badge-yellow', Unpaid: 'badge-red' }
  return <span className={`badge ${styles[status] || 'badge-blue'}`}>{status || 'Unpaid'}</span>
}

export function LedgerStatement({ row, onClose, historical = false }) {
  const lines = [
    ['Rent', row.rent],
    ['Maintenance', row.maintenance],
    ['Electricity', row.electricity_bill],
    ['Gross bill', row.gross_bill],
    ['Opening arrears', row.arrears_bf],
    ['Total due', row.total_due],
    ['Paid', row.paid],
  ]

  return (
    <Modal title="Bill breakdown" onClose={onClose}>
      <section className="ledger-statement">
        <header>
          <p>{row.allottees?.full_name || 'Vacant'}</p>
          <small>{[
            row.units?.properties?.name,
            row.units?.unit_number != null && `Unit ${row.units.unit_number}`,
            row.billing_month && format(parseISO(row.billing_month), 'MMMM yyyy'),
          ].filter(Boolean).join(' · ')}</small>
        </header>
        <div className="ledger-statement-balance">
          <div><span>{historical ? 'Balance recorded for this month' : 'Recorded balance'}</span><strong>{ledgerMoney(row.balance)}</strong></div>
          <LedgerStatus status={row.status} />
        </div>
        {historical && <p className="ledger-muted">This balance can include earlier arrears. Later payments appear in payment history.</p>}
        <dl className="ledger-lines">
          {lines.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{ledgerMoney(value)}</dd></div>
          ))}
        </dl>
      </section>
    </Modal>
  )
}
