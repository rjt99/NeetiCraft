import type { PolicyCardData } from '../api'

interface PolicyCardProps {
  card: PolicyCardData
  onSelect: (name: string) => void
}

function PolicyCard({ card, onSelect }: PolicyCardProps) {
  return (
    <button type="button" className="flashcard" onClick={() => onSelect(card.name)}>
      <div className="flashcard-top">
        <span className="flashcard-category">{card.sector}</span>
        {card.source_url && <span className="flashcard-live-tag">Live News</span>}
      </div>

      <div className="flashcard-main">
        <strong className="flashcard-title">{card.name}</strong>
        <ul className="flashcard-news-points">
          {card.news_points.map((pt, i) => (
            <li key={i}>{pt}</li>
          ))}
        </ul>
      </div>

      <span className="flashcard-cta">Analyze →</span>
    </button>
  )
}

export default PolicyCard
