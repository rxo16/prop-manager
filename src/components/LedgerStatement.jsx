import { format, parseISO } from 'date-fns'
import Modal from './Modal'

export function ledgerMoney(value) {
  return value == null ? '—' : Number(value).toLocaleString('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
  })
}

export function LedgerStatus({ status }) {
  const styles = { Paid: 'badge-green', Partial: 'badge-yellow', Unpaid: 'badge-red' }
  return <span className={`badge ${styles[status] || 'badge-blue'}`}>{status === 'Partial' ? 'Part paid' : status || 'Unpaid'}</span>
}

function formatReading(value) {
  return value == null ? '—' : `${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 6 })} kWh`
}

function MeterReadings({ closing, opening }) {
  if (closing == null && opening == null) return null

  return (
    <dd className="bill-meter">
      <details>
        <summary>
          <span className="bill-meter-show">Show meter readings</span>
          <span className="bill-meter-hide">Hide meter readings</span>
        </summary>
        <dl>
          <div><dt>Closing reading</dt><dd>{formatReading(closing)}</dd></div>
          <div><dt>Opening reading</dt><dd>{formatReading(opening)}</dd></div>
        </dl>
      </details>
    </dd>
  )
}

function hasCharge(value) {
  return value != null && Number.isFinite(Number(value)) && Number(value) !== 0
}

export function BillBreakdown({ row }) {
  const lines = [
    ['Rent', row.rent],
    ['Electricity', row.electricity_bill],
    ...(hasCharge(row.maintenance) ? [['Maintenance', row.maintenance]] : []),
    ...(hasCharge(row.sanitation_charge) ? [['Sanitation', row.sanitation_charge]] : []),
    ['This Month Total', row.gross_bill],
    ['Arrears', row.arrears_bf],
    ['Total Due', row.total_due],
    ['Paid', row.paid],
  ]

  return (
    <dl className="ledger-lines">
      {lines.map(([label, value]) => {
        const electricity = label === 'Electricity'
        return (
          <div key={label} className={label === 'Total Due' ? 'ledger-line-total' : undefined}>
            <dt>
              {label}
              {electricity && row.units_consumed != null && (
                <span className="bill-meter-usage">{formatReading(row.units_consumed)} used</span>
              )}
            </dt>
            <dd className="ledger-line-amount">{ledgerMoney(value)}</dd>
            {electricity && <MeterReadings closing={row.closing_reading} opening={row.opening_reading} />}
          </div>
        )
      })}
    </dl>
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
