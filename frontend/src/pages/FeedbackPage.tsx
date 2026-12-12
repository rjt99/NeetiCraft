import { useState } from 'react'
import { submitFeedback } from '../api'
import { useSession } from '../session'

const CATEGORIES = [
  'General',
  'Analysis Quality',
  'UI / UX',
  'Bug Report',
  'Feature Request',
]

function FeedbackPage() {
  const { user, onLogout } = useSession()
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [category, setCategory] = useState('General')
  const [rating, setRating] = useState<number | null>(5)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) return
    setSubmitting(true)
    setError('')
    setSuccessMsg('')
    try {
      await submitFeedback(user.token, {
        category,
        rating,
        subject: subject.trim(),
        message: message.trim(),
      })
      setSubject('')
      setMessage('')
      setSuccessMsg('Thank you — your feedback has been recorded.')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit feedback'
      if (msg === 'unauthorized') {
        onLogout()
        return
      }
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="feedback-page">
      <div className="home-heading-row">
        <div className="home-heading">
          <h1>Feedback</h1>
          <p>Share observations on analysis quality, UI polish, bugs, or feature ideas.</p>
        </div>
      </div>

      {error && <div className="analysis-error">{error}</div>}
      {successMsg && <div className="feedback-success">{successMsg}</div>}

      <form className="panel feedback-form" onSubmit={handleSubmit}>
        <div className="panel-header">
          <h2>Share Your Feedback</h2>
        </div>

        <div className="form-group">
          <label htmlFor="fb-category">Category</label>
          <select
            id="fb-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Experience Rating (Optional)</label>
          <div className="feedback-rating-row">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                className={`feedback-rate-btn ${rating === num ? 'active' : ''}`}
                onClick={() => setRating((cur) => (cur === num ? null : num))}
              >
                {num} ★
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="fb-subject">Summary / Title (Optional)</label>
          <input
            id="fb-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Causality timeline clarity or new sector filter"
            maxLength={160}
          />
        </div>

        <div className="form-group">
          <label htmlFor="fb-message">Feedback Details</label>
          <textarea
            id="fb-message"
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe what worked well, what felt off, or what you want to see next..."
            required
          />
        </div>

        <button type="submit" className="btn-primary" disabled={submitting || !message.trim()}>
          {submitting ? 'Submitting…' : 'Submit Feedback'}
        </button>
      </form>
    </div>
  )
}

export default FeedbackPage
