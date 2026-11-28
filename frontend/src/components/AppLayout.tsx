import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  getModels,
  saveSelectedModel,
  type ModelConfig,
  type ModelOption,
} from '../api'
import type { Session } from '../session'
import { BackIcon } from './icons'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import UserModal from './UserModal'

/** Chrome shared by every authenticated route: collapsible left sidebar,
 *  brand topbar, user modal, and the session handed down via outlet context. */
function AppLayout({ user, onLogout }: Session) {
  const [showUserModal, setShowUserModal] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [models, setModels] = useState<ModelOption[]>([])
  const [selectedModel, setSelectedModel] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    let cancelled = false
    getModels()
      .then((config) => {
        if (cancelled) return
        setModels(config.models)
        setSelectedModel(config.default)
        saveSelectedModel(config.default)
      })
      .catch(() => {
        /* selector just won't render; runs fall back to the server default */
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleModelsChange = (config: ModelConfig) => {
    setModels(config.models)
    setSelectedModel(config.default)
    saveSelectedModel(config.default)
  }

  // A back control on every authenticated page except the home explorer
  const showBack = location.pathname !== '/'

  return (
    <div className="app-frame">
      <Sidebar
        username={user.username}
        role={user.role}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onUserClick={() => setShowUserModal(true)}
        models={models}
        selectedModel={selectedModel}
      />

      <div className="app-main">
        <Topbar />

        <div className="app-shell">
          {showUserModal && (
            <UserModal
              username={user.username}
              role={user.role}
              onClose={() => setShowUserModal(false)}
              onSignOut={onLogout}
            />
          )}

          {showBack && (
            <button type="button" className="back-link" onClick={() => navigate('/')}>
              <BackIcon />
              Back to home
            </button>
          )}

          <Outlet context={{ user, onLogout, onModelsChange: handleModelsChange } satisfies Session} />
        </div>
      </div>
    </div>
  )
}

export default AppLayout
