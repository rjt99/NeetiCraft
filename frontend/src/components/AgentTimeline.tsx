import { useEffect, useRef } from 'react'
import { AGENT_TIERS, type StepState } from '../types'
import { CheckIcon } from './icons'

interface AgentTimelineProps {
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

const NODE_W = 136
const NODE_H = 48
const CANVAS_W = 1230
const CANVAS_H = 396
const COL_X = [20, 192, 382, 572, 744, 916, 1082]
const PARALLEL_Y = [24, 84, 144, 204, 264, 324]
const CENTER_Y = (CANVAS_H - NODE_H) / 2

function buildGraphLayout() {
  const nodes: NodePos[] = []
  const byName = new Map<string, NodePos>()
  let stepNum = 1

  AGENT_TIERS.forEach((tier, tierIndex) => {
    const x = COL_X[tierIndex]
    const isParallel = tier.agents.length > 1
    tier.agents.forEach((name, idx) => {
      const y = isParallel ? PARALLEL_Y[idx] : CENTER_Y
      const pos: NodePos = { name, tierIndex, x, y, stepNum: stepNum++ }
      nodes.push(pos)
      byName.set(name, pos)
    })
  })

  // Build sequential and parallel fan-out / fan-in edges between consecutive tiers
  const edges: { from: NodePos; to: NodePos }[] = []
  for (let t = 0; t < AGENT_TIERS.length - 1; t++) {
    const srcAgents = AGENT_TIERS[t].agents
    const dstAgents = AGENT_TIERS[t + 1].agents
    for (const s of srcAgents) {
      for (const d of dstAgents) {
        const from = byName.get(s)
        const to = byName.get(d)
        if (from && to) edges.push({ from, to })
      }
    }
  }

  return { nodes, edges }
}

const { nodes: GRAPH_NODES, edges: GRAPH_EDGES } = buildGraphLayout()

function edgePath(from: NodePos, to: NodePos): string {
  const x1 = from.x + NODE_W
  const y1 = from.y + NODE_H / 2
  const x2 = to.x
  const y2 = to.y + NODE_H / 2
  const dx = Math.max(24, (x2 - x1) * 0.5)
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

function AgentTimeline({ steps, selectedAgent, onSelect }: AgentTimelineProps) {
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

  let attachedRunningRef = false

  return (
    <div className="dag-scroll">
      <div className="dag-canvas" style={{ width: CANVAS_W, height: CANVAS_H }}>
        <div className="dag-parallel-label" style={{ left: COL_X[2], width: NODE_W }}>
          PARALLEL ({AGENT_TIERS[2].agents.length})
        </div>

        <svg
          className="dag-edges"
          width={CANVAS_W}
          height={CANVAS_H}
          viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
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

          {GRAPH_EDGES.map(({ from, to }) => {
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

        {GRAPH_NODES.map((node) => {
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
