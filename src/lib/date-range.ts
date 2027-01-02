import type { GalleryDatePreset } from '@/types'

const DATE_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Format a local Date as YYYY-MM-DD for `<input type="date">`. */
export function formatLocalDateInput(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseLocalDateParts(
  value: string,
): { year: number; month: number; day: number } | null {
  const match = DATE_INPUT_RE.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const probe = new Date(year, month - 1, day)
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

/** Local start-of-day (00:00:00.000) epoch milliseconds for a YYYY-MM-DD string. */
export function parseLocalDateStartMs(value: string): number | undefined {
  const parts = parseLocalDateParts(value)
  if (!parts) return undefined
  return new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    0,
    0,
    0,
    0,
  ).getTime()
}

/** Inclusive local end-of-day epoch milliseconds (next local day start minus 1 ms). */
export function parseLocalDateEndMs(value: string): number | undefined {
  const parts = parseLocalDateParts(value)
  if (!parts) return undefined
  return (
    new Date(parts.year, parts.month - 1, parts.day + 1, 0, 0, 0, 0).getTime() -
    1
  )
}

/** Resolve inclusive local YYYY-MM-DD bounds for a creation-date preset. */
export function getDatePresetRange(
  preset: GalleryDatePreset,
  now: Date = new Date(),
): { from: string; to: string } {
  if (preset === 'any' || preset === 'custom') {
    return { from: '', to: '' }
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const to = formatLocalDateInput(today)
  if (preset === 'today') {
    return { from: to, to }
  }
  const daysBack = preset === '7d' ? 6 : 29
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysBack,
  )
  return { from: formatLocalDateInput(start), to }
}

/** Return true when both dates are valid and the start date is after the end date. */
export function isDateRangeInverted(from: string, to: string): boolean {
  const fromMs = parseLocalDateStartMs(from)
  const toMs = parseLocalDateEndMs(to)
  return fromMs !== undefined && toMs !== undefined && fromMs > toMs
}
