import { useMemo, useState } from 'react'
import type { KGEdge, KGNode, KnowledgeGraphData } from '../../api'

const TYPE_META: Record<string, { label: string; color: string }> = {
  policy: { label: 'Policy', color: '#60a5fa' },
  ministry: { label: 'Ministry / Body', color: '#cbd5e1' },
  scheme: { label: 'Related / Conflicting Scheme', color: '#f87171' },
  state: { label: 'State', color: '#2dd4bf' },
  stakeholder: { label: 'Stakeholder', color: '#fbbf24' },
  trigger: { label: 'Causal Trigger', color: '#34d399' },
  comparator: { label: 'Global Comparator', color: '#a78bfa' },
  source: { label: 'Source', color: '#94a3b8' },
}

interface PositionedNode extends KGNode {
  x: number
  y: number
}

function truncateLabel(text: string, max = 22): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function KnowledgeGraph({ data, compact = false }: { data?: KnowledgeGraphData; compact?: boolean }) {
  const [activeType, setActiveType] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const nodes = data?.nodes ?? []
  const edges = data?.edges ?? []

  const availableTypes = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const n of nodes) {
      if (n.type === 'policy') continue
      counts[n.type] = (counts[n.type] ?? 0) + 1
    }
    return Object.entries(counts)
  }, [nodes])

  const filteredNodes = useMemo(() => {
    if (activeType === 'all') return nodes
    return nodes.filter((n) => n.type === 'policy' || n.type === activeType)
  }, [nodes, activeType])

  const filteredNodeIds = useMemo(
    () => new Set(filteredNodes.map((n) => n.id)),
    [filteredNodes],
  )

  const filteredEdges = useMemo(
    () => edges.filter((e) => filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target)),
    [edges, filteredNodeIds],
  )

  const { positioned, width, height } = useMemo(() => {
    const w = 920
    const h = 560
    const cx = w / 2
    const cy = h / 2

    const root = filteredNodes.find((n) => n.type === 'policy')
    const others = filteredNodes.filter((n) => n.type !== 'policy')

    const pos: PositionedNode[] = []
    if (root) {
      pos.push({ ...root, x: cx, y: cy })
    }

    // Group non-root nodes by type so related entities cluster naturally around the ring
    const typeOrder = ['ministry', 'trigger', 'scheme', 'state', 'stakeholder', 'comparator', 'source']
    const sorted = [...others].sort((a, b) => {
      const ia = typeOrder.indexOf(a.type)
      const ib = typeOrder.indexOf(b.type)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })

    const count = sorted.length
    sorted.forEach((node, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(count, 1) - Math.PI / 2
      // Alternate slightly between two radii when many nodes exist to keep labels readable
      const rx = count > 18 && idx % 2 === 1 ? 370 : 285
      const ry = count > 18 && idx % 2 === 1 ? 225 : 175
      pos.push({
        ...node,
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      })
    })

    return { positioned: pos, width: w, height: h }
  }, [filteredNodes])

  const posMap = useMemo(() => {
    const m = new Map<string, PositionedNode>()
    for (const p of positioned) m.set(p.id, p)
    return m
  }, [positioned])

  const selectedNode = useMemo(
    () => positioned.find((n) => n.id === selectedId) ?? positioned.find((n) => n.type === 'policy') ?? null,
    [positioned, selectedId],
  )

  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [] as { edge: KGEdge; other: PositionedNode; direction: 'out' | 'in' }[]
    const list: { edge: KGEdge; other: PositionedNode; direction: 'out' | 'in' }[] = []
    for (const edge of filteredEdges) {
      if (edge.source === selectedNode.id) {
        const other = posMap.get(edge.target)
        if (other) list.push({ edge, other, direction: 'out' })
      } else if (edge.target === selectedNode.id) {
        const other = posMap.get(edge.source)
        if (other) list.push({ edge, other, direction: 'in' })
      }
    }
    return list
  }, [selectedNode, filteredEdges, posMap])

  if (!data || nodes.length === 0) return null

  if (compact) {
    return (
      <div className="kg-canvas-wrap compact">
        <svg
          className="kg-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Policy Knowledge Graph preview"
        >
          {filteredEdges.map((edge, idx) => {
            const from = posMap.get(edge.source)
            const to = posMap.get(edge.target)
            if (!from || !to) return null
            const isConflict = edge.relation === 'CONFLICTS_WITH' || edge.relation === 'IN_TENSION_WITH'
            return (
              <line
                key={`${edge.source}-${edge.target}-${idx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className={`kg-edge ${isConflict ? 'conflict' : ''}`}
              />
            )
          })}
          {positioned.map((node) => {
            const meta = TYPE_META[node.type] ?? { label: node.type, color: '#64748b' }
            const isRoot = node.type === 'policy'
            const radius = isRoot ? 24 : 12
            return (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`} className="kg-node">
                <circle r={radius} fill={meta.color} stroke="#cbd5e1" strokeWidth={1.5} />
                <text y={radius + 13} textAnchor="middle" className={`kg-label ${isRoot ? 'root' : ''}`}>
                  {truncateLabel(node.label, isRoot ? 26 : 15)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  return (
    <section className="panel wide">
      <div className="panel-header">
        <div>
          <h2>Policy Knowledge Graph</h2>
          <p className="muted-copy">
            {nodes.length} entities · {edges.length} relationships · click any node to inspect links
          </p>
        </div>
        <span className="badge">Knowledge Graph</span>
      </div>

      <div className="kg-filters">
        <button
          type="button"
          className={`kg-filter-pill ${activeType === 'all' ? 'active' : ''}`}
          onClick={() => setActiveType('all')}
        >
          All ({nodes.length})
        </button>
        {availableTypes.map(([type, count]) => {
          const meta = TYPE_META[type] ?? { label: type, color: '#64748b' }
          return (
            <button
              key={type}
              type="button"
              className={`kg-filter-pill ${activeType === type ? 'active' : ''}`}
              onClick={() => setActiveType(type)}
            >
              <span className="kg-dot" style={{ backgroundColor: meta.color }} />
              {meta.label} ({count})
            </button>
          )
        })}
      </div>

      <div className="kg-canvas-wrap">
        <svg
          className="kg-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Policy Knowledge Graph"
        >
          {filteredEdges.map((edge, idx) => {
            const from = posMap.get(edge.source)
            const to = posMap.get(edge.target)
            if (!from || !to) return null
            const isHighlighted =
              selectedNode && (edge.source === selectedNode.id || edge.target === selectedNode.id)
            const isConflict = edge.relation === 'CONFLICTS_WITH' || edge.relation === 'IN_TENSION_WITH'
            return (
              <line
                key={`${edge.source}-${edge.target}-${edge.relation}-${idx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className={`kg-edge ${isHighlighted ? 'highlighted' : ''} ${isConflict ? 'conflict' : ''}`}
              />
            )
          })}

          {positioned.map((node) => {
            const meta = TYPE_META[node.type] ?? { label: node.type, color: '#64748b' }
            const isRoot = node.type === 'policy'
            const isSelected = selectedNode?.id === node.id
            const radius = isRoot ? 26 : 14
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className={`kg-node ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedId(node.id)}
              >
                <circle
                  r={radius}
                  fill={meta.color}
                  stroke={isSelected ? '#ffffff' : '#cbd5e1'}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <text
                  y={radius + 14}
                  textAnchor="middle"
                  className={`kg-label ${isRoot ? 'root' : ''}`}
                >
                  {truncateLabel(node.label, isRoot ? 32 : 20)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {selectedNode && (
        <div className="kg-inspector">
          <div className="kg-inspector-head">
            <span
              className="kg-dot"
              style={{ backgroundColor: (TYPE_META[selectedNode.type] ?? { color: '#64748b' }).color }}
            />
            <strong>{selectedNode.label}</strong>
            <span className="kg-type-tag">
              {(TYPE_META[selectedNode.type] ?? { label: selectedNode.type }).label}
            </span>
          </div>

          {selectedNode.meta && Object.keys(selectedNode.meta).length > 0 && (
            <div className="kg-meta-row">
              {Object.entries(selectedNode.meta).map(([k, v]) => (
                <span key={k} className="kg-meta-chip">
                  {k}: {String(v)}
                </span>
              ))}
            </div>
          )}

          {selectedConnections.length > 0 && (
            <div className="kg-links-list">
              {selectedConnections.map(({ edge, other, direction }, i) => (
                <button
                  key={`${edge.relation}-${other.id}-${i}`}
                  type="button"
                  className="kg-link-chip"
                  onClick={() => setSelectedId(other.id)}
                >
                  <span className="kg-rel">
                    {direction === 'out' ? `—[${edge.relation}]→` : `←[${edge.relation}]—`}
                  </span>
                  <span>{other.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default KnowledgeGraph
