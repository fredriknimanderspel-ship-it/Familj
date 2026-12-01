import { useEffect, useState } from 'react'
import { isoToDisplayDate, maskDateInput, parseDisplayDate } from '../lib/dates'

/**
 * Explicit YYYYMMDD date input (Swedish compact, e.g. 19900515).
 * Replaces the native <input type="date">, whose on-screen format follows
 * the browser locale and can silently swap day/month. `value`/`onChange`
 * use the unambiguous ISO form YYYY-MM-DD; invalid or incomplete input is
 * reported as '' so form validation catches it.
 */
export default function DateInput({
  value,
  onChange,
  className = '',
  required,
  autoFocus,
  id,
  placeholder = 'YYYYMMDD',
}: {
  value: string // YYYY-MM-DD
  onChange: (iso: string) => void
  className?: string
  required?: boolean
  autoFocus?: boolean
  id?: string
  placeholder?: string
}) {
  const [text, setText] = useState(() => isoToDisplayDate(value))
  const [touched, setTouched] = useState(false)
  const [focused, setFocused] = useState(false)

  // Sync from the external value only while not being typed in,
  // so we never wipe what the user is entering.
  useEffect(() => {
    if (!focused) setText(isoToDisplayDate(value))
  }, [value, focused])

  const iso = parseDisplayDate(text)
  const showError = touched && !focused && text !== '' && iso === null

  return (
    <input
      id={id}
      autoFocus={autoFocus}
      inputMode="numeric"
      placeholder={placeholder}
      value={text}
      required={required}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false)
        setTouched(true)
      }}
      onChange={(e) => {
        const masked = maskDateInput(e.target.value)
        setText(masked)
        const parsed = parseDisplayDate(masked)
        onChange(parsed ?? '')
      }}
      className={`${className} ${showError ? 'border-red-400/70 focus:border-red-400 focus:ring-red-400/20' : ''}`}
    />
  )
}
