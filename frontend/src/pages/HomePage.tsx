import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getPolicies,
  streamRefreshPolicies,
  type ExploreLogEvent,
  type PolicyCardData,
} from '../api'
import PolicyCard from '../components/PolicyCard'
import { analysisPath, useSession } from '../session'

function HomePage() {
  const { user, onLogout } = useSession()
  const navigate = useNavigate()
  const [policies, setPolicies] = useState<PolicyCardData[]>([])
  const [lastFetched, setLastFetched] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [fetchLogs, setFetchLogs] = useState<ExploreLogEvent[]>([])
  const [query, setQuery] = useState('')
  const logBoxRef = useRef<HTMLDivElement>(null)

  const submitSearch = () => {
    const term = query.trim()
    if (term) navigate(analysisPath(term))
  }

  useEffect(() => {
    const el = logBoxRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [fetchLogs])

  const loadPolicies = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    getPolicies(user.token, false)
      .then((data) => {
        if (!cancelled) {
          const list = Array.isArray(data) ? data : (data.policies ?? [])
          setPolicies(list)
          setLastFetched(Array.isArray(data) ? null : (data.last_fetched_at ?? null))
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Failed to load policies'
        if (message === 'unauthorized') {
          onLogout()
          return
        }
        setError(message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.token])

  useEffect(() => {
    return loadPolicies()
  }, [loadPolicies])

  const handleRefresh = async () => {
    setRefreshing(true)
    setError('')
    setFetchLogs([])
    try {
      await streamRefreshPolicies(user.token, (evt) => {
        if (evt.type === 'log') {
          setFetchLogs((prev) => [...prev, evt])
        } else if (evt.type === 'done') {
          setPolicies(evt.data.policies ?? [])
          setLastFetched(evt.data.last_fetched_at ?? null)
        }
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch latest policies'
      if (message === 'unauthorized') {
        onLogout()
        return
      }
      setError(message)
    } finally {
      setRefreshing(false)
    }
  }

  const formattedUpdated = lastFetched
    ? new Date(lastFetched).toLocaleString([], {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <>
      <div className="home-heading-row">
        <div className="home-heading">
          <h1>Explore policies</h1>
          <p>
            Pick a policy to run a full causal analysis, or search for any other.
            {formattedUpdated && (
              <span className="home-updated-tag"> · Last fetched {formattedUpdated}</span>
            )}
          </p>
        </div>

        <div className="home-actions">
          <div className="home-search">
            <div className="search-bar">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <line x1="16.5" y1="16.5" x2="21" y2="21" />
              </svg>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search any policy..."
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitSearch()
                }}
              />
              <button type="button" onClick={submitSearch}>Search</button>
            </div>
          </div>

          <button
            type="button"
            className="refresh-policies-btn"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            title="Fetch latest policy news from the web and update the saved list"
          >
            {refreshing ? 'Fetching…' : 'Fetch Latest News'}
          </button>
        </div>
      </div>

      {(refreshing || fetchLogs.length > 0) && (
        <div className="collapse-box explore-log-box">
          <div className="box-label-bar">
            <span className="box-label">Live Policy Fetch Feed</span>
            <span className="box-label-meta">{fetchLogs.length} events</span>
          </div>
          <div className="stream-display-box explore-stream" ref={logBoxRef}>
            {fetchLogs.length === 0 ? (
              <div className="stream-line stream-line-empty">Connecting to policy news feeds…</div>
            ) : (
              fetchLogs.map((log, i) => (
                <div className="stream-line stream-llm" key={i}>
                  <span
                    className={`badge-stream ${
                      log.kind === 'thinking' ? 'llm' : log.kind === 'tokens' ? 'success' : 'tool'
                    }`}
                  >
                    {log.kind === 'thinking'
                      ? '🧠 THINKING'
                      : log.kind === 'tokens'
                        ? '✓ TOKENS'
                        : '⚡ LOG'}
                  </span>
                  <span className="stream-llm-text">{log.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(loading || refreshing) && (
        <p className="policy-summary">
          {refreshing ? 'Fetching latest policy news…' : 'Loading policies…'}
        </p>
      )}
      {error && <div className="analysis-error">{error}</div>}

      {!loading && !refreshing && !error && (
        <section className="flashcard-grid">
          {policies.map((card) => (
            <PolicyCard
              key={card.name}
              card={card}
              onSelect={(name) => navigate(analysisPath(name))}
            />
          ))}
        </section>
      )}
    </>
  )
}

export default HomePage
