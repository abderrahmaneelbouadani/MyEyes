import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <div className="orb">{icon}</div>
      <h2 className="t2">{title}</h2>
      <p className="sub">{description}</p>
      {action}
    </div>
  )
}
