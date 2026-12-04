import { useEffect, useMemo, useRef } from 'react'
import type { AgentTier, StepState } from '../types'
import { CheckIcon } from './icons'

interface AgentTimelineProps {
  tiers: AgentTier[]
  steps: StepState[]
  selectedAgent: string | null
  onSelect: (name: string) => void
}

interface NodePos {
  name: string
  tierIndex: number
  x: number
  y: number
  stepNum: number
}

const NODE_W = 148
const NODE_H = 48
const COL_GAP = 190
const ROW_GAP = 62
const PAD_X = 20
const PAD_Y = 32

function buildGraphLayout(tiers: AgentTier[]) {
  const maxRows = Math.max(1, ...tiers.map((t) => t.agents.length))
  const canvasW = Math.max(420, tiers.length * COL_GAP + PAD_X)
  const canvasH = Math.max(220, maxRows * ROW_GAP + PAD_Y * 2)

  const nodes: NodePos[] = []
  const byName = new Map<string, NodePos>()
  const tierX: number[] = []
  let stepNum = 1

  tiers.forEach((tier, tierIndex) => {
    const x = PAD_X + tierIndex * COL_GAP
    tierX.push(x)
    const count = tier.agents.length
    const blockH = count * NODE_H + Math.max(0, count - 1) * (ROW_GAP - NODE_H)
    const startY = (canvasH - blockH) / 2
    tier.agents.forEach((agent, idx) => {
      const y = startY + idx * ROW_GAP
      const pos: NodePos = { name: agent.name, tierIndex, x, y, stepNum: stepNum++ }
      nodes.push(pos)
      byName.set(agent.name, pos)
    })
  })

  const edges: { from: NodePos; to: NodePos }[] = []
  for (let t = 0; t < tiers.length - 1; t++) {
    const srcAgents = tiers[t].agents
    const dstAgents = tiers[t + 1].agents
    for (const s of srcAgents) {
      for (const d of dstAgents) {
        const from = byName.get(s.name)
        const to = byName.get(d.name)
        if (from && to) edges.push({ from, to })
      }
    }
  }

  return { nodes, edges, canvasW, canvasH, tierX }
}

function edgePath(from: NodePos, to: NodePos): string {
  const x1 = from.x + NODE_W
  const y1 = from.y + NODE_H / 2
  const x2 = to.x
  const y2 = to.y + NODE_H / 2
  const dx = Math.max(24, (x2 - x1) * 0.5)
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

function AgentTimeline({ tiers, steps, selectedAgent, onSelect }: AgentTimelineProps) {
  const stepMap = new Map(steps.map((s) => [s.name, s]))
  const runningRef = useRef<HTMLButtonElement>(null)
  const runningKey = steps
    .filter((s) => s.status === 'running')
    .map((s) => s.name)
    .join(',')

  useEffect(() => {
    if (runningKey) {
      runningRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [runningKey])

  const { nodes, edges, canvasW, canvasH, tierX } = useMemo(
    () => buildGraphLayout(tiers),
    [tiers],
  )

  if (tiers.length === 0) {
    return (
      <div className="dag-scroll">
        <p className="policy-summary">Loading pipeline graph from backend…</p>
      </div>
    )
  }

  let attachedRunningRef = false

  return (
    <div className="dag-scroll">
      <div className="dag-canvas" style={{ width: canvasW, height: canvasH }}>
        {tiers.map((tier, idx) =>
          tier.parallel ? (
            <div
              key={tier.id}
              className="dag-parallel-label"
              style={{ left: tierX[idx], width: NODE_W }}
            >
              PARALLEL ({tier.agents.length})
            </div>
          ) : null,
        )}

        <svg
          className="dag-edges"
          width={canvasW}
          height={canvasH}
          viewBox={`0 0 ${canvasW} ${canvasH}`}
          aria-hidden="true"
        >
          <defs>
            <marker id="dag-arrow-pending" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="rgba(255,255,255,0.22)" />
            </marker>
            <marker id="dag-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#dfa855" />
            </marker>
            <marker id="dag-arrow-done" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#52b788" />
            </marker>
          </defs>

          {edges.map(({ from, to }) => {
            const fromStatus = stepMap.get(from.name)?.status ?? 'pending'
            const toStatus = stepMap.get(to.name)?.status ?? 'pending'
            const edgeState =
              fromStatus === 'done' && toStatus === 'done'
                ? 'done'
                : fromStatus === 'done' && toStatus === 'running'
                  ? 'active'
                  : 'pending'

            return (
              <path
                key={`${from.name}->${to.name}`}
                d={edgePath(from, to)}
                className={`dag-edge ${edgeState}`}
                markerEnd={`url(#dag-arrow-${edgeState})`}
              />
            )
          })}
        </svg>

        {nodes.map((node) => {
          const step = stepMap.get(node.name) ?? { name: node.name, status: 'pending' as const }
          const isRunning = step.status === 'running'
          const attachRef = isRunning && !attachedRunningRef
          if (attachRef) attachedRunningRef = true

          return (
            <button
              key={node.name}
              ref={attachRef ? runningRef : undefined}
              type="button"
              className={`dag-node ${step.status} ${selectedAgent === node.name ? 'selected' : ''}`}
              style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
              disabled={step.status !== 'done'}
              onClick={() => onSelect(node.name)}
              title={
                step.status === 'done'
                  ? `${node.name} — ${step.seconds ?? 0}s · ${step.tokens ?? 0} tokens`
                  : node.name
              }
            >
              <div className="dag-node-head">
                <span className="dag-node-num">{node.stepNum}</span>
                <strong className="dag-node-name">{node.name}</strong>
                {step.status === 'done' && (
                  <span className="dag-node-check" aria-label="done">
                    <CheckIcon />
                  </span>
                )}
              </div>

              <div className="dag-node-meta">
                {step.status === 'done' ? (
                  <span>
                    {step.seconds}s · {step.tokens} tok
                  </span>
                ) : step.status === 'running' ? (
                  <span className="loading-bubbles" aria-label="Processing">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <span>Pending</span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default AgentTimeline
