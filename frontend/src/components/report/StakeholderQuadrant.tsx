import { useMemo, useState } from 'react'
import type { Stakeholder } from '../../api'

interface StakeholderQuadrantProps {
  stakeholders: Stakeholder[]
  compact?: boolean
}

function stanceColor(stance: string): string {
  switch (stance.toLowerCase()) {
    case 'opposed':
      return '#f87171'
    case 'mixed':
      return '#fbbf24'
    case 'supportive':
      return '#34d399'
    default:
      return '#60a5fa'
  }
}

function alignCol(stance: string): number {
  switch (stance.toLowerCase()) {
    case 'opposed':
      return 0
    case 'mixed':
    case 'neutral':
      return 1
    case 'supportive':
      return 2
    default:
      return 1
  }
}

function influenceRow(influence: string): number {
  switch (influence.toLowerCase()) {
    case 'high':
      return 0
    case 'medium':
      return 1
    case 'low':
      return 2
    default:
      return 1
  }
}

const COL_X = [19, 50, 79]
const ROW_TOP = [18, 48, 74]

function shortName(name: string, max = 18): string {
  const base = name.split('(')[0].trim()
  return base.length > max ? `${base.slice(0, max - 1)}…` : base
}

function StakeholderQuadrant({ stakeholders, compact = false }: StakeholderQuadrantProps) {
  const [selected, setSelected] = useState<Stakeholder | null>(null)

  const plotted = useMemo(() => {
    // Group into (col, row) buckets and stack vertically with guaranteed spacing
    const buckets = new Map<string, Stakeholder[]>()
    for (const s of stakeholders.slice(0, 8)) {
      const key = `${alignCol(s.stance)}-${influenceRow(s.influence)}`
      const list = buckets.get(key) ?? []
      list.push(s)
      buckets.set(key, list)
    }

    const stepY = compact ? 14.5 : 12.5
    const out: { s: Stakeholder; x: number; y: number; color: string }[] = []

    for (const [key, list] of buckets.entries()) {
      const [cStr, rStr] = key.split('-')
      const col = Number(cStr)
      const row = Number(rStr)
      const baseX = COL_X[col] ?? 50
      const baseY = ROW_TOP[row] ?? 48
      const totalH = (list.length - 1) * stepY
      const startY = Math.max(13, Math.min(84 - totalH, baseY - totalH / 2))

      list.forEach((s, idx) => {
        out.push({
          s,
          x: baseX,
          y: Math.min(86, startY + idx * stepY),
          color: stanceColor(s.stance),
        })
      })
    }
    return out
  }, [stakeholders, compact])

  if (stakeholders.length === 0) return null

  return (
    <div className="quadrant-wrap">
      <div className={`quadrant-box ${compact ? 'compact' : ''}`}>
        <span className="quadrant-axis-y">High Influence</span>
        <span className="quadrant-axis-y bottom">Low</span>
        <span className="quadrant-axis-x left">Opposed</span>
        <span className="quadrant-axis-x center">Neutral / Mixed</span>
        <span className="quadrant-axis-x right">Supportive</span>

        <div className="quadrant-cross-h" />
        <div className="quadrant-cross-v" />

        {plotted.map(({ s, x, y, color }) => (
          <button
            key={s.name}
            type="button"
            className={`quadrant-node ${selected?.name === s.name ? 'active' : ''}`}
            style={{ left: `${x}%`, top: `${y}%`, borderColor: color }}
            onClick={(e) => {
              if (compact) return
              e.stopPropagation()
              setSelected(s)
            }}
            title={`${s.name} (${s.stance}, ${s.influence} influence)`}
          >
            <span className="quadrant-dot" style={{ backgroundColor: color }} />
            <span className="quadrant-label">{shortName(s.name)}</span>
          </button>
        ))}
      </div>

      {!compact && selected && (
        <div className="quadrant-drawer">
          <div className="quadrant-drawer-head">
            <strong>{selected.name}</strong>
            <span className="badge">{selected.stance} · {selected.influence} influence</span>
          </div>
          {selected.interest && <p><b>Core Ask:</b> {selected.interest}</p>}
          {selected.keyConcern && <p><b>Red Line:</b> {selected.keyConcern}</p>}
          {selected.leverage && <p><b>Veto / Leverage:</b> {selected.leverage}</p>}
        </div>
      )}
    </div>
  )
}

export default StakeholderQuadrant
