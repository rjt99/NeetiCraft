import { useState } from 'react'
import type {
  Alternatives,
  Comparator,
  CurvePosition,
  Projection,
  Scenario,
  WarRoomPack,
} from '../../api'
import ForecastCurve from './ForecastCurve'

interface WarRoomModalProps {
  projection?: Projection
  curve?: CurvePosition
  scenarios?: { optimistic?: Scenario; baseCase?: Scenario; adverse?: Scenario }
  alternatives?: Alternatives
  comparators?: Comparator[]
  warRoom?: WarRoomPack
}

const PHASES = ['Pre-inflection', 'Scaling', 'Maturity', 'Plateau', 'Decline']

function shortText(text?: string, max = 95): string {
  if (!text) return '—'
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

function pctLabel(probability?: string, fallback = '—'): string {
  if (!probability) return fallback
  const m = probability.match(/(\d+(?:\.\d+)?)\s*%/)
  return m ? `${m[1]}%` : probability
}

function WarRoomModal({
  projection,
  curve,
  scenarios,
  alternatives,
  comparators = [],
  warRoom,
}: WarRoomModalProps) {
  const [tab, setTab] = useState<'forecast' | 'alternatives' | 'qa'>('forecast')
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null)

  const qaList = warRoom?.parliament_qa ?? []
  const altOptions = alternatives?.options ?? []

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedIdx(id)
    setTimeout(() => setCopiedIdx((cur) => (cur === id ? null : cur)), 1500)
  }

  const scenarioCols: {
    key: 'optimistic' | 'baseCase' | 'adverse'
    title: string
    tone: string
  }[] = [
    { key: 'optimistic', title: 'OPTIMISTIC', tone: 'opt' },
    { key: 'baseCase', title: 'BASE CASE', tone: 'base' },
    { key: 'adverse', title: 'ADVERSE', tone: 'adv' },
  ]

  return (
    <div className="wr-modal-wrap">
      {/* Sub-navigation Tabs */}
      <div className="wr-tabs">
        <button
          type="button"
          className={`wr-tab ${tab === 'forecast' ? 'active' : ''}`}
          onClick={() => setTab('forecast')}
        >
          Forecast &amp; Scenarios
        </button>
        <button
          type="button"
          className={`wr-tab ${tab === 'alternatives' ? 'active' : ''}`}
          onClick={() => setTab('alternatives')}
        >
          Policy Alternatives &amp; Precedents ({altOptions.length})
        </button>
        {qaList.length > 0 && (
          <button
            type="button"
            className={`wr-tab ${tab === 'qa' ? 'active' : ''}`}
            onClick={() => setTab('qa')}
          >
            Parliamentary Q&amp;A ({qaList.length})
          </button>
        )}
      </div>

      {/* TAB 1: Forecast & Scenarios */}
      {tab === 'forecast' && (
        <div className="wr-tab-body">
          <div className="wr-top-grid">
            <div className="wr-curve-col">
              <ForecastCurve projection={projection} />
            </div>

            {curve && (
              <div className="panel wr-curve-pos-panel">
                <div className="panel-header">
                  <h2>Where It Stands Today</h2>
                </div>
                <div className="wr-phase-track">
                  {PHASES.map((ph) => {
                    const active = ph.toLowerCase() === (curve.phase || '').toLowerCase()
                    return (
                      <div className={`wr-phase-node ${active ? 'active' : ''}`} key={ph}>
                        <span className="wr-phase-dot" />
                        <span>{ph}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="wr-curve-pills">
                  <span className="wr-pill green">
                    {curve.maturityPct ?? 0}% Maturity · {curve.momentum || 'steady'}
                  </span>
                  {curve.nearestAnalog && (
                    <span className="wr-pill blue">
                      {curve.similarityPct ?? 0}% Match · {shortText(curve.nearestAnalog, 34)}
                    </span>
                  )}
                </div>
                {(curve.inflectionAhead || curve.inflectionTrigger) && (
                  <div className="wr-inflection-box">
                    <span className="wr-inflection-tag">⚠ NEXT INFLECTION</span>
                    {curve.inflectionAhead && <strong>{curve.inflectionAhead}</strong>}
                    {curve.inflectionTrigger && <p>Trigger: {curve.inflectionTrigger}</p>}
                  </div>
                )}
              </div>
            )}
          </div>

          {scenarios && (
            <div className="wr-section">
              <span className="wr-section-title">FORECAST SCENARIOS &amp; TRIGGERS</span>
              <div className="wr-scen-3col">
                {scenarioCols.map(({ key, title, tone }) => {
                  const s = scenarios[key]
                  if (!s) return null
                  const target = s.expecting?.[0] || s.outcome || '—'
                  const trigger = s.triggers?.[0] || s.conditions || '—'
                  const impact = s.impacts?.[0] || s.expecting?.[1] || '—'
                  const analog = s.case_study?.name
                    ? `${s.case_study.name}${s.case_study.outcome ? ` — ${s.case_study.outcome}` : ''}`
                    : '—'
                  return (
                    <div className={`wr-scen-card ${tone}`} key={key}>
                      <div className="wr-scen-head">
                        <strong>
                          {title} · {pctLabel(s.probability)}
                        </strong>
                      </div>
                      <div className="wr-scen-kv">
                        <span>Target</span>
                        <p>{shortText(target, 90)}</p>
                        <span>Trigger</span>
                        <p>{shortText(trigger, 90)}</p>
                        <span>Impact</span>
                        <p>{shortText(impact, 90)}</p>
                        <span>Analog</span>
                        <p>{shortText(analog, 90)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {qaList.length > 0 && (
            <div className="wr-section">
              <span className="wr-section-title">PARLIAMENTARY Q&amp;A DRAFTS · WAR-ROOM READY</span>
              <div className="wr-qa-2col">
                {qaList.slice(0, 2).map((q, i) => (
                  <div className="wr-qa-card" key={i}>
                    <div className="wr-qa-text">
                      <span className="wr-qa-tag">
                        {i === 0 ? 'STARRED Q' : 'UNSTARRED Q'}
                      </span>
                      <p>{q}</p>
                    </div>
                    <button
                      type="button"
                      className="wr-copy-btn"
                      onClick={() => copyText(`qa-${i}`, q)}
                    >
                      {copiedIdx === `qa-${i}` ? '✓ Copied' : 'Copy Brief'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Policy Alternatives & Global Precedents */}
      {tab === 'alternatives' && (
        <div className="wr-tab-body">
          {alternatives?.recommendation && (
            <div className="wr-rec-banner">
              <span className="wr-rec-tag">RECOMMENDED AMENDMENT</span>
              {alternatives.recommendedOption && <strong>{alternatives.recommendedOption}</strong>}
              <p>{alternatives.recommendation}</p>
            </div>
          )}

          <div className="wr-alt-3col">
            {altOptions.map((o) => {
              const isRec =
                Boolean(alternatives?.recommendedOption) &&
                o.name.toLowerCase() === alternatives?.recommendedOption?.toLowerCase()
              return (
                <div className={`wr-alt-card ${isRec ? 'recommended' : ''}`} key={o.name}>
                  {isRec && <span className="wr-rec-badge">★ RECOMMENDED</span>}
                  <h3>{o.name}</h3>
                  <div className="wr-alt-tags">
                    {o.netAssessment && <span className="badge">{o.netAssessment.toUpperCase()}</span>}
                    {o.feasibility && <span className="badge">{o.feasibility.toUpperCase()} FEASIBILITY</span>}
                    {o.estimatedCost && <span className="wr-cost-pill">{shortText(o.estimatedCost, 32)}</span>}
                  </div>
                  {o.approach && <p className="wr-alt-approach">{shortText(o.approach, 110)}</p>}
                  {o.pros && o.pros.length > 0 && (
                    <ul className="wr-alt-list pros">
                      {o.pros.slice(0, 3).map((p, i) => (
                        <li key={i}>+ {p}</li>
                      ))}
                    </ul>
                  )}
                  {o.cons && o.cons.length > 0 && (
                    <ul className="wr-alt-list cons">
                      {o.cons.slice(0, 2).map((c, i) => (
                        <li key={i}>− {c}</li>
                      ))}
                    </ul>
                  )}
                  {o.keyStat && (
                    <div className="wr-alt-foot">
                      <b>{o.keyStat.value}</b> · {o.keyStat.label}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {comparators.length > 0 && (
            <div className="wr-section">
              <span className="wr-section-title">GLOBAL COMPARATORS · STRUCTURAL PRECEDENTS</span>
              <div className="wr-comp-3col">
                {comparators.slice(0, 3).map((c) => (
                  <div className="wr-comp-card" key={c.country}>
                    <strong>{c.country}</strong>
                    {c.outcome && <p><b>Outcome:</b> {shortText(c.outcome, 90)}</p>}
                    {c.shortfalls && <p><b>Broke:</b> {shortText(c.shortfalls, 90)}</p>}
                    {c.lesson && <span className="wr-lesson-pill">LESSON: {shortText(c.lesson, 70)}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Parliamentary Q&A & Talking Points */}
      {tab === 'qa' && (
        <div className="wr-tab-body">
          <div className="wr-qa-2col">
            {qaList.map((q, i) => (
              <div className="wr-qa-card" key={i}>
                <div className="wr-qa-text">
                  <span className="wr-qa-tag">QUESTION {i + 1}</span>
                  <p>{q}</p>
                </div>
                <button
                  type="button"
                  className="wr-copy-btn"
                  onClick={() => copyText(`qa-tab-${i}`, q)}
                >
                  {copiedIdx === `qa-tab-${i}` ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            ))}
          </div>

          {warRoom && (
            <div className="wr-scen-3col">
              {warRoom.ruling_pitch && warRoom.ruling_pitch.length > 0 && (
                <div className="wr-scen-card opt">
                  <div className="wr-scen-head"><strong>RULING COALITION PITCH</strong></div>
                  <ul className="wr-alt-list pros">
                    {warRoom.ruling_pitch.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
              {warRoom.opposition_attack && warRoom.opposition_attack.length > 0 && (
                <div className="wr-scen-card adv">
                  <div className="wr-scen-head"><strong>OPPOSITION ATTACKS</strong></div>
                  <ul className="wr-alt-list cons">
                    {warRoom.opposition_attack.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
              {warRoom.corporate_angle && warRoom.corporate_angle.length > 0 && (
                <div className="wr-scen-card base">
                  <div className="wr-scen-head"><strong>CORPORATE / INDUSTRY ANGLE</strong></div>
                  <ul className="wr-alt-list">
                    {warRoom.corporate_angle.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default WarRoomModal
