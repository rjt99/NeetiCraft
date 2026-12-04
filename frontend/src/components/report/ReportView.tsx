import type { ReactNode } from 'react'
import type { Report } from '../../api'
import Alternatives from './Alternatives'


import ConflictDetector from './ConflictDetector'
import EvaluativeSnapshot from './EvaluativeSnapshot'
import ForecastCurve from './ForecastCurve'
import GlobalComparators from './GlobalComparators'
import ImplementationGap from './ImplementationGap'
import KeyFacts from './KeyFacts'
import KnowledgeGraph from './KnowledgeGraph'
import OriginSegment from './OriginSegment'
import PolicyAnatomy from './PolicyAnatomy'
import RedTeam from './RedTeam'
import ScenarioMatrix from './ScenarioMatrix'
import StakeholderMap from './StakeholderMap'

function ReportSection({
  id,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <section id={id} className="report-section">
      <header className="report-section-head">
        <span className="report-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </header>
      <div className="content-grid">{children}</div>
    </section>
  )
}

function ReportView({ report }: { report: Report }) {
  const hasEvaluative =
    report.impactBars.some((b) => b.value > 0) ||
    report.comparators.length > 0 ||
    Boolean(report.implementation?.statePerformance?.length) ||
    Boolean(report.budget?.allocatedCr) ||
    Boolean(report.conflict?.detectedConflicts?.length)

  const hasPredictive =
    Boolean(report.projection) ||
    Boolean(report.scenarios?.baseCase) ||
    report.watchlist.length > 0 ||
    Boolean(report.assumptions?.length)

  const hasDeliberative =
    Boolean(report.stakeholderMap?.stakeholders?.length) ||
    Boolean(report.alternatives?.options?.length) ||
    Boolean(report.redTeam?.objections?.length) ||
    Boolean(report.knowledgeGraph?.nodes?.length)

  const hasEvidence =
    report.keyFacts.length > 0 ||
    report.sources.length > 0 ||
    Boolean(report.conflictingEvidence?.length) ||
    Boolean(report.evidenceGaps?.length)

  const jumpItems = [
    { id: 'section-retrospective', label: '01 · Retrospective', visible: true },
    { id: 'section-evaluative', label: '02 · Evaluative', visible: hasEvaluative },
    { id: 'section-predictive', label: '03 · Predictive', visible: hasPredictive },
    { id: 'section-deliberative', label: '04 · Deliberative', visible: hasDeliberative },
    { id: 'section-evidence', label: 'Evidence', visible: hasEvidence },
  ].filter((item) => item.visible)

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="report">
      {jumpItems.length > 1 && (
        <nav className="report-jump-nav" aria-label="Report sections">
          {jumpItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="report-jump-pill"
              onClick={() => scrollToSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      <ReportSection
        id="section-retrospective"
        eyebrow="01 · Retrospective"
        title="What caused this"
        subtitle="The upstream decisions, pressures and events that produced today's policy."
      >
        <PolicyAnatomy policy={report.policy} />
        <OriginSegment
          causeFlow={report.causeFlow}
          timeline={report.timeline}
          story={report.causalStory}
          structuralFactors={report.structuralFactors}
        />
      </ReportSection>

      {hasEvaluative && (
        <ReportSection
          id="section-evaluative"
          eyebrow="02 · Evaluative"
          title="Where it sits today"
          subtitle="The policy's current position on the adoption curve."
        >
          <EvaluativeSnapshot
            bars={report.impactBars}
            reasons={report.impactReasons}
            trafficLight={report.trafficLight}
            curve={report.curvePosition}
            healthScore={report.policy.healthScore}
            healthLabel={report.policy.healthLabel}
            breakdown={report.healthBreakdown}
          />
          <ImplementationGap data={report.implementation} budget={report.budget} />
          <ConflictDetector data={report.conflict} />
          <GlobalComparators items={report.comparators} synthesis={report.comparatorSynthesis} />
        </ReportSection>
      )}

      {hasPredictive && (
        <ReportSection
          id="section-predictive"
          eyebrow="03 · Predictive"
          title="What typically follows"
          subtitle="The forward trajectory with a confidence band, scenarios, triggers and the assumptions beneath them."
        >
          <ForecastCurve projection={report.projection} />
          <ScenarioMatrix scenarios={report.scenarios} />
        </ReportSection>
      )}

      {hasDeliberative && (
        <ReportSection
          id="section-deliberative"
          eyebrow="04 · Deliberative"
          title="Stakes, options & scrutiny"
          subtitle="Who is affected and how hard they'll push."
        >
          <StakeholderMap data={report.stakeholderMap} />
          <Alternatives data={report.alternatives} />
          <RedTeam data={report.redTeam} />
          <KnowledgeGraph data={report.knowledgeGraph} />
        </ReportSection>
      )}

      {hasEvidence && (
        <ReportSection
          id="section-evidence"
          eyebrow="Evidence"
          title="Grounding & sources"
          subtitle="The facts this analysis rests on, where accounts conflict, and what remains uncertain."
        >
          <KeyFacts
            facts={report.keyFacts}
            sources={report.sources}
            conflicts={report.conflictingEvidence}
            gaps={report.evidenceGaps}
          />
        </ReportSection>
      )}
    </div>
  )
}

export default ReportView
