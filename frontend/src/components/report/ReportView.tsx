import { useEffect, useMemo, useState } from 'react'
import type { Report, Scenario } from '../../api'
import EvaluativeSnapshot from './EvaluativeSnapshot'
import ForecastCurve from './ForecastCurve'
import ImplementationGap from './ImplementationGap'
import KeyFacts from './KeyFacts'
import KnowledgeGraph from './KnowledgeGraph'
import OriginSegment from './OriginSegment'
import PolicyAnatomy from './PolicyAnatomy'
import RiskRadarModal from './RiskRadarModal'
import StakeholderMap from './StakeholderMap'
import StakeholderQuadrant from './StakeholderQuadrant'
import WarRoomModal from './WarRoomModal'

type ClientLens = 'ruling' | 'opposition' | 'corporate'
type CardId = 'brief' | 'voters' | 'power' | 'radar' | 'warroom' | 'evidence'

function pctNum(probability?: string): number {
  const m = probability?.match(/(\d+(?:\.\d+)?)\s*%/)
  return m ? Number(m[1]) : 0
}

function scenarioSummary(s?: Scenario): string {
  if (!s) return ''
  return s.expecting?.[0] ?? s.outcome ?? ''
}

function shortText(text?: string, max = 100): string {
  if (!text) return '—'
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

function ReportView({ report }: { report: Report }) {
  const [lens, setLens] = useState<ClientLens>('ruling')
  const [expanded, setExpanded] = useState<CardId | null>(null)

  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const hasBudget = Boolean(report.budget && ((report.budget.allocatedCr ?? 0) > 0 || (report.budget.spentCr ?? 0) > 0))
  const stakeholders = report.stakeholderMap?.stakeholders ?? []
  const conflicts = report.conflict?.detectedConflicts ?? []
  const objections = report.redTeam?.objections ?? []
  const states = report.implementation?.statePerformance ?? []
  const sources = report.sources ?? []
  const verifiedSources = sources.filter((s) => typeof s !== 'string' && Boolean(s.url))
  const kgNodes = report.knowledgeGraph?.nodes?.length ?? 0
  const kgEdges = report.knowledgeGraph?.edges?.length ?? 0

  const timelineNodes = useMemo(() => {
    const unified = report.causalStory?.unifiedTimeline ?? []
    if (unified.length > 0) {
      return unified.slice(-4).map((ev) => ({
        date: ev.date,
        label: shortText(ev.tagline, 46),
        kind: ev.kind,
      }))
    }
    return (report.timeline ?? []).slice(-4).map((t) => ({
      date: t.year,
      label: shortText(t.title, 46),
      kind: 'policy',
    }))
  }, [report.causalStory?.unifiedTimeline, report.timeline])

  const counts = useMemo(() => {
    let support = 0
    let mixed = 0
    let opposed = 0
    for (const s of stakeholders) {
      const st = s.stance.toLowerCase()
      if (st === 'supportive') support++
      else if (st === 'opposed') opposed++
      else mixed++
    }
    return { total: stakeholders.length, support, mixed, opposed }
  }, [stakeholders])

  const optPct = pctNum(report.scenarios?.optimistic?.probability) || 25
  const basePct = pctNum(report.scenarios?.baseCase?.probability) || 50
  const advPct = pctNum(report.scenarios?.adverse?.probability) || 25

  const riskLabel = (report.redTeam?.robustness || 'medium').toUpperCase()
  const riskTone =
    riskLabel === 'FRAGILE' ? 'danger' : riskLabel === 'ROBUST' ? 'success' : 'warning'

  const lensCopy = useMemo(() => {
    const topObj = objections[0]
    const topConflict = conflicts[0]
    const rec = report.alternatives?.recommendedOption
    const target = report.policy.coreObjectives?.[0]
    const wr = report.warRoom

    if (lens === 'opposition') {
      return {
        primaryTitle: 'Opposition Attack Lines',
        primaryPoints:
          wr?.opposition_attack && wr.opposition_attack.length > 0
            ? wr.opposition_attack.slice(0, 2).map((p) => shortText(p, 92))
            : [
                topObj ? shortText(topObj.objection, 92) : shortText(report.redTeam?.weakestPoint, 92),
                topConflict ? `${topConflict.conflicting_scheme}: ${shortText(topConflict.mechanism, 80)}` : '',
              ].filter(Boolean),
        secondaryTitle: 'Ministry Defense to Expect',
        secondaryPoints:
          wr?.ruling_pitch && wr.ruling_pitch.length > 0
            ? wr.ruling_pitch.slice(0, 2).map((p) => shortText(p, 92))
            : [
                topObj?.counter ? shortText(topObj.counter, 92) : shortText(target, 92),
                rec ? `Reform pressure: ${shortText(rec, 80)}` : '',
              ].filter(Boolean),
      }
    }
    if (lens === 'corporate') {
      return {
        primaryTitle: 'Capital & Regulatory Exposure',
        primaryPoints:
          wr?.corporate_angle && wr.corporate_angle.length > 0
            ? wr.corporate_angle.slice(0, 2).map((p) => shortText(p, 92))
            : [
                hasBudget
                  ? `₹${(report.budget?.allocatedCr ?? 0).toLocaleString()} Cr outlay · ${report.budget?.lapsingRisk ?? 'medium'} lapsing risk`
                  : shortText(report.policy.enforcementMechanism, 92),
                topConflict ? `Regulatory friction: ${topConflict.conflicting_scheme}` : shortText(target, 92),
              ].filter(Boolean),
        secondaryTitle: 'Strategic Opportunity',
        secondaryPoints: [
          rec ? `Recommended pivot: ${shortText(rec, 90)}` : '',
          shortText(scenarioSummary(report.scenarios?.baseCase), 92),
        ].filter(Boolean),
      }
    }
    return {
      primaryTitle: 'Ruling Coalition Pitch',
      primaryPoints:
        wr?.ruling_pitch && wr.ruling_pitch.length > 0
          ? wr.ruling_pitch.slice(0, 2).map((p) => shortText(p, 92))
          : [
              shortText(target || report.policy.summary, 92),
              topObj?.counter ? `Rebuttal: ${shortText(topObj.counter, 85)}` : shortText(rec, 90),
            ].filter(Boolean),
      secondaryTitle: 'Attacks to Neutralize',
      secondaryPoints:
        wr?.opposition_attack && wr.opposition_attack.length > 0
          ? wr.opposition_attack.slice(0, 2).map((p) => shortText(p, 92))
          : [
              topObj ? shortText(topObj.objection, 92) : shortText(report.redTeam?.weakestPoint, 92),
              topConflict ? `${topConflict.conflicting_scheme}: ${shortText(topConflict.resolution, 80)}` : '',
            ].filter(Boolean),
    }
  }, [lens, objections, conflicts, report, hasBudget])

  return (
    <div className="war-dashboard">
      {/* Above-the-Fold Triage Bar + Client Lens Toggle */}
      <div className="war-triage-bar">
        <div className="war-vitals">
          <div className="war-vitals-top">
            <span className="badge">{report.policy.category}</span>
            <span className={`badge ${report.policy.status === 'Active' ? 'success' : 'warning'}`}>
              {report.policy.status}
            </span>
            {hasBudget && (
              <span className="war-vital-chip">
                ₹{(report.budget?.allocatedCr ?? 0).toLocaleString()} Cr Outlay
              </span>
            )}
            <span className="war-vital-chip">{report.policy.ministry}</span>
          </div>
          <div className="war-vitals-meta">
            <span>
              Enacted {report.policy.firstEnacted ?? '—'} · Amended {report.policy.lastAmended ?? '—'}
            </span>
            <span>·</span>
            <span>{verifiedSources.length} verified sources · Updated {report.policy.analysisDate}</span>
          </div>
        </div>

        <div className="war-lens-wrap">
          <span className="war-lens-label">Client Lens</span>
          <div className="war-lens-toggle" role="group" aria-label="Client Lens">
            <button
              type="button"
              className={`war-lens-btn ${lens === 'ruling' ? 'active' : ''}`}
              onClick={() => setLens('ruling')}
            >
              Ruling Coalition
            </button>
            <button
              type="button"
              className={`war-lens-btn ${lens === 'opposition' ? 'active' : ''}`}
              onClick={() => setLens('opposition')}
            >
              Opposition Strategist
            </button>
            <button
              type="button"
              className={`war-lens-btn ${lens === 'corporate' ? 'active' : ''}`}
              onClick={() => setLens('corporate')}
            >
              Corporate / Industry
            </button>
          </div>
        </div>
      </div>

      {/* 6-Cell Bento Grid: 2 Rows × 3 Cells */}
      <div className="war-bento-grid">
        {/* Cell 1: Policy Brief & Milestone Clock */}
        <article
          className="war-card"
          onClick={() => setExpanded('brief')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('brief')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">01 · Policy Brief &amp; Timeline</span>
              <h3>Vitals &amp; Milestone Clock</h3>
            </div>
            <span className="war-expand-hint">Expand ↗</span>
          </div>

          <div className="war-kpi-2x2">
            <div className="war-kpi">
              <span>{hasBudget ? 'Fiscal Outlay' : 'Instrument'}</span>
              <strong>
                {hasBudget
                  ? `₹${(report.budget?.allocatedCr ?? 0).toLocaleString()} Cr`
                  : shortText(report.policy.documentReference || report.policy.status, 38)}
              </strong>
            </div>
            <div className="war-kpi">
              <span>Primary Target</span>
              <strong>{shortText(report.policy.coreObjectives?.[0], 54)}</strong>
            </div>
          </div>

          {timelineNodes.length > 0 && (
            <div className="war-clock-list">
              {timelineNodes.map((n, i) => (
                <div className="war-clock-row" key={`${n.date}-${i}`}>
                  <span className={`war-clock-dot ${n.kind === 'policy' ? 'policy' : 'cause'}`} />
                  <span className="war-clock-date">{n.date}</span>
                  <span className="war-clock-text">{n.label}</span>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Cell 2: Constituencies, Delivery & Budget */}
        <article
          className="war-card"
          onClick={() => setExpanded('voters')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('voters')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">02 · Constituencies &amp; Delivery</span>
              <h3>States, Blocs &amp; Fiscal Pulse</h3>
            </div>
            <span className="war-expand-hint">Expand ↗</span>
          </div>

          {states.length > 0 ? (
            <div className="war-state-chips">
              {states.slice(0, 6).map((st) => (
                <span key={st.state} className={`war-state-chip ${st.status}`}>
                  <b>{st.state}</b>
                  {st.political_alignment ? ` (${st.political_alignment})` : ''} · {st.gap_pct}
                </span>
              ))}
            </div>
          ) : (
            <div className="war-impact-mini">
              {report.impactBars.map((b) => (
                <div className="war-impact-row" key={b.label}>
                  <span>{b.label}</span>
                  <div className="war-bar-bg">
                    <div className="war-bar-fill" style={{ width: `${b.value}%` }} />
                  </div>
                  <b>{b.value}</b>
                </div>
              ))}
            </div>
          )}

          {report.implementation?.voterBlocs && report.implementation.voterBlocs.length > 0 && (
            <div className="war-state-chips">
              {report.implementation.voterBlocs.slice(0, 3).map((vb) => (
                <span
                  key={vb.bloc}
                  className={`war-state-chip ${vb.impact_type === 'benefit' ? 'top' : 'lagging'}`}
                >
                  <b>{vb.bloc}:</b> {shortText(vb.note, 44)}
                </span>
              ))}
            </div>
          )}

          {hasBudget && (
            <div className="war-fiscal-mini">
              <span>Util: <b>{report.budget?.utilizationPct ?? 0}%</b></span>
              <span>Unspent: <b>₹{(report.budget?.unspentCr ?? 0).toLocaleString()} Cr</b></span>
              <span>Risk: <b>{(report.budget?.lapsingRisk ?? 'low').toUpperCase()}</b></span>
            </div>
          )}
        </article>

        {/* Cell 3: Power & Stakeholder Matrix */}
        <article
          className="war-card"
          onClick={() => setExpanded('power')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('power')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">03 · Power &amp; Stakeholders</span>
              <h3>2×2 Influence vs. Alignment</h3>
            </div>
            <span className="war-expand-hint">Expand ↗</span>
          </div>

          <div className="war-stat-row">
            <span><b>{counts.total}</b> Actors</span>
            <span className="pos"><b>{counts.support}</b> Support</span>
            <span className="mix"><b>{counts.mixed}</b> Mixed</span>
            <span className="neg"><b>{counts.opposed}</b> Opposed</span>
          </div>

          {stakeholders.length > 0 ? (
            <StakeholderQuadrant stakeholders={stakeholders} compact />
          ) : (
            <p className="war-pending-copy">Awaiting Deliberative Scrutiny stage…</p>
          )}
        </article>

        {/* Cell 4: Friction & Landmine Radar */}
        <article
          className="war-card"
          onClick={() => setExpanded('radar')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('radar')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">04 · Friction &amp; Risk Radar</span>
              <h3>Collisions &amp; Landmines</h3>
            </div>
            <span className={`badge ${riskTone}`}>{riskLabel}</span>
          </div>

          {report.redTeam?.weakestPoint && (
            <div className="war-weakest-pill">
              <span>Weakest Point</span>
              <p>{shortText(report.redTeam.weakestPoint, 115)}</p>
            </div>
          )}

          {conflicts.length > 0 ? (
            <div className="radar-hub-diagram compact">
              <div className="radar-hub-center">{shortText(report.policy.name, 20)}</div>
              {conflicts.slice(0, 4).map((c, idx) => {
                const posClass = ['top', 'right', 'bottom', 'left'][idx]
                return (
                  <span
                    key={c.conflicting_scheme}
                    className={`radar-spoke ${posClass} sev-${c.severity}`}
                    title={`${c.conflicting_scheme} (${c.severity})`}
                  >
                    {shortText(c.conflicting_scheme, 18)}
                  </span>
                )
              })}
            </div>
          ) : (
            <div className="war-radar-grid">
              {objections.slice(0, 2).map((o) => (
                <div className={`war-radar-tile sev-${o.severity}`} key={o.objection}>
                  <span className="war-radar-tag">{o.angle || 'Red-Team'}</span>
                  <strong>{shortText(o.objection, 40)}</strong>
                </div>
              ))}
            </div>
          )}
          {conflicts.length === 0 && objections.length === 0 && (
            <p className="war-pending-copy">Awaiting Execution &amp; Scrutiny stages…</p>
          )}
        </article>

        {/* Cell 5: War-Room, Scenarios & Curve */}
        <article
          className="war-card"
          onClick={() => setExpanded('warroom')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('warroom')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">05 · War-Room &amp; Scenarios</span>
              <h3>Narrative, Path &amp; Odds</h3>
            </div>
            <span className="war-expand-hint">Expand ↗</span>
          </div>

          {report.alternatives?.recommendedOption && (
            <div className="war-rec-pill">
              <span>Recommended Path</span>
              <strong>{shortText(report.alternatives.recommendedOption, 78)}</strong>
            </div>
          )}

          {(report.projection?.points?.length ?? 0) >= 2 ? (
            <ForecastCurve projection={report.projection} compact />
          ) : (
            <div className="war-split-msg">
              <div className="war-msg-col primary">
                <span>{lensCopy.primaryTitle}</span>
                <ul>
                  {lensCopy.primaryPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
              <div className="war-msg-col secondary">
                <span>{lensCopy.secondaryTitle}</span>
                <ul>
                  {lensCopy.secondaryPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {report.scenarios && (
            <div className="war-prob-bar" title="Scenario probability split">
              <div className="prob-opt" style={{ width: `${optPct}%` }}>Opt {optPct}%</div>
              <div className="prob-base" style={{ width: `${basePct}%` }}>Base {basePct}%</div>
              <div className="prob-adv" style={{ width: `${advPct}%` }}>Adv {advPct}%</div>
            </div>
          )}
        </article>

        {/* Cell 6: Evidence, Gaps & Dependency Graph */}
        <article
          className="war-card"
          onClick={() => setExpanded('evidence')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setExpanded('evidence')}
        >
          <div className="war-card-head">
            <div>
              <span className="war-eyebrow">06 · Evidence &amp; Graph</span>
              <h3>Receipts, Gaps &amp; Links</h3>
            </div>
            <span className="war-expand-hint">Expand ↗</span>
          </div>

          <div className="war-stat-row">
            <span className="pos"><b>{verifiedSources.length}</b> Verified Sources</span>
            <span className="mix"><b>{report.evidenceGaps?.length ?? 0}</b> Gaps</span>
            <span><b>{kgNodes}</b> Nodes · <b>{kgEdges}</b> Links</span>
          </div>

          {kgNodes > 0 ? (
            <KnowledgeGraph data={report.knowledgeGraph} compact />
          ) : (
            <div className="war-source-pills">
              {verifiedSources.slice(0, 4).map((src, i) => {
                const s = typeof src === 'string' ? { title: src, url: null } : src
                return (
                  <span className="war-source-pill" key={i}>
                    ✓ {shortText(s.title, 34)}
                  </span>
                )
              })}
              {verifiedSources.length === 0 && (
                <p className="war-pending-copy">Awaiting Intake &amp; Research stage…</p>
              )}
            </div>
          )}
        </article>
      </div>

      {/* Expanded Detail Modal when a cell is clicked */}
      {expanded && (
        <div
          className="war-modal-backdrop"
          onClick={() => setExpanded(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="war-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="war-modal-head">
              <span className="war-eyebrow">
                {expanded === 'brief' && '01 · Policy Brief & Causal Timeline'}
                {expanded === 'voters' && '02 · Constituencies, Delivery & Fiscal Audit'}
                {expanded === 'power' && '03 · Power Matrix & Stakeholder Dossiers'}
                {expanded === 'radar' && '04 · Cross-Scheme Collisions & Red-Team Radar'}
                {expanded === 'warroom' && '05 · War-Room Scenarios, Curve & Alternatives'}
                {expanded === 'evidence' && '06 · Evidence Receipts & Dependency Graph'}
              </span>
              <button
                type="button"
                className="war-modal-close"
                onClick={() => setExpanded(null)}
                aria-label="Close expanded view"
              >
                ✕ Close
              </button>
            </div>

            <div className="war-modal-body content-grid">
              {expanded === 'brief' && (
                <>
                  <PolicyAnatomy policy={report.policy} />
                  <OriginSegment
                    causeFlow={report.causeFlow}
                    timeline={report.timeline}
                    story={report.causalStory}
                    structuralFactors={report.structuralFactors}
                  />
                </>
              )}

              {expanded === 'voters' && (
                <>
                  <ImplementationGap data={report.implementation} budget={report.budget} />
                  <EvaluativeSnapshot
                    bars={report.impactBars}
                    reasons={report.impactReasons}
                    trafficLight={report.trafficLight}
                    healthScore={report.policy.healthScore}
                    healthLabel={report.policy.healthLabel}
                    breakdown={report.healthBreakdown}
                  />
                </>
              )}

              {expanded === 'power' && (
                <>
                  <div className="panel wide">
                    <div className="panel-header">
                      <h2>Interactive 2×2 Power &amp; Alignment Matrix</h2>
                      <span className="badge">Click any actor to inspect</span>
                    </div>
                    <StakeholderQuadrant stakeholders={stakeholders} />
                  </div>
                  <StakeholderMap data={report.stakeholderMap} />
                </>
              )}

              {expanded === 'radar' && (
                <div className="panel wide" style={{ padding: 0, border: 'none', background: 'transparent' }}>
                  <RiskRadarModal
                    policyName={report.policy.name}
                    conflict={report.conflict}
                    redTeam={report.redTeam}
                  />
                </div>
              )}

              {expanded === 'warroom' && (
                <div className="panel wide" style={{ padding: 0, border: 'none', background: 'transparent' }}>
                  <WarRoomModal
                    projection={report.projection}
                    curve={report.curvePosition}
                    scenarios={report.scenarios}
                    alternatives={report.alternatives}
                    comparators={report.comparators}
                    warRoom={report.warRoom}
                  />
                </div>
              )}

              {expanded === 'evidence' && (
                <>
                  <KeyFacts
                    facts={report.keyFacts}
                    sources={report.sources}
                    conflicts={report.conflictingEvidence}
                    gaps={report.evidenceGaps}
                    defaultOpen
                  />
                  <KnowledgeGraph data={report.knowledgeGraph} />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ReportView
