import { useNavigate } from 'react-router-dom'

function Topbar() {
  const navigate = useNavigate()

  return (
    <header className="topbar">
      <button type="button" className="topbar-title-btn" onClick={() => navigate('/')}>
        <span className="topbar-title">NeetiCraft</span>
      </button>
    </header>
  )
}

export default Topbar
