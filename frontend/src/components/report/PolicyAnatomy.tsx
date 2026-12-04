import { useState } from 'react'
import type { ReportPolicy } from '../../api'

const SUMMARY_LIMIT = 260
const LIST_LIMIT = 3

function PolicyAnatomy({ policy }: { policy: ReportPolicy }) {
  const [showFullSummary, setShowFullSummary] = useState(false)
  const [showAllObjectives, setShowAllObjectives] = useState(false)
  const [showAllProvisions, setShowAllProvisions] = useState(false)

  const summary = policy.summary || ''
  const isLongSummary = summary.length > SUMMARY_LIMIT
  const visibleSummary =
    isLongSummary && !showFullSummary ? `${summary.slice(0, SUMMARY_LIMIT).trimEnd()}…` : summary

  const objectives = policy.coreObjectives ?? []
  const provisions = policy.keyProvisions ?? []
  const visibleObjectives = showAllObjectives ? objectives : objectives.slice(0, LIST_LIMIT)
  const visibleProvisions = showAllProvisions ? provisions : provisions.slice(0, LIST_LIMIT)

  return (
    <section className="panel wide">
      <div className="panel-header">
        <h2>Policy Anatomy</h2>
        <span className="badge">{policy.category}</span>
      </div>

      <div className="metric-grid">
        <div className="metric-card">
          <span>Ministry</span>
          <strong>{policy.ministry}</strong>
        </div>
        <div className="metric-card">
          <span>Status</span>
          <strong>{policy.status}</strong>
        </div>
        <div className="metric-card">
          <span>Enacted</span>
          <strong>{policy.firstEnacted ?? '—'}</strong>
        </div>
        <div className="metric-card">
          <span>Last amended</span>
          <strong>{policy.lastAmended ?? '—'}</strong>
        </div>
        <div className="metric-card">
          <span>Health</span>
          <strong>{policy.healthScore > 0 ? `${policy.healthScore}/100` : 'Pending'}</strong>
        </div>
      </div>

      {summary && (
        <div className="policy-summary-wrap">
          <p className="policy-summary">{visibleSummary}</p>
          {isLongSummary && (
            <button
              type="button"
              className="anatomy-toggle-btn"
              onClick={() => setShowFullSummary((v) => !v)}
            >
              {showFullSummary ? 'Show less' : 'Read full summary'}
            </button>
          )}
        </div>
      )}

      <div className="anatomy-cols">
        {objectives.length > 0 && (
          <div className="anatomy-col">
            <span className="story-label">Hard targets & thresholds ({objectives.length})</span>
            <ul className="fact-list tight">
              {visibleObjectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            {objectives.length > LIST_LIMIT && (
              <button
                type="button"
                className="anatomy-toggle-btn"
                onClick={() => setShowAllObjectives((v) => !v)}
              >
                {showAllObjectives ? 'Show fewer' : `Show all (${objectives.length})`}
              </button>
            )}
          </div>
        )}
        {provisions.length > 0 && (
          <div className="anatomy-col">
            <span className="story-label">Legal & statutory instruments ({provisions.length})</span>
            <ul className="fact-list tight">
              {visibleProvisions.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            {provisions.length > LIST_LIMIT && (
              <button
                type="button"
                className="anatomy-toggle-btn"
                onClick={() => setShowAllProvisions((v) => !v)}
              >
                {showAllProvisions ? 'Show fewer' : `Show all (${provisions.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      {(policy.enforcementMechanism || policy.documentReference) && (
        <details className="anatomy-details">
          <summary>Statutory reference & enforcement mechanism</summary>
          <div className="anatomy-foot">
            {policy.documentReference && (
              <span>
                <b>Reference:</b> {policy.documentReference}
              </span>
            )}
            {policy.enforcementMechanism && (
              <span>
                <b>Enforcement:</b> {policy.enforcementMechanism}
              </span>
            )}
          </div>
        </details>
      )}
    </section>
  )
}

export default PolicyAnatomy
