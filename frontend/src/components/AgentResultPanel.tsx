import { useMemo, useState } from 'react'
import { ChevronIcon } from './icons'

interface AgentResultPanelProps {
  selectedAgent: string | null
  result: Record<string, unknown> | undefined
}

function formatValuePreview(val: unknown): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'string') return val.replace(/\s+/g, ' ').trim() || '""'
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  if (Array.isArray(val)) {
    if (val.length === 0) return '[] (0 items)'
    const first = val[0]
    const preview =
      typeof first === 'object' && first !== null
        ? Object.values(first)
            .filter((v) => typeof v === 'string' || typeof v === 'number')
            .slice(0, 2)
            .join(' · ')
        : String(first)
    return `[${val.length}] ${preview}`
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
    return entries
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? '…' : String(v)}`)
      .join(' · ')
  }
  return String(val)
}

function flattenEntries(result: Record<string, unknown>): [string, string][] {
  const rows: [string, string][] = []
  for (const [key, val] of Object.entries(result)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const subEntries = Object.entries(val as Record<string, unknown>)
      if (subEntries.length > 0) {
        for (const [subKey, subVal] of subEntries) {
          rows.push([`${key}.${subKey}`, formatValuePreview(subVal)])
        }
        continue
      }
    }
    rows.push([key, formatValuePreview(val)])
  }
  return rows
}

function AgentResultPanel({ selectedAgent, result }: AgentResultPanelProps) {
  const [collapsed, setCollapsed] = useState(false)

  const rows = useMemo(() => (result ? flattenEntries(result) : []), [result])

  return (
    <div className={`collapse-box ${collapsed ? 'collapsed' : ''}`}>
      <button
        type="button"
        className="box-label-bar"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((value) => !value)}
      >
        <span className="box-label">Agent Output</span>
        {selectedAgent && <span className="box-label-meta">{selectedAgent}</span>}
        <ChevronIcon className="box-chevron" />
      </button>
      {!collapsed && (
        <div className="agent-result-box">
          {selectedAgent && result ? (
            <>
              <div className="agent-result-title">{selectedAgent} output</div>
              <div className="agent-kv-list">
                {rows.map(([key, preview]) => (
                  <div className="agent-kv-row" key={key}>
                    <span className="agent-kv-key">{key}</span>
                    <span className="agent-kv-val" title={preview}>
                      {preview}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="agent-result-empty">Select a completed agent above to view its output.</div>
          )}
        </div>
      )}
    </div>
  )
}

export default AgentResultPanel
