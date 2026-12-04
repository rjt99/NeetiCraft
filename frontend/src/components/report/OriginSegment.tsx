import type { CausalStory, StructuralFactors } from '../../api'

interface Props {
  causeFlow: string[]
  timeline: { year: string; title: string }[]
  story?: CausalStory
  structuralFactors?: StructuralFactors
}

function UserStakeholderIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}

function dateSortKey(dateStr: string, fallbackIndex: number): number {
  const yearMatch = dateStr.match(/\b(19\d{2}|20\d{2})\b/)
  if (!yearMatch) return 99990000 + fallbackIndex
  const year = Number(yearMatch[1])
  const low = dateStr.toLowerCase()
  let month = 0
  for (const [name, num] of Object.entries(MONTHS)) {
    if (new RegExp(`\\b${name}\\b`).test(low)) {
      month = num
      break
    }
  }
  const dayMatch = dateStr.match(/\b([1-9]|[12]\d|3[01])\b/)
  const day = dayMatch && Number(dayMatch[1]) <= 31 ? Number(dayMatch[1]) : 0
  return year * 10000 + month * 100 + day
}

function splitDatePrefix(text: string, fallbackLabel: string): { date: string; tagline: string } {
  const m = text.match(/^((?:[A-Za-z]+\s+\d{1,2},?\s+)?(?:[A-Za-z]+\s+)?(?:19|20)\d{2}(?:\s*[-–]\s*(?:19|20)?\d{2,4})?)\s*[:\-–—]\s*(.+)$/)
  if (m) return { date: m[1].trim(), tagline: m[2].trim() }
  return { date: fallbackLabel, tagline: text }
}

function OriginSegment({ causeFlow, timeline, story, structuralFactors }: Props) {
  const unified = story?.unifiedTimeline ?? []
  const hasUnified = unified.length > 0
  const hasChain = causeFlow.length > 0
  const hasTimeline = timeline.length > 0
  if (!hasUnified && !hasChain && !hasTimeline && !story) return null

  const surfaceRationale = story?.surfaceRationale
  const deeperCauseChain = story?.deeperCauseChain
  const confidence = story?.confidence
  const priors = story?.priorAttempts ?? []

  const factorEntries = structuralFactors
    ? ([
        ['Demographic', structuralFactors.demographic],
        ['Geographic', structuralFactors.geographic],
        ['Market', structuralFactors.market],
        ['Political', structuralFactors.political],
      ].filter(([, v]) => Boolean(v && v.trim())) as [string, string][])
    : []

  // Merge & sort chronologically on one single shared timeline
  const rawEvents = hasUnified
    ? unified
    : [
        ...causeFlow.map((text, idx) => {
          const { date, tagline } = splitDatePrefix(text, `Step ${idx + 1}`)
          return {
            date,
            tagline,
            kind: idx === causeFlow.length - 1 ? ('trigger' as const) : ('cause' as const),
            status_tag: idx === 0 ? 'Root Cause' : idx === causeFlow.length - 1 ? 'Trigger' : 'Cause',
            dimension: null,
            stakeholder: null,
          }
        }),
        ...timeline.map((item) => ({
          date: item.year,
          tagline: item.title,
          kind: 'policy' as const,
          status_tag: 'Milestone',
          dimension: null,
          stakeholder: null,
        })),
      ]

  const displayEvents = [...rawEvents].sort(
    (a, b) => dateSortKey(a.date, 0) - dateSortKey(b.date, 0),
  )

  return (
    <section className="panel wide">
      <div className="panel-header">
        <h2>Origin &amp; Causal Chain</h2>
        {confidence && (
          <span className={`badge confidence ${confidence.toLowerCase()}`}>{confidence} confidence</span>
        )}
      </div>

      {(surfaceRationale || deeperCauseChain) && (
        <div className="ut-rationale-grid">
          {surfaceRationale && (
            <div className="story-block">
              <span className="story-label">Stated rationale</span>
              <p>{surfaceRationale}</p>
            </div>
          )}
          {deeperCauseChain && (
            <div className="story-block">
              <span className="story-label accent">Deeper driver</span>
              <p>{deeperCauseChain}</p>
            </div>
          )}
        </div>
      )}

      {factorEntries.length > 0 && (
        <div className="ut-structural-strip">
          {factorEntries.map(([label, text]) => (
            <div className="ut-structural-pill" key={label}>
              <span className="ut-structural-label">{label}</span>
              <p className="ut-structural-text">{text}</p>
            </div>
          ))}
        </div>
      )}

      {displayEvents.length > 0 && (
        <>
          <div className="ut-legend-bar">
            <span className="ut-col-heading left">Causal Chain · Structural &amp; Stakeholders</span>
            <span className="ut-legend">
              <span className="ut-legend-item">
                <i className="ut-dot cause" /> Cause
              </span>
              <span className="ut-legend-item">
                <i className="ut-dot trigger" /> Trigger
              </span>
              <span className="ut-legend-item">
                <i className="ut-dot policy" /> Policy Milestone
              </span>
            </span>
            <span className="ut-col-heading right">Policy Timeline</span>
          </div>

          <div className="ut-timeline">
            {displayEvents.map((ev, idx) => {
              const kind = ev.kind === 'policy' ? 'policy' : ev.kind === 'trigger' ? 'trigger' : 'cause'
              const isRight = kind === 'policy'
              const sh = ev.stakeholder
              return (
                <div className="ut-row-2col" key={`${ev.date}-${ev.tagline}-${idx}`}>
                  {/* Left of spine: Causal Chain with Structural + Stakeholder highlighted */}
                  <div className="ut-side ut-left">
                    {!isRight && (
                      <div className={`ut-card ${kind}`}>
                        <div className="ut-card-top">
                          <span className="ut-date">{ev.date}</span>
                          <div className="ut-badges">
                            {ev.dimension && <span className="ut-dim-tag">{ev.dimension}</span>}
                            {ev.status_tag && <span className={`ut-tag ${kind}`}>{ev.status_tag}</span>}
                          </div>
                        </div>
                        <p className="ut-tagline">{ev.tagline}</p>
                        {sh && sh.name && (
                          <div className="ut-stakeholder-inline">
                            <UserStakeholderIcon />
                            <strong>{sh.name}</strong>
                            {sh.action && <span>— {sh.action}</span>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Central single timeline spine */}
                  <div className="ut-spine">
                    <span className={`ut-dot ${kind}`} />
                  </div>

                  {/* Right of spine: Policy Timeline */}
                  <div className="ut-side ut-right">
                    {isRight && (
                      <div className={`ut-card ${kind}`}>
                        <div className="ut-card-top">
                          <span className="ut-date">{ev.date}</span>
                          <div className="ut-badges">
                            {ev.dimension && <span className="ut-dim-tag">{ev.dimension}</span>}
                            {ev.status_tag && <span className={`ut-tag ${kind}`}>{ev.status_tag}</span>}
                          </div>
                        </div>
                        <p className="ut-tagline">{ev.tagline}</p>
                        {sh && sh.name && (
                          <div className="ut-stakeholder-inline">
                            <UserStakeholderIcon />
                            <strong>{sh.name}</strong>
                            {sh.action && <span>— {sh.action}</span>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {priors.length > 0 && (
        <details className="anatomy-details">
          <summary>Prior attempts &amp; why they failed ({priors.length})</summary>
          <ul className="fact-list tight">
            {priors.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

export default OriginSegment
