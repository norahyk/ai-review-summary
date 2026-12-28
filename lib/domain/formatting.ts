import type { PurchaseHistoryEntry } from './price-book'

const DATE_STRING_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const UNKNOWN_MONTH_KEY = 'unknown'
const UNKNOWN_MONTH_LABEL = '日付不明'

export type PurchaseHistoryMonthGroup = {
  readonly key: string
  readonly label: string
  readonly entries: readonly PurchaseHistoryEntry[]
}

export function formatYen(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '---'
  }
  const normalized = Object.is(amount, -0) ? 0 : amount
  if (normalized < 0) {
    return `-¥${Math.abs(normalized).toLocaleString('ja-JP')}`
  }
  return `¥${normalized.toLocaleString('ja-JP')}`
}

function resolveMonthKeyAndLabel(purchaseDate: string): {
  readonly key: string
  readonly label: string
} {
  const match = DATE_STRING_REGEX.exec(purchaseDate)
  if (!match) {
    return { key: UNKNOWN_MONTH_KEY, label: UNKNOWN_MONTH_LABEL }
  }

  const yearStr = match[1]
  const monthStr = match[2]
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(match[3])

  if (month < 1 || month > 12) {
    return { key: UNKNOWN_MONTH_KEY, label: UNKNOWN_MONTH_LABEL }
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day))
  const isValidCalendarDate =
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day

  if (!isValidCalendarDate) {
    return { key: UNKNOWN_MONTH_KEY, label: UNKNOWN_MONTH_LABEL }
  }

  return {
    key: `${yearStr}-${monthStr}`,
    label: `${year}年${month}月`,
  }
}

export function groupPurchaseHistoryByMonth(
  entries: readonly PurchaseHistoryEntry[]
): readonly PurchaseHistoryMonthGroup[] {
  const groups = new Map<
    string,
    { key: string; label: string; entries: PurchaseHistoryEntry[] }
  >()

  for (const entry of entries) {
    const { key, label } = resolveMonthKeyAndLabel(entry.purchaseDate)
    const existing = groups.get(key)
    if (existing) {
      existing.entries.push(entry)
    } else {
      groups.set(key, { key, label, entries: [entry] })
    }
  }

  return Array.from(groups.values())
}
