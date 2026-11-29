import { ledgerMoney } from './LedgerStatement'
import { WorkspaceIcon } from './Workspace'

export default function LedgerSummary({ cards }) {
  return (
    <dl className="ledger-summary" aria-label="Ledger totals">
      {cards.map(({ label, icon, value, tone, detail }) => (
        <div key={label} className={`card ledger-summary-card ledger-summary-${tone}`}>
          <dt><span className="ledger-summary-icon"><WorkspaceIcon name={icon} size={19} /></span>{label}</dt>
          <dd className="ledger-summary-value">
            {value == null ? <span className="ledger-summary-unavailable">Unavailable</span> : ledgerMoney(value)}
          </dd>
          {detail && <dd className="ledger-summary-detail">{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}
