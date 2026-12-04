import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPolicies, type PolicyCardData } from '../api'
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
  const [query, setQuery] = useState('')

  const submitSearch = () => {
    const term = query.trim()
    if (term) navigate(analysisPath(term))
  }

  const loadPolicies = useCallback((refresh = false) => {
    let cancelled = false
    if (refresh) setRefreshing(true)
    else setLoading(true)
    setError('')

    getPolicies(user.token, refresh)
      .then((data) => {
        if (!cancelled) {
          setPolicies(data.policies)
          setLastFetched(data.last_fetched_at ?? null)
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
        if (!cancelled) {
          setLoading(false)
          setRefreshing(false)
        }
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.token])

  useEffect(() => {
    return loadPolicies(false)
  }, [loadPolicies])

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
            onClick={() => loadPolicies(true)}
            disabled={refreshing || loading}
            title="Fetch latest policy news from the web and update the saved list"
          >
            {refreshing ? 'Fetching…' : 'Fetch Latest News'}
          </button>
        </div>
      </div>

      {loading && <p className="policy-summary">Loading policies…</p>}
      {error && <div className="analysis-error">{error}</div>}

      {!loading && !error && (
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
