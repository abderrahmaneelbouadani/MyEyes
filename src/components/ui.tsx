import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { CheckIcon, SearchIcon } from './Icons'

/* ============================================================
   Reusable design-system primitives (MyEyes)
   Consistent spacing, radii, and tokens across every screen.
   ============================================================ */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  full?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  full = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = [
    'btn',
    `btn--${variant}`,
    size !== 'md' ? `btn--${size}` : '',
    full ? 'btn--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return <button type={type} className={classes} {...rest} />
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  action?: ReactNode
  trailing?: ReactNode
}

export function TextField({ label, action, trailing, className = '', id, ...rest }: TextFieldProps) {
  const input = (
    <div className="input-wrap">
      <input
        id={id}
        className={`input ${action ? 'input--with-action' : ''} ${className}`.trim()}
        {...rest}
      />
      {action && <div className="input-action">{action}</div>}
    </div>
  )
  if (!label) {
    return trailing ?? input
  }
  return (
    <div className="field">
      <div className="field-label-row">
        <label className="field-label" htmlFor={id}>{label}</label>
      </div>
      {input}
      {trailing}
    </div>
  )
}

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  ariaLabel: string
}

export function SearchBar({ value, onChange, placeholder, ariaLabel }: SearchBarProps) {
  return (
    <div className="search-bar">
      <SearchIcon size={18} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card-list ${className}`.trim()}>{children}</div>
}

interface ListItemProps {
  icon?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  className?: string
  ariaLabel?: string
}

export function ListItem({
  icon,
  title,
  subtitle,
  trailing,
  onClick,
  className = '',
  ariaLabel,
}: ListItemProps) {
  const content = (
    <>
      {icon}
      <span className="list-row-main">
        <span className="list-row-title">{title}</span>
        {subtitle && <span className="list-row-sub">{subtitle}</span>}
      </span>
      {trailing}
    </>
  )
  if (onClick) {
    return (
      <button
        type="button"
        className={`list-row ${className}`.trim()}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {content}
      </button>
    )
  }
  return <div className={`list-row ${className}`.trim()}>{content}</div>
}

interface CheckboxProps {
  checked: boolean
  onChange: () => void
  ariaLabel: string
  tone?: 'low' | 'medium' | 'high'
}

export function Checkbox({ checked, onChange, ariaLabel, tone = 'medium' }: CheckboxProps) {
  return (
    <button
      type="button"
      className={`task-check task-check--${tone} ${checked ? 'task-check--checked' : ''}`}
      onClick={onChange}
      aria-label={ariaLabel}
      aria-pressed={checked}
    >
      {checked && <CheckIcon size={14} strokeWidth={2.5} />}
    </button>
  )
}

interface CategoryChipsProps<T extends string> {
  items: readonly T[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  icons?: Partial<Record<T, ReactNode>>
}

export function CategoryChips<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  icons,
}: CategoryChipsProps<T>) {
  return (
    <div className="chips-scroll" role="group" aria-label={ariaLabel}>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className={`chip-chip ${value === item ? 'chip-chip--active' : ''}`}
          onClick={() => onChange(item)}
          aria-pressed={value === item}
        >
          {icons?.[item] && <span className="chip-chip__icon">{icons[item]}</span>}
          {item}
        </button>
      ))}
    </div>
  )
}

export function SectionHeading({
  title,
  action,
}: {
  title: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="section-head">
      <h2 className="section-title">{title}</h2>
      {action}
    </div>
  )
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
