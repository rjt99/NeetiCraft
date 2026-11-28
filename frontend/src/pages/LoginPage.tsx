import { useState } from 'react'
import { login, type AuthUser } from '../api'
import logoEmblem from '../assets/neeticraft-emblem.png'
import emeraldHero from '../assets/login-hero-emerald.jpg'

interface LoginPageProps {
  onLogin: (user: AuthUser) => void
}

function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!username || !password) return
    setLoading(true)
    setError('')
    try {
      const user = await login(username, password)
      onLogin(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Check credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="lp-root">
      {/* Pure-black canvas */}
      <div className="lp-bg-noise" />
      <div className="lp-hex-grid" />

      {/* Main two-pane layout */}
      <div className="lp-layout">

        {/* LEFT — Emerald glass policy hero image */}
        <div className="lp-art-pane">
          <div className="lp-hero-frame">
            <img
              src={emeraldHero}
              alt="NeetiCraft Agentic Policy Intelligence"
              className="lp-hero-image"
            />
          </div>

          <div className="lp-art-caption">
            <span className="lp-art-label">Policy Intelligence</span>
            <span className="lp-art-dot" />
            <span className="lp-art-label">Agentic Diagnostic Engine</span>
          </div>
        </div>

        {/* RIGHT — Matte dense emerald glass auth card */}
        <div className="lp-card-pane">
          <div className="lp-brand">
            <img src={logoEmblem} alt="NeetiCraft" className="lp-brand-logo" />
            <div>
              <div className="lp-brand-name">NeetiCraft</div>
            </div>
          </div>

          <form className="lp-glass-card" onSubmit={handleSubmit} noValidate>
            <div className="lp-card-topline" />

            <h1 className="lp-heading">Sign in to your workspace</h1>
            <p className="lp-subheading">
              Authorized access only — Statutory simulation environment
            </p>

            {error && (
              <div className="lp-error-box" role="alert">
                <svg viewBox="0 0 20 20" fill="none" width="15" height="15" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" stroke="#f87171" strokeWidth="1.5" />
                  <line x1="10" y1="6" x2="10" y2="11" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="10" cy="14" r="1" fill="#f87171" />
                </svg>
                {error}
              </div>
            )}

            {/* Username field */}
            <div className="lp-field">
              <label className="lp-label" htmlFor="nc-username">Username</label>
              <div className="lp-input-row">
                <svg className="lp-field-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="7" r="3.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M3 17c0-3.3 3.1-6 7-6s7 2.7 7 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  id="nc-username"
                  type="text"
                  className="lp-input"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Enter username"
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </div>

            {/* Password field */}
            <div className="lp-field">
              <label className="lp-label" htmlFor="nc-password">Password</label>
              <div className="lp-input-row">
                <svg className="lp-field-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="4" y="9" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  id="nc-password"
                  type={showPassword ? 'text' : 'password'}
                  className="lp-input lp-input-pw"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="lp-pw-toggle"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
                      <path d="M3 3l14 14M8.5 8.6A3 3 0 0 0 10 13a3 3 0 0 0 1.4-.4M6.4 6.4A8.5 8.5 0 0 0 1.5 10c1.4 2.8 4.5 5 8.5 5a8.4 8.4 0 0 0 3.6-.8M13.6 13.6A8.4 8.4 0 0 0 18.5 10c-1.4-2.8-4.5-5-8.5-5a8.4 8.4 0 0 0-3.6.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
                      <ellipse cx="10" cy="10" rx="8.5" ry="5" stroke="currentColor" strokeWidth="1.5" />
                      <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit CTA */}
            <button
              type="submit"
              className="lp-submit"
              disabled={loading || !username || !password}
            >
              {loading ? (
                <>
                  <svg className="lp-spinner" viewBox="0 0 20 20" fill="none" width="17" height="17" aria-hidden="true">
                    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2.5" strokeDasharray="38 14" strokeLinecap="round" />
                  </svg>
                  Authenticating…
                </>
              ) : (
                <>
                  Enter Workspace
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15" aria-hidden="true">
                    <polyline points="6 15 12 10 6 5" />
                    <polyline points="12 15 18 10 12 5" />
                  </svg>
                </>
              )}
            </button>

          </form>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
