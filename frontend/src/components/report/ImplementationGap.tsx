import type { BudgetUtilizationReport, ImplementationGapReport } from '../../api'

interface ImplementationGapProps {
  data?: ImplementationGapReport
  budget?: BudgetUtilizationReport
}

function ImplementationGap({ data, budget }: ImplementationGapProps) {
  if (!data && !budget) return null

  const {
    overallDeliveryScore = 50,
    failureBreakdown = { design_pct: 25, funding_pct: 25, delivery_pct: 25, awareness_pct: 25 },
    statePerformance = [],
    rootCauseDiagnosis,
  } = data ?? {}

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'top':
        return 'positive'
      case 'middle':
        return 'warning'
      default:
        return 'danger'
    }
  }

  const allUnimplemented =
    statePerformance.length > 0 &&
    statePerformance.every((r) => /not implemented|^0%$/i.test((r.achieved || '').trim()))

  const stateTable = (
    <div className="state-table-wrapper">
      <table className="state-performance-table">
        <thead>
          <tr>
            <th>State / UT</th>
            <th>Target Mandate</th>
            <th>Ground Achieved</th>
            <th>Execution Gap</th>
            <th>Primary Constraint</th>
            <th>Performance Tier</th>
          </tr>
        </thead>
        <tbody>
          {statePerformance.map((row, idx) => (
            <tr key={idx}>
              <td className="state-name-cell">
                <span className={`status-indicator-dot ${getStatusColor(row.status)}`} />
                <strong>{row.state}</strong>
              </td>
              <td>{row.target}</td>
              <td>{row.achieved}</td>
              <td className="gap-cell">{row.gap_pct}</td>
              <td className="constraint-cell">{row.primary_failure}</td>
              <td>
                <span className={`badge ${getStatusColor(row.status)}`}>
                  {row.status.toUpperCase()}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const hasBudget = Boolean(budget && ((budget.allocatedCr ?? 0) > 0 || (budget.spentCr ?? 0) > 0))

  return (
    <div className="panel wide implementation-gap-panel">
      <div className="panel-header">
        <div>
          <h2>Implementation Gap &amp; Delivery Saturation</h2>
          <span className="panel-subtitle">
            Ground-level operational breakdown across State units and institutional delivery tiers
          </span>
        </div>
        <div className="delivery-score-pill">
          <span className="delivery-pill-label">National Saturation</span>
          <strong className="delivery-pill-val">{overallDeliveryScore}/100</strong>
        </div>
      </div>

      <div className="failure-breakdown-section">
        <h3 className="subheading">Root Cause Decomposition of Execution Gap</h3>
        <div className="failure-meter-row">
          <div className="failure-metric-card design">
            <span className="failure-card-title">Design Flaw</span>
            <strong className="failure-card-pct">{failureBreakdown.design_pct ?? 0}%</strong>
            <p>Eligibility complexity &amp; tech mandates</p>
          </div>
          <div className="failure-metric-card funding">
            <span className="failure-card-title">Fiscal Friction</span>
            <strong className="failure-card-pct">{failureBreakdown.funding_pct ?? 0}%</strong>
            <p>Center-State matching delays</p>
          </div>
          <div className="failure-metric-card delivery">
            <span className="failure-card-title">Delivery Deficit</span>
            <strong className="failure-card-pct">{failureBreakdown.delivery_pct ?? 0}%</strong>
            <p>Field manpower &amp; administrative voids</p>
          </div>
          <div className="failure-metric-card awareness">
            <span className="failure-card-title">Information Asymmetry</span>
            <strong className="failure-card-pct">{failureBreakdown.awareness_pct ?? 0}%</strong>
            <p>Excluded eligible beneficiaries</p>
          </div>
        </div>
      </div>

      {statePerformance.length > 0 &&
        (allUnimplemented ? (
          <details className="anatomy-details">
            <summary>
              State-by-state breakdown ({statePerformance.length} states — not yet operationalized)
            </summary>
            <div className="state-performance-section">{stateTable}</div>
          </details>
        ) : (
          <div className="state-performance-section">
            <h3 className="subheading">State-by-State Implementation Asymmetry</h3>
            {stateTable}
          </div>
        ))}

      {rootCauseDiagnosis && (
        <div className="diagnosis-box">
          <span className="diagnosis-label">Core Institutional Diagnosis:</span>
          <p>{rootCauseDiagnosis}</p>
        </div>
      )}

      {budget && (
        <div className="impl-finance-block">
          <div className="impl-finance-head">
            <h3 className="subheading">Public Finance &amp; Fiscal Absorption</h3>
            <span className="badge">{hasBudget ? budget.fiscalYear || 'Current' : 'Non-Budgeted'}</span>
          </div>
          {hasBudget ? (
            <>
              <div className="metric-grid">
                <div className="metric-card">
                  <span>Allocated</span>
                  <strong>₹{(budget.allocatedCr ?? 0).toLocaleString()} Cr</strong>
                </div>
                <div className="metric-card">
                  <span>Spent</span>
                  <strong>₹{(budget.spentCr ?? 0).toLocaleString()} Cr</strong>
                </div>
                <div className="metric-card">
                  <span>Utilization</span>
                  <strong>{budget.utilizationPct}%</strong>
                </div>
                <div className="metric-card">
                  <span>Unspent</span>
                  <strong>₹{(budget.unspentCr ?? 0).toLocaleString()} Cr</strong>
                </div>
                <div className="metric-card">
                  <span>Lapsing Risk</span>
                  <strong>{(budget.lapsingRisk || 'low').toUpperCase()}</strong>
                </div>
              </div>
              {budget.rootCause && (
                <div className="diagnosis-box">
                  <span className="diagnosis-label">Fiscal Bottleneck:</span>
                  <p>{budget.rootCause}</p>
                </div>
              )}
            </>
          ) : (
            <div className="diagnosis-box">
              <span className="diagnosis-label">Not a Budgeted Scheme:</span>
              <p>
                {budget.rootCause ||
                  budget.lapsingSummary ||
                  'No dedicated Union Budget allocation; administrative costs are embedded in ministry/agency budgets.'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ImplementationGap
