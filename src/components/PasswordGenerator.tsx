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
import { RefreshIcon } from './Icons'
import { CopyButton } from './Rows'

interface PasswordGeneratorProps {
  onUse?: (password: string) => void
}

const TOGGLES: Array<{ key: keyof Omit<GeneratorOptions, 'length'>; label: string }> = [
  { key: 'uppercase', label: 'Capital letters' },
  { key: 'lowercase', label: 'Lowercase letters' },
  { key: 'numbers', label: 'Numbers' },
  { key: 'symbols', label: 'Symbols' },
]

export function PasswordGenerator({ onUse }: PasswordGeneratorProps) {
  const { clipboardAutoClear } = useVault()
  const { notify } = useToast()
  const [options, setOptions] = useState<GeneratorOptions>(DEFAULT_GENERATOR_OPTIONS)
  const [password, setPassword] = useState(() => generatePassword(DEFAULT_GENERATOR_OPTIONS))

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
      <div className="gen-out" style={{ marginTop: 4 }}>
        <span aria-live="polite">{password}</span>
        <button
          className="ibtn"
          type="button"
          onClick={() => regenerate(options)}
          aria-label="Generate again"
        >
          <RefreshIcon size={20} />
        </button>
        <CopyButton onCopy={() => void handleCopy()} label="Copy generated password" />
      </div>

      <div className={`strength-label--s${strength.score}`} id="meter" style={{ marginTop: 12 }}>
        <div className="meter" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <i key={i} className={i <= strength.score ? 'on' : ''} />
          ))}
        </div>
        <div className="cap">
          Strength: <strong>{strength.label}</strong>
        </div>
      </div>

      <div className="field">
        <label htmlFor="pwd-length">Length: {options.length}</label>
        <input
          id="pwd-length"
          className="range"
          type="range"
          min={8}
          max={40}
          value={options.length}
          onChange={(e) => updateOptions({ ...options, length: Number(e.target.value) })}
        />
      </div>

      <div className="group plain">
        {TOGGLES.map(({ key, label }) => (
          <div className="li" key={key}>
            <span className="grow">{label}</span>
            <button
              className="switch"
              type="button"
              role="switch"
              aria-checked={options[key]}
              aria-label={label}
              onClick={() => toggle(key)}
            >
              <i />
            </button>
          </div>
        ))}
      </div>

      <button
        className="btn btn--primary"
        style={{ marginTop: 16 }}
        type="button"
        onClick={() => (onUse ? onUse(password) : void handleCopy())}
      >
        {onUse ? 'Use this password' : 'Copy password'}
      </button>
      <p className="cap" style={{ marginTop: 12, marginLeft: 4 }}>
        Generated locally with crypto.getRandomValues(). Nothing is sent anywhere.
      </p>
    </div>
  )
}
