import { useEffect, useState } from 'react'
import {
  addModel,
  deleteModel,
  getModels,
  saveSelectedModel,
  setDefaultModel,
  type ModelConfig,
} from '../api'
import { useSession } from '../session'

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

  const models = config?.models ?? []
  const defaultId = config?.default ?? ''

  return (
    <div className="models-page">
      <div className="home-heading">
        <h1>OpenRouter Models</h1>
        <p>Add OpenRouter models, manage their purpose, and choose the main model for policy processing.</p>
      </div>

      {error && <div className="analysis-error">{error}</div>}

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
              placeholder="e.g. nvidia/nemotron-3-super-120b-a12b:free"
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
              placeholder="e.g. Nemotron Super 120B"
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
    </div>
  )
}

export default ModelsPage
