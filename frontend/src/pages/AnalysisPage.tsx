import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { loadSelectedModel, type Report } from '../api'
import AgentTimeline from '../components/AgentTimeline'
import ChatSidebar from '../components/ChatSidebar'
import { RetryIcon } from '../components/icons'
import ReportView from '../components/report/ReportView'
import RunBar from '../components/RunBar'
import SharedStreamBox from '../components/SharedStreamBox'
import { useAnalysisRun } from '../hooks/useAnalysisRun'
import { useServerModel } from '../hooks/useServerModel'
import { useSession } from '../session'

/** Assemble a progressive partial Report from whatever stages have finished so far,
 *  so the dashboard starts rendering immediately after Intake & Research completes. */
function buildPartialReport(
  policyQuery: string,
  results: Record<string, Record<string, unknown>>,
): Report | null {
  const ir = results['Intake & Research'] as Record<string, any> | undefined
  if (!ir) return null

  const intake = (ir.intake ?? {}) as Record<string, any>
  const causality = (results['Causality'] ?? {}) as Record<string, any>
  const impact = (results['Impact'] ?? {}) as Record<string, any>
  const comparators = (results['Comparators'] ?? {}) as Record<string, any>
  const execution = (results['Execution & Coherence'] ?? {}) as Record<string, any>
  const forecast = (results['Forecast'] ?? {}) as Record<string, any>
  const scrutiny = (results['Deliberative Scrutiny'] ?? {}) as Record<string, any>

  const bars = (impact.impact_bars ?? {}) as Record<string, number>
  const conflict = execution.conflict
  const implementation = execution.implementation
  const budget = execution.budget

  return {
    policy: {
      name: intake.name ?? policyQuery,
      category: intake.category ?? 'Other',
      ministry: intake.ministry ?? '—',
      documentReference: intake.documentReference ?? null,
      firstEnacted: intake.firstEnacted ?? null,
      lastAmended: intake.lastAmended ?? null,
      status: intake.status ?? 'Active',
      analysisDate: new Date().toISOString().slice(0, 10),
      depth: 'Standard',
      horizon: '5yr',
      healthScore: impact.health_score ?? 0,
      healthLabel: impact.health_label ?? '—',
      summary: intake.summary ?? '',
      coreObjectives: intake.coreObjectives ?? [],
      keyProvisions: intake.keyProvisions ?? [],
      administeringBodies: intake.administeringBodies ?? [],
      enforcementMechanism: intake.enforcementMechanism ?? '',
    },
    causeFlow: causality.cause_flow ?? [],
    timeline: causality.timeline ?? [],
    causalStory:
      causality.surface_rationale || causality.unified_timeline
        ? {
            surfaceRationale: causality.surface_rationale ?? '',
            deeperCauseChain: causality.deeper_cause_chain ?? '',
            unifiedTimeline: causality.unified_timeline ?? [],
            triggerEvents: causality.trigger_events ?? [],
            politicalContext: causality.political_context ?? '',
            stakeholderPressures: causality.stakeholder_pressures ?? [],
            priorAttempts: causality.prior_attempts ?? [],
            confidence: causality.confidence_level ?? '',
          }
        : undefined,
    impactBars: [
      { label: 'Economic', value: bars.economic ?? 0 },
      { label: 'Environmental', value: bars.environmental ?? 0 },
      { label: 'Political', value: bars.political ?? 0 },
      { label: 'Social', value: bars.social ?? 0 },
    ],
    impactDetail: impact.economic_impact
      ? {
          economic: impact.economic_impact ?? '',
          environmental: impact.environmental_impact ?? '',
          political: impact.political_impact ?? '',
          social: impact.social_impact ?? '',
        }
      : undefined,
    impactReasons: impact.impact_reasons,
    healthBreakdown: impact.health_breakdown,
    curvePosition: forecast.curvePosition,
    comparators: comparators.comparators ?? [],
    comparatorSynthesis: comparators.comparatorSynthesis,
    structuralFactors: causality.structuralFactors ?? forecast.structuralFactors,
    projection: forecast.projection,
    scenarios: forecast.scenarios,
    watchlist: forecast.watchlist ?? [],
    assumptions: forecast.assumptionsRegister,
    relatedPolicies: comparators.relatedPolicies,
    conflict: conflict
      ? {
          detectedConflicts: conflict.detected_conflicts ?? [],
          coherenceScore: conflict.coherence_score ?? 100,
          summary: conflict.summary ?? '',
        }
      : undefined,
    implementation: implementation
      ? {
          overallDeliveryScore: implementation.overall_delivery_score ?? 0,
          failureBreakdown: implementation.failure_breakdown ?? {},
          statePerformance: implementation.state_performance ?? [],
          voterBlocs: implementation.voter_blocs ?? [],
          rootCauseDiagnosis: implementation.root_cause_diagnosis ?? '',
        }
      : undefined,
    budget: budget
      ? {
          fiscalYear: budget.fiscal_year ?? 'Current',
          allocatedCr: budget.allocated_cr ?? 0,
          spentCr: budget.spent_cr ?? 0,
          utilizationPct: budget.utilization_pct ?? 0,
          unspentCr: budget.unspent_cr ?? 0,
          lapsingRisk: budget.lapsing_risk ?? 'low',
          lapsingSummary: budget.lapsing_summary ?? '',
          historicalTrend: budget.historical_trend ?? [],
          rootCause: budget.root_cause ?? '',
        }
      : undefined,
    stakeholderMap: scrutiny.stakeholders,
    alternatives: scrutiny.alternatives
      ? {
          options: scrutiny.alternatives.alternatives ?? [],
          recommendedOption: scrutiny.alternatives.recommendedOption ?? '',
          recommendation: scrutiny.alternatives.recommendation ?? '',
        }
      : undefined,
    redTeam: scrutiny.redTeam,
    warRoom: scrutiny.warRoom,
    keyFacts: ir.key_facts ?? [],
    sources: ir.sources ?? [],
    conflictingEvidence: ir.conflicting_evidence ?? [],
    evidenceGaps: ir.evidence_gaps ?? [],
  }
}

function AnalysisPage() {
  const { user, onLogout } = useSession()
  const { policy: encoded } = useParams()
  const policy = decodeURIComponent(encoded ?? '')

  const run = useAnalysisRun(policy, user.token, onLogout)
  const serverModel = useServerModel()
  const model = loadSelectedModel() || serverModel
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null)
  const [chatOpen, setChatOpen] = useState(false)

  useEffect(() => {
    setSelectedAgent(null)
    setChatOpen(false)
  }, [policy])

  const agentsDone = run.steps.filter((step) => step.status === 'done').length
  const totalAgents = run.tiers.reduce((sum, t) => sum + t.agents.length, 0) || run.steps.length

  const activeReport = useMemo(
    () => run.report ?? buildPartialReport(policy, run.agentResults),
    [run.report, policy, run.agentResults],
  )

  return (
    <div className={`analysis-layout ${chatOpen ? 'with-chat' : ''}`}>
      <div className="analysis-main">
        <RunBar
          policyName={activeReport?.policy.name ?? policy}
          jobId={run.jobId}
          model={model}
          agentCount={totalAgents}
          agentsDone={agentsDone}
          totalTokens={run.totalTokens}
          chatOpen={chatOpen}
          onToggleChat={() => setChatOpen((open) => !open)}
          running={run.running}
          onStop={run.stop}
          onRerun={run.rerun}
        />

        <section className="agent-run">
          {run.error && (
            <div className="analysis-error">
              <span>{run.error}</span>
              <button type="button" className="retry-btn" onClick={run.retry}>
                <RetryIcon />
                Retry
              </button>
            </div>
          )}
          <div className="agent-run-grid">
            <AgentTimeline
              tiers={run.tiers}
              steps={run.steps}
              selectedAgent={selectedAgent}
              onSelect={setSelectedAgent}
            />
            <SharedStreamBox lines={run.streamLines} />
          </div>
        </section>

        {activeReport && <ReportView report={activeReport} />}
      </div>

      {chatOpen && run.jobId && (
        <ChatSidebar
          jobId={run.jobId}
          token={user.token}
          onClose={() => setChatOpen(false)}
          onUnauthorized={onLogout}
        />
      )}
    </div>
  )
}

export default AnalysisPage
