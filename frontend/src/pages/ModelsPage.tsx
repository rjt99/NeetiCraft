import { useEffect, useState } from 'react'
import {
  addModel,
  addModelsBatch,
  clearSessionOpenRouterKey,
  deleteModel,
  getModels,
  getOpenRouterFreeModels,
  getSessionOpenRouterKey,
  saveSelectedModel,
  setDefaultModel,
  setSessionOpenRouterKey,
  type ModelConfig,
  type OpenRouterFreeModel,
} from '../api'
import { useSession } from '../session'

function formatContext(ctx: number): string {
  if (!ctx) return ''
  if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(ctx % 1_000_000 === 0 ? 0 : 1)}M ctx`
  if (ctx >= 1_000) return `${Math.round(ctx / 1_000)}K ctx`
  return `${ctx} ctx`
}

function ModelsPage() {
  const { user, onLogout, onModelsChange } = useSession()
  const [config, setConfig] = useState<ModelConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const [modelId, setModelId] = useState('')
  const [label, setLabel] = useState('')
  const [note, setNote] = useState('')
  const [setAsDefault, setSetAsDefault] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Session-only OpenRouter token (stored only in browser sessionStorage, never on server)
  const [sessionKey, setSessionKey] = useState(() => getSessionOpenRouterKey())
  const [keyDraft, setKeyDraft] = useState(() => getSessionOpenRouterKey())
  const [showKey, setShowKey] = useState(false)
  const [keySavedMsg, setKeySavedMsg] = useState('')

  // OpenRouter free models popup state
  const [showOpenRouterModal, setShowOpenRouterModal] = useState(false)
  const [orLoading, setOrLoading] = useState(false)
  const [orError, setOrError] = useState('')
  const [orModels, setOrModels] = useState<OpenRouterFreeModel[]>([])
  const [orFilter, setOrFilter] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [savingBatch, setSavingBatch] = useState(false)

  const syncConfig = (next: ModelConfig) => {
    setConfig(next)
    saveSelectedModel(next.default)
    onModelsChange?.(next)
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getModels()
      .then((data) => {
        if (!cancelled) setConfig(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load models')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const openOpenRouterSearch = async () => {
    setShowOpenRouterModal(true)
    setOrError('')
    setOrFilter('')
    setSelectedIds(new Set())
    setOrLoading(true)
    try {
      const list = await getOpenRouterFreeModels(user.token)
      setOrModels(list)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load OpenRouter models'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setOrError(msg)
    } finally {
      setOrLoading(false)
    }
  }

  const toggleSelectModel = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSaveSelected = async () => {
    if (selectedIds.size === 0) return
    setSavingBatch(true)
    setOrError('')
    try {
      const chosen = orModels
        .filter((m) => selectedIds.has(m.id))
        .map((m) => {
          const ctx = formatContext(m.context_length)
          const noteParts = [ctx, m.modality].filter(Boolean)
          return {
            id: m.id,
            label: m.name.replace(/\s*\(free\)\s*$/i, '').trim() || m.id,
            note: noteParts.join(' · ') || 'OpenRouter free model',
          }
        })
      const updated = await addModelsBatch(user.token, chosen)
      syncConfig(updated)
      setShowOpenRouterModal(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save selected models'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setOrError(msg)
    } finally {
      setSavingBatch(false)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modelId.trim() || !label.trim()) return
    setSubmitting(true)
    setError('')
    try {
      const updated = await addModel(user.token, {
        id: modelId.trim(),
        label: label.trim(),
        note: note.trim(),
        set_as_default: setAsDefault,
      })
      syncConfig(updated)
      setModelId('')
      setLabel('')
      setNote('')
      setSetAsDefault(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to add model'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSetMain = async (id: string) => {
    setBusyId(id)
    setError('')
    try {
      const updated = await setDefaultModel(user.token, id)
      syncConfig(updated)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to set main model'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setError(msg)
    } finally {
      setBusyId('')
    }
  }

  const handleDelete = async (id: string) => {
    setBusyId(id)
    setError('')
    try {
      const updated = await deleteModel(user.token, id)
      syncConfig(updated)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete model'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setError(msg)
    } finally {
      setBusyId('')
    }
  }

  const handleSaveSessionKey = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = keyDraft.trim()
    setSessionOpenRouterKey(trimmed)
    setSessionKey(trimmed)
    setKeyDraft(trimmed)
    setKeySavedMsg(trimmed ? 'Session token active for this tab.' : 'Cleared — using server .env token.')
    setTimeout(() => setKeySavedMsg(''), 2500)
  }

  const handleClearSessionKey = () => {
    clearSessionOpenRouterKey()
    setSessionKey('')
    setKeyDraft('')
    setKeySavedMsg('Cleared — using server .env token.')
    setTimeout(() => setKeySavedMsg(''), 2500)
  }

  const maskedKey = sessionKey
    ? sessionKey.length > 10
      ? `${sessionKey.slice(0, 6)}•••${sessionKey.slice(-4)}`
      : '••••••'
    : ''

  const models = config?.models ?? []
  const defaultId = config?.default ?? ''
  const existingIds = new Set(models.map((m) => m.id))

  const filterTerm = orFilter.trim().toLowerCase()
  const filteredOrModels = filterTerm
    ? orModels.filter(
        (m) =>
          m.name.toLowerCase().includes(filterTerm) ||
          m.id.toLowerCase().includes(filterTerm) ||
          m.description.toLowerCase().includes(filterTerm),
      )
    : orModels

  return (
    <div className="models-page">
      <div className="home-heading-row">
        <div className="home-heading">
          <h1>OpenRouter Models</h1>
          <p>Add OpenRouter models, manage their purpose, and choose the main model for policy processing.</p>
        </div>

        <button
          type="button"
          className="model-action-btn primary openrouter-trigger-btn"
          onClick={openOpenRouterSearch}
        >
          Search models on OpenRouter
        </button>
      </div>

      {error && <div className="analysis-error">{error}</div>}

      {/* Session-Only OpenRouter Token */}
      <form className="panel or-session-card" onSubmit={handleSaveSessionKey}>
        <div className="panel-header">
          <div>
            <h2>Session OpenRouter Token</h2>
            <p className="or-session-note">
              Used only for this browser session (cleared on logout or tab close) — never stored on the server. Leave empty to use the server <code>.env</code> key.
            </p>
          </div>
          <span className={`badge ${sessionKey ? 'good' : ''}`}>
            {sessionKey ? `Session Token · ${maskedKey}` : 'Using Server .env Default'}
          </span>
        </div>

        <div className="or-session-row">
          <div className="or-session-input-wrap">
            <input
              id="openrouter-session-token"
              type={showKey ? 'text' : 'password'}
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="sk-or-v1-... (optional, overrides .env for this session only)"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="model-action-btn"
              onClick={() => setShowKey((v) => !v)}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <button type="submit" className="model-action-btn primary">
            Use for Session
          </button>
          {sessionKey && (
            <button type="button" className="model-action-btn danger" onClick={handleClearSessionKey}>
              Clear
            </button>
          )}
        </div>
        {keySavedMsg && <span className="or-session-feedback">{keySavedMsg}</span>}
      </form>

      <div className="models-grid">
        {/* Add Model Form */}
        <form className="panel models-form" onSubmit={handleAdd}>
          <div className="panel-header">
            <h2>Add OpenRouter Model</h2>
            <span className="badge">OpenRouter</span>
          </div>

          <div className="form-group">
            <label htmlFor="model-id">OpenRouter Model ID</label>
            <input
              id="model-id"
              type="text"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              placeholder="e.g. nvidia/nemotron-3-nano-30b-a3b:free"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="model-label">Display Name</label>
            <input
              id="model-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Nemotron Nano 30B"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="model-note">Use / Purpose</label>
            <input
              id="model-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Deep causal analysis & synthesis"
            />
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={setAsDefault}
              onChange={(e) => setSetAsDefault(e.target.checked)}
            />
            Set as main processing model
          </label>

          <button
            type="submit"
            className="find-schemes-btn"
            disabled={submitting || !modelId.trim() || !label.trim()}
          >
            {submitting ? 'Saving…' : 'Add Model'}
          </button>
        </form>

        {/* Available Models List */}
        <div className="panel models-list-panel">
          <div className="panel-header">
            <h2>Available Models</h2>
            <span className="badge">{models.length} configured</span>
          </div>

          {loading ? (
            <p className="policy-summary">Loading models…</p>
          ) : (
            <div className="models-list">
              {models.map((m) => {
                const isMain = m.id === defaultId
                const isBusy = busyId === m.id
                return (
                  <div key={m.id} className={`model-card ${isMain ? 'is-main' : ''}`}>
                    <div className="model-card-info">
                      <div className="model-card-title">
                        <strong>{m.label}</strong>
                        {isMain && <span className="model-main-pill">Main Model</span>}
                      </div>
                      <code className="model-card-id">{m.id}</code>
                      {m.note && <p className="model-card-note">{m.note}</p>}
                    </div>

                    <div className="model-card-actions">
                      {!isMain && (
                        <button
                          type="button"
                          className="model-action-btn primary"
                          disabled={isBusy}
                          onClick={() => handleSetMain(m.id)}
                        >
                          Set as Main
                        </button>
                      )}
                      <button
                        type="button"
                        className="model-action-btn danger"
                        disabled={isBusy || models.length <= 1}
                        title={models.length <= 1 ? 'At least one model must remain' : 'Delete model'}
                        onClick={() => handleDelete(m.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* OpenRouter Free Models Popup */}
      {showOpenRouterModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Free OpenRouter Models"
          onClick={() => !savingBatch && setShowOpenRouterModal(false)}
        >
          <div className="openrouter-modal" onClick={(e) => e.stopPropagation()}>
            <div className="openrouter-modal-head">
              <div>
                <h2>Free Models on OpenRouter</h2>
                <p>Select one or more free models to add to your workspace.</p>
              </div>
              <span className="badge">{filteredOrModels.length} free</span>
            </div>

            <input
              type="text"
              className="openrouter-search"
              value={orFilter}
              onChange={(e) => setOrFilter(e.target.value)}
              placeholder="Filter by name, model ID, or description…"
              autoFocus
            />

            {orError && <div className="analysis-error">{orError}</div>}

            <div className="openrouter-list">
              {orLoading ? (
                <p className="policy-summary">Fetching free models from OpenRouter…</p>
              ) : filteredOrModels.length === 0 ? (
                <p className="policy-summary">No matching free models found.</p>
              ) : (
                filteredOrModels.map((m) => {
                  const checked = selectedIds.has(m.id)
                  const alreadyAdded = existingIds.has(m.id)
                  const ctx = formatContext(m.context_length)
                  return (
                    <label
                      key={m.id}
                      className={`openrouter-item ${checked ? 'selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectModel(m.id)}
                      />
                      <div className="openrouter-item-body">
                        <div className="openrouter-item-top">
                          <strong>{m.name}</strong>
                          <div className="openrouter-item-tags">
                            {ctx && <span className="openrouter-tag">{ctx}</span>}
                            {m.modality && <span className="openrouter-tag">{m.modality}</span>}
                            {alreadyAdded && <span className="openrouter-added">Added</span>}
                          </div>
                        </div>
                        <code className="model-card-id">{m.id}</code>
                        {m.description && (
                          <p className="openrouter-item-desc">{m.description}</p>
                        )}
                      </div>
                    </label>
                  )
                })
              )}
            </div>

            <div className="openrouter-modal-footer">
              <span className="openrouter-selected-count">
                {selectedIds.size} selected
              </span>
              <div className="openrouter-modal-actions">
                <button
                  type="button"
                  className="model-action-btn secondary"
                  disabled={savingBatch}
                  onClick={() => setShowOpenRouterModal(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="model-action-btn primary"
                  disabled={savingBatch || selectedIds.size === 0}
                  onClick={handleSaveSelected}
                >
                  {savingBatch ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ModelsPage
