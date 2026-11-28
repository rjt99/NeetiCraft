import type { PolicyCardData } from '../api'

interface PolicyCardProps {
  card: PolicyCardData
  onSelect: (name: string) => void
}

function PolicyCard({ card, onSelect }: PolicyCardProps) {
  const healthTone = card.health >= 75 ? 'good' : card.health >= 60 ? 'mid' : 'low'

  return (
    <button type="button" className="flashcard" onClick={() => onSelect(card.name)}>
      <div className="flashcard-top">
        <span className="flashcard-category">{card.category}</span>
        <span className={`flashcard-health ${healthTone}`}>
          <strong>{card.health}</strong>
          <span>/100</span>
        </span>
      </div>

      <div className="flashcard-main">
        <strong className="flashcard-title">{card.name}</strong>
        <span className="flashcard-meta">
          {card.ministry} · Since {card.enacted}
        </span>
        <p className="flashcard-stat-text">{card.stat}</p>
      </div>

      <span className="flashcard-cta">Analyze →</span>
    </button>
  )
}

export default PolicyCard
