import { useMemo, useState } from 'react'
import type { RedTeam, SchemeConflictReport } from '../../api'

interface RiskRadarModalProps {
  policyName: string
  conflict?: SchemeConflictReport
  redTeam?: RedTeam
}

function severityPct(severity: string): number {
  switch (severity.toLowerCase()) {
    case 'high':
      return 85
    case 'medium':
      return 58
    default:
      return 30
  }
}



function shortLabel(text: string, max = 26): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

function threatDots(severity: string): number {
  switch (severity.toLowerCase()) {
    case 'high':
      return 3
    case 'medium':
      return 2
    default:
      return 1
  }
}

function shieldDots(strength?: string): number {
  switch ((strength || '').toLowerCase()) {
    case 'strong':
      return 3
    case 'moderate':
      return 2
    case 'weak':
      return 1
    default:
      return 2
  }
}

function RiskRadarModal({ policyName, conflict, redTeam }: RiskRadarModalProps) {
  const conflicts = conflict?.detectedConflicts ?? []
  const objections = redTeam?.objections ?? []

  const [selectedIdx, setSelectedIdx] = useState(0)
  const [angleFilter, setAngleFilter] = useState<string>('all')
  const [openRows, setOpenRows] = useState<Record<number, boolean>>({ 0: true, 1: true })

  const toggleRow = (idx: number) =>
    setOpenRows((prev) => ({ ...prev, [idx]: !prev[idx] }))

  const activeConflict = conflicts[selectedIdx] ?? conflicts[0] ?? null
  const coherenceScore = conflict?.coherenceScore ?? 100
  const robustness = (redTeam?.robustness || 'defensible').toUpperCase()
  const robTone =
    robustness === 'FRAGILE' ? 'danger' : robustness === 'ROBUST' ? 'success' : 'warning'

  const stats = useMemo(() => {
    const high = objections.filter((o) => o.severity.toLowerCase() === 'high').length
    const med = objections.filter((o) => o.severity.toLowerCase() === 'medium').length
    const weak = objections.filter((o) => (o.counterStrength || '').toLowerCase() === 'weak').length
    return { high, med, weak }
  }, [objections])

  const angles = useMemo(() => {
    const set = new Set<string>()
    for (const o of objections) {
      if (o.angle?.trim()) set.add(o.angle.trim())
    }
    return Array.from(set).slice(0, 4)
  }, [objections])

  const filteredObjections = useMemo(() => {
    if (angleFilter === 'all') return objections
    return objections.filter((o) => (o.angle || '').trim() === angleFilter)
  }, [objections, angleFilter])

  const ringOffset = 100 - Math.max(0, Math.min(100, coherenceScore))

  return (
    <div className="radar-modal-wrap">
      {/* Top KPI Strip */}
      <div className="radar-top-strip">
        <div className="radar-kpi-card">
          <div className="radar-ring-wrap">
            <svg viewBox="0 0 36 36" className="radar-ring-svg">
              <path
                className="radar-ring-bg"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="radar-ring-fill"
                strokeDasharray="100, 100"
                strokeDashoffset={ringOffset}
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="radar-ring-val">
              <strong>{coherenceScore}</strong>
              <span>/100</span>
            </div>
          </div>
          <div>
            <strong className="radar-kpi-title">Coherence Index</strong>
            <span className="radar-kpi-sub">
              {conflicts.length} Active Collision{conflicts.length === 1 ? '' : 's'} Detected
            </span>
          </div>
        </div>

        <div className={`radar-kpi-card tone-${robTone}`}>
          <span className={`badge ${robTone}`}>[ {robustness} ]</span>
          <strong className="radar-kpi-title">ROBUSTNESS VERDICT</strong>
          <span className="radar-kpi-sub">
            {stats.high} High · {stats.med} Med Objections · {stats.weak} Weak Counter
          </span>
        </div>

        <div className="radar-kpi-card weakest">
          <span className="radar-weakest-tag">⚠ [ WEAKEST POINT ]</span>
          <p className="radar-weakest-text">
            {redTeam?.weakestPoint || redTeam?.verdict || 'No critical single point of failure flagged.'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Split: Left = Scheme Collision Matrix, Right = Red-Team Attack vs. Defense */}
      <div className="radar-split-grid">
        {/* Left: Scheme Collision Matrix */}
        <section className="radar-panel">
          <div className="radar-panel-head">
            <h3>SCHEME COLLISION MATRIX ({conflicts.length})</h3>
          </div>

          {conflicts.length > 0 ? (
            <>
              {/* Hub-and-Spoke Visual Diagram */}
              <div className="radar-hub-diagram">
                <svg className="radar-hub-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <marker id="rr-arrow-high" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                      <path d="M0,0 L5,2.5 L0,5 Z" fill="#f87171" />
                    </marker>
                    <marker id="rr-arrow-medium" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                      <path d="M0,0 L5,2.5 L0,5 Z" fill="#fbbf24" />
                    </marker>
                    <marker id="rr-arrow-low" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                      <path d="M0,0 L5,2.5 L0,5 Z" fill="#34d399" />
                    </marker>
                  </defs>
                  {conflicts.slice(0, 4).map((c, idx) => {
                    const targets: [number, number][] = [
                      [50, 22], // top
                      [76, 50], // right
                      [50, 78], // bottom
                      [24, 50], // left
                    ]
                    const [tx, ty] = targets[idx]
                    const sev = (c.severity || 'medium').toLowerCase()
                    const markerId = sev === 'high' ? 'rr-arrow-high' : sev === 'low' ? 'rr-arrow-low' : 'rr-arrow-medium'
                    return (
                      <line
                        key={c.conflicting_scheme}
                        x1="50"
                        y1="50"
                        x2={tx}
                        y2={ty}
                        className={`radar-hub-line sev-${sev} ${idx === selectedIdx ? 'active' : ''}`}
                        markerEnd={`url(#${markerId})`}
                      />
                    )
                  })}
                </svg>
                <div className="radar-hub-center" title={policyName}>{shortLabel(policyName, 14)}</div>
                {conflicts.slice(0, 4).map((c, idx) => {
                  const posClass = ['top', 'right', 'bottom', 'left'][idx]
                  return (
                    <button
                      key={c.conflicting_scheme}
                      type="button"
                      className={`radar-spoke ${posClass} sev-${c.severity} ${idx === selectedIdx ? 'active' : ''}`}
                      onClick={() => setSelectedIdx(idx)}
                      title={c.conflicting_scheme}
                    >
                      {shortLabel(c.conflicting_scheme, 15)}
                    </button>
                  )
                })}
              </div>

              {/* Selectable Conflict Rows (2-row layout) */}
              <div className="radar-conflict-list">
                {conflicts.map((c, idx) => {
                  const pct = severityPct(c.severity)
                  const isSel = idx === selectedIdx
                  return (
                    <button
                      key={c.conflicting_scheme}
                      type="button"
                      className={`radar-conflict-row ${isSel ? 'selected' : ''}`}
                      onClick={() => setSelectedIdx(idx)}
                    >
                      <div className="radar-row-top">
                        <span className={`radar-radio ${isSel ? 'checked' : ''}`} />
                        <strong className="radar-row-name" title={c.conflicting_scheme}>
                          {shortLabel(c.conflicting_scheme, 42)}
                        </strong>
                        <span className={`badge ${c.severity === 'high' ? 'danger' : c.severity === 'medium' ? 'warning' : 'success'}`}>
                          {c.severity.toUpperCase()}
                        </span>
                      </div>
                      <div className="radar-row-bottom">
                        <span className="radar-row-type">{c.conflict_type}</span>
                        <div className="radar-sev-bar">
                          <div
                            className={`radar-sev-fill sev-${c.severity}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Selected Conflict Detail Split */}
              {activeConflict && (
                <div className="radar-detail-box">
                  <div className="radar-detail-head">
                    FRICTION vs. CONVERGENCE PATHWAY · {activeConflict.conflicting_scheme}
                  </div>
                  <div className="radar-detail-cols">
                    <div>
                      <span className="radar-col-label danger">OPERATIONAL FRICTION</span>
                      <p>{activeConflict.mechanism}</p>
                    </div>
                    <div>
                      <span className="radar-col-label success">CONVERGENCE PATHWAY</span>
                      <p>{activeConflict.resolution}</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="war-pending-copy">No cross-scheme collisions detected.</p>
          )}
        </section>

        {/* Right: Red-Team Attack vs. Defense */}
        <section className="radar-panel">
          <div className="radar-panel-head">
            <h3>RED-TEAM ATTACK vs. DEFENSE</h3>
          </div>

          {angles.length > 0 && (
            <div className="radar-filter-tabs">
              <button
                type="button"
                className={`radar-tab ${angleFilter === 'all' ? 'active' : ''}`}
                onClick={() => setAngleFilter('all')}
              >
                All ({objections.length})
              </button>
              {angles.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`radar-tab ${angleFilter === a ? 'active' : ''}`}
                  onClick={() => setAngleFilter(a)}
                >
                  {shortLabel(a, 18)}
                </button>
              ))}
            </div>
          )}

          <div className="radar-attack-list">
            {filteredObjections.map((o, idx) => {
              const tDots = threatDots(o.severity)
              const sDots = shieldDots(o.counterStrength)
              const isOpen = Boolean(openRows[idx])
              return (
                <div className={`radar-flow-card ${isOpen ? 'open' : ''}`} key={`${o.objection}-${idx}`}>
                  <button
                    type="button"
                    className="radar-flow-head"
                    onClick={() => toggleRow(idx)}
                    aria-expanded={isOpen}
                  >
                    <div className="radar-flow-title-wrap">
                      {o.angle && <span className="radar-angle-tag">{shortLabel(o.angle, 18)}</span>}
                      <strong>{shortLabel(o.objection, isOpen ? 70 : 48)}</strong>
                    </div>
                    <div className="radar-flow-meta">
                      <span className="radar-duel-pill">
                        <span className={`threat-txt sev-${o.severity}`}>
                          {o.severity.toUpperCase()} THREAT {'●'.repeat(tDots)}
                        </span>
                        <span className="vs-sep">vs</span>
                        <span className={`shield-txt str-${o.counterStrength || 'moderate'}`}>
                          {(o.counterStrength || 'MODERATE').toUpperCase()} SHIELD {'●'.repeat(sDots)}
                        </span>
                      </span>
                      <span className="radar-chevron">{isOpen ? '−' : '+'}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="radar-flow-3col">
                      <div className="radar-step-box atk">
                        <span className="radar-step-label atk">1 · ATTACK &amp; EVIDENCE</span>
                        <p>{o.evidence || o.objection}</p>
                      </div>
                      <span className="radar-flow-arrow" aria-hidden="true">→</span>
                      <div className="radar-step-box def">
                        <span className="radar-step-label def">2 · COUNTER-DEFENSE</span>
                        <p>{o.counter || 'No counter-defense recorded.'}</p>
                      </div>
                      <span className="radar-flow-arrow" aria-hidden="true">→</span>
                      <div className="radar-step-box res">
                        <span className="radar-step-label res">3 · RESIDUAL EXPOSURE</span>
                        <p>{o.residualRisk || 'Residual exposure unquantified.'}</p>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {filteredObjections.length === 0 && (
              <p className="war-pending-copy">No objections matching this filter.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export default RiskRadarModal
