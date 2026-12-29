import type { ReactNode } from 'react'

interface HeaderProps {
  title: string
  subtitle?: string
  action?: ReactNode
}

export function Header({ title, subtitle, action }: HeaderProps) {
  return (
    <header className="screen-header">
      <div className="screen-header-text">
        <h1 className="screen-title">{title}</h1>
        {subtitle && <p className="screen-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="screen-header-action">{action}</div>}
    </header>
  )
}
