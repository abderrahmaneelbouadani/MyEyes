import type { ReactNode } from 'react'

interface HeaderProps {
  left?: ReactNode
  title?: string
  right?: ReactNode
}

export function Header({ left, title, right }: HeaderProps) {
  return (
    <header className="nav">
      <div className="side">{left}</div>
      <div className="title">{title}</div>
      <div className="side end">{right}</div>
    </header>
  )
}
