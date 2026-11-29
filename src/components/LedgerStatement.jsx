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

export function BillBreakdown({ row }) {
  const lines = [
    ['Rent', row.rent],
    ['Electricity', row.electricity_bill],
    ['Maintenance', row.maintenance],
    ['Sanitation', null],
    ['Current month total', row.gross_bill],
    ['Last Month Balance', row.arrears_bf],
    ['Total due', row.total_due],
    ['Paid', row.paid],
  ]

  return (
    <>
      <dl className="ledger-lines">
        {lines.map(([label, value]) => (
          <div key={label} className={label === 'Total due' ? 'ledger-line-total' : undefined}>
            <dt>{label}</dt><dd>{label === 'Sanitation' ? 'Unavailable' : ledgerMoney(value)}</dd>
          </div>
        ))}
      </dl>
      {row.arrears_bf != null && Number(row.arrears_bf) !== 0 && (
        <p className="ledger-muted ledger-carry-note">Last Month Balance may include arrears carried forward from earlier months.</p>
      )}
    </>
  )
}

export function LedgerStatement({ row, onClose, historical = false }) {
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
        <BillBreakdown row={row} />
      </section>
    </Modal>
  )
}
