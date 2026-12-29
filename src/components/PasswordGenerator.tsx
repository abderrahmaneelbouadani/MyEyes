import { useState } from 'react'
import { copyToClipboard } from '../lib/clipboard'
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimatePasswordStrength,
  generatePassword,
  type GeneratorOptions,
} from '../lib/generator'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { CopyIcon, RefreshIcon, SparkleIcon } from './Icons'

interface PasswordGeneratorProps {
  onUse?: (password: string) => void
}

const TOGGLES: Array<{ key: keyof Omit<GeneratorOptions, 'length'>; label: string; hint: string }> = [
  { key: 'uppercase', label: 'Uppercase', hint: 'A–Z' },
  { key: 'lowercase', label: 'Lowercase', hint: 'a–z' },
  { key: 'numbers', label: 'Numbers', hint: '0–9' },
  { key: 'symbols', label: 'Symbols', hint: '!@#$%' },
]

export function PasswordGenerator({ onUse }: PasswordGeneratorProps) {
  const { clipboardAutoClear } = useVault()
  const { notify } = useToast()
  const [options, setOptions] = useState<GeneratorOptions>(DEFAULT_GENERATOR_OPTIONS)
  const [password, setPassword] = useState(() => generatePassword(DEFAULT_GENERATOR_OPTIONS))
  const [revealed, setRevealed] = useState(true)

  const regenerate = (opts: GeneratorOptions) => {
    try {
      setPassword(generatePassword(opts))
    } catch {
      notify('Enable at least one character type', 'warning')
    }
  }

  const updateOptions = (next: GeneratorOptions) => {
    setOptions(next)
    regenerate(next)
  }

  const strength = estimatePasswordStrength(password)

  const toggle = (key: keyof Omit<GeneratorOptions, 'length'>) => {
    updateOptions({ ...options, [key]: !options[key] })
  }

  const handleCopy = async () => {
    const result = await copyToClipboard(password, clipboardAutoClear)
    if (result.ok) {
      notify(
        result.clearScheduled
          ? 'Password copied · clipboard clears automatically in 20s (not guaranteed on iOS)'
          : 'Password copied to clipboard',
        'success',
      )
    } else {
      notify('Could not access clipboard', 'error')
    }
  }

  return (
    <div className="generator">
      <div className="generator-output">
        <div className="generator-password" aria-live="polite">
          {revealed ? password : '•'.repeat(password.length)}
        </div>
        <div className="generator-output-actions">
          <button
            className="icon-btn"
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? 'Hide generated password' : 'Show generated password'}
            title={revealed ? 'Hide' : 'Show'}
          >
            <span className="mini-label">{revealed ? 'Hide' : 'Show'}</span>
          </button>
          <button
            className="icon-btn"
            type="button"
            onClick={() => regenerate(options)}
            aria-label="Generate new password"
            title="Regenerate"
          >
            <RefreshIcon size={18} />
          </button>
          <button
            className="icon-btn"
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copy generated password"
            title="Copy"
          >
            <CopyIcon size={18} />
          </button>
        </div>
      </div>

      <div className="strength-row">
        <div className="strength-bars" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`strength-bar ${i <= strength.score ? `strength-bar--s${strength.score}` : ''}`}
            />
          ))}
        </div>
        <span className={`strength-label strength-label--s${strength.score}`}>
          {strength.label} · {strength.entropyBits} bits
        </span>
      </div>

      {onUse && (
        <button
          className="btn btn--primary btn--full"
          type="button"
          onClick={() => onUse(password)}
        >
          <SparkleIcon size={17} /> Use this password
        </button>
      )}

      <div className="generator-control">
        <div className="generator-control-head">
          <label htmlFor="pwd-length">Length</label>
          <div className="stepper">
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => updateOptions({ ...options, length: Math.max(4, options.length - 1) })}
              aria-label="Decrease length"
            >
              −
            </button>
            <span className="stepper-value">{options.length}</span>
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => updateOptions({ ...options, length: Math.min(128, options.length + 1) })}
              aria-label="Increase length"
            >
              +
            </button>
          </div>
        </div>
        <input
          id="pwd-length"
          className="range"
          type="range"
          min={4}
          max={64}
          value={options.length}
          onChange={(e) => updateOptions({ ...options, length: Number(e.target.value) })}
        />
      </div>

      <div className="toggle-grid">
        {TOGGLES.map(({ key, label, hint }) => (
          <label key={key} className="toggle-tile">
            <input
              type="checkbox"
              checked={options[key]}
              onChange={() => toggle(key)}
            />
            <span className="toggle-tile-text">
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </div>
      <p className="hint-text">
        Generated locally with <code>crypto.getRandomValues()</code>. Nothing is sent anywhere.
      </p>
    </div>
  )
}
