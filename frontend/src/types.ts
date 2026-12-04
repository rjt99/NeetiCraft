export interface AgentTier {
  id: string
  parallel: boolean
  agents: { key: string; name: string }[]
}

export interface StepState {
  name: string
  status: 'pending' | 'running' | 'done'
  seconds?: number
  tokens?: number
}
