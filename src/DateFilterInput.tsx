import { CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type DateFilterInputProps = {
  value: string
  onCommit: (value: string) => void
  min?: string
  max?: string
}

function formatDateDigits(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 4) return digits
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`
}

function isValidDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

export function DateFilterInput({ value, onCommit, min, max }: DateFilterInputProps) {
  const [draft, setDraft] = useState(value)
  const nativeInputRef = useRef<HTMLInputElement>(null)
  const invalid = draft.length === 10 && !isValidDate(draft)

  useEffect(() => {
    setDraft(value)
  }, [value])

  function commit(nextValue: string) {
    setDraft(nextValue)
    if (nextValue !== value) onCommit(nextValue)
  }

  return (
    <span className="date-filter-input">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="YYYY-MM-DD"
        aria-invalid={invalid || undefined}
        title={invalid ? '請輸入有效日期，例如 2026-12-26' : undefined}
        value={draft}
        onChange={(event) => {
          const nextValue = formatDateDigits(event.target.value)
          setDraft(nextValue)
          if (isValidDate(nextValue)) onCommit(nextValue)
        }}
        onBlur={() => {
          if (!draft) commit('')
          else if (isValidDate(draft)) commit(draft)
          else setDraft(value)
        }}
      />
      <button
        type="button"
        aria-label="開啟日期選擇器"
        title="開啟日期選擇器"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const nativeInput = nativeInputRef.current
          if (!nativeInput) return
          if (typeof nativeInput.showPicker === 'function') nativeInput.showPicker()
          else nativeInput.click()
        }}
      >
        <CalendarDays size={16} />
      </button>
      <input
        ref={nativeInputRef}
        className="date-filter-native"
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={isValidDate(draft) ? draft : ''}
        min={min || undefined}
        max={max || undefined}
        onChange={(event) => commit(event.target.value)}
      />
    </span>
  )
}
