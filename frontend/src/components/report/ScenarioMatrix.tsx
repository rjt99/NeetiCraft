import type { Scenario } from '../../api'

type Scenarios = { optimistic?: Scenario; baseCase?: Scenario; adverse?: Scenario }

const ORDER: { key: keyof Scenarios; label: string; tone: string }[] = [
  { key: 'optimistic', label: 'Optimistic', tone: 'good' },
  { key: 'baseCase', label: 'Base case', tone: 'base' },
  { key: 'adverse', label: 'Adverse', tone: 'bad' },
]

/** Pull the first number out of a probability string like "50% (…)" → 50. */
function pct(probability?: string): number | null {
  if (!probability) return null
  const m = probability.match(/(\d+(?:\.\d+)?)\s*%/)
  return m ? Number(m[1]) : null
}

function ScenarioMatrix({ scenarios }: { scenarios?: Scenarios }) {
  if (!scenarios || !ORDER.some(({ key }) => scenarios[key])) return null

  return (
    <section className="panel wide">
      <div className="panel-header">
        <h2>Forecast Scenarios &amp; Triggers</h2>
        <span className="badge">Probability-weighted</span>
      </div>

      <div className="scenario-grid">
        {ORDER.map(({ key, label, tone }) => {
          const s = scenarios[key]
          if (!s) return null
          const p = pct(s.probability)
          const hasStructured =
            Boolean(s.expecting?.length) ||
            Boolean(s.triggers?.length) ||
            Boolean(s.impacts?.length) ||
            Boolean(s.case_study?.name)

          return (
            <div className={`scenario-card ${tone}`} key={key}>
              <div className="scenario-head">
                <strong>{label}</strong>
                {p != null && <span className="scenario-prob">{p}%</span>}
              </div>
              {p != null && (
                <div className={`meter ${tone}`}><i style={{ width: `${p}%` }} /></div>
              )}

              {hasStructured ? (
                <div className="scenario-structured">
                  {s.expecting && s.expecting.length > 0 && (
                    <div className="scenario-block">
                      <span className="scenario-label">Expecting</span>
                      <ul className="scenario-bullets">
                        {s.expecting.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {s.triggers && s.triggers.length > 0 && (
                    <div className="scenario-block">
                      <span className="scenario-label trigger">Triggers</span>
                      <ul className="scenario-bullets">
                        {s.triggers.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {s.impacts && s.impacts.length > 0 && (
                    <div className="scenario-block">
                      <span className="scenario-label impact">Impacts</span>
                      <ul className="scenario-bullets">
                        {s.impacts.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {s.case_study && s.case_study.name && (
                    <div className="scenario-case-study">
                      <span className="scenario-label case">Case study</span>
                      <p>
                        <strong>{s.case_study.name}:</strong> {s.case_study.outcome}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {s.outcome && <p className="scenario-outcome">{s.outcome}</p>}
                  {s.conditions && <small className="scenario-cond">Requires: {s.conditions}</small>}
                </>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default ScenarioMatrix
