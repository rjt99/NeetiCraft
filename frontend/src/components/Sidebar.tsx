import { useLocation, useNavigate } from 'react-router-dom'
import logoEmblem from '../assets/neeticraft-emblem.png'
import type { ModelOption } from '../api'
import {
  EligibilityIcon,
  JobsIcon,
  ModelIcon,
  PoliciesIcon,
  SidebarToggleIcon,
} from './icons'

interface SidebarProps {
  username: string
  role: string
  collapsed: boolean
  onToggleCollapse: () => void
  onUserClick: () => void
  models: ModelOption[]
  selectedModel: string
}

function Sidebar({
  username,
  role,
  collapsed,
  onToggleCollapse,
  onUserClick,
  models,
  selectedModel,
}: SidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const isPolicies = location.pathname === '/' || location.pathname.startsWith('/analysis/')
  const isEligibility = location.pathname.startsWith('/eligibility')
  const isJobs = location.pathname.startsWith('/jobs')
  const isModels = location.pathname.startsWith('/models')

  const initial = (username?.charAt(0) || 'U').toUpperCase()
  const activeModel = models.find((m) => m.id === selectedModel) ?? models[0]

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Primary navigation">
      <div className="sidebar-logo-row">
        <button
          type="button"
          className="sidebar-brand"
          onClick={() => navigate('/')}
          title="NeetiCraft Home"
        >
          <img src={logoEmblem} alt="NeetiCraft" className="brand-logo-img" />
          {!collapsed && (
            <div className="sidebar-brand-text">
              <div className="brand-name">NeetiCraft</div>
              <div className="brand-subtitle">Policy Intelligence</div>
            </div>
          )}
        </button>
      </div>

      <div className="sidebar-toggle-row">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <SidebarToggleIcon collapsed={collapsed} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <button
          type="button"
          className={`sidebar-link ${isPolicies ? 'active' : ''}`}
          onClick={() => navigate('/')}
          title="Policies"
        >
          <PoliciesIcon />
          {!collapsed && <span>Policies</span>}
        </button>

        <button
          type="button"
          className={`sidebar-link ${isEligibility ? 'active' : ''}`}
          onClick={() => navigate('/eligibility')}
          title="Eligibility Diagnostic"
        >
          <EligibilityIcon />
          {!collapsed && <span>Eligibility</span>}
        </button>

        <button
          type="button"
          className={`sidebar-link ${isJobs ? 'active' : ''}`}
          onClick={() => navigate('/jobs')}
          title="Jobs"
        >
          <JobsIcon />
          {!collapsed && <span>Jobs</span>}
        </button>

        <button
          type="button"
          className={`sidebar-link ${isModels ? 'active' : ''}`}
          onClick={() => navigate('/models')}
          title={activeModel ? `Models (Main: ${activeModel.label})` : 'Models'}
        >
          <ModelIcon />
          {!collapsed && <span>Models</span>}
        </button>
      </nav>

      {!collapsed && activeModel && (
        <button
          type="button"
          className="sidebar-active-model"
          onClick={() => navigate('/models')}
          title={`Main model: ${activeModel.id}`}
        >
          <span className="sidebar-model-eyebrow">Main Model</span>
          <span className="sidebar-model-name">{activeModel.label}</span>
        </button>
      )}

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-user"
          onClick={onUserClick}
          title={`${username} (${role})`}
        >
          <span className="user-avatar">{initial}</span>
          {!collapsed && (
            <div className="sidebar-user-info">
              <span className="sidebar-user-name">{username}</span>
              <span className="sidebar-user-role">{role}</span>
            </div>
          )}
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
