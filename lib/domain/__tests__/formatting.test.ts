import { describe, expect, test } from 'bun:test'
import {
  formatUnitPrice,
  formatYen,
  groupPurchaseHistoryByMonth,
  type PurchaseHistoryEntry,
  type PurchaseHistoryMonthGroup,
} from '../index'

function makeEntry(
  id: string,
  purchaseDate: string,
  overrides: Partial<PurchaseHistoryEntry> = {}
): PurchaseHistoryEntry {
  return {
    id,
    purchaseDate,
    categoryId: 'cat-1',
    categoryName: '食器洗剤',
    baseUnitLabel: '100ml',
    unitSuffix: 'ml',
    brandId: 'brand-1',
    formattedBrandName: 'キュキュット (詰替)',
    storeId: 'store-1',
    storeName: 'イオン',
    priceWithoutTax: 360,
    contentAmount: 900,
    unitAmount: 900,
    packCount: 1,
    formattedQuantity: '900ml',
    unitPrice: 40,
    ...overrides,
  }
}

describe('formatYen', () => {
  test('formats finite yen amounts with ja-JP thousands separators and ¥ prefix', () => {
    expect(formatYen(0)).toBe('¥0')
    expect(formatYen(-0)).toBe('¥0')
    expect(formatYen(360)).toBe('¥360')
    expect(formatYen(1280)).toBe('¥1,280')
    expect(formatYen(1234567)).toBe('¥1,234,567')
    expect(formatYen(40.5)).toBe('¥40.5')
  })

  test('formats negative and non-finite amounts safely', () => {
    expect(formatYen(-360)).toBe('-¥360')
    expect(formatYen(-1280)).toBe('-¥1,280')
    expect(formatYen(Number.NaN)).toBe('---')
    expect(formatYen(Number.POSITIVE_INFINITY)).toBe('---')
    expect(formatYen(Number.NEGATIVE_INFINITY)).toBe('---')
  })
})

describe('formatUnitPrice', () => {
  test('formats unit prices with ja-JP thousands separators without forcing decimals by default', () => {
    expect(formatUnitPrice(0)).toBe('0')
    expect(formatUnitPrice(-0)).toBe('0')
    expect(formatUnitPrice(40)).toBe('40')
    expect(formatUnitPrice(1280)).toBe('1,280')
    expect(formatUnitPrice(1280.5)).toBe('1,280.5')
    expect(formatUnitPrice(1234567.8)).toBe('1,234,567.8')
  })

  test('formats unit prices with fixed fraction digits when decimals is specified', () => {
    expect(formatUnitPrice(40, 1)).toBe('40.0')
    expect(formatUnitPrice(1280, 1)).toBe('1,280.0')
    expect(formatUnitPrice(1280.5, 1)).toBe('1,280.5')
    expect(formatUnitPrice(40.56, 1)).toBe('40.6')
    expect(formatUnitPrice(1280.5, 0)).toBe('1,281')
  })

  test('formats negative and non-finite amounts safely', () => {
    expect(formatUnitPrice(-1280.5, 1)).toBe('-1,280.5')
    expect(formatUnitPrice(Number.NaN)).toBe('---')
    expect(formatUnitPrice(Number.POSITIVE_INFINITY, 1)).toBe('---')
    expect(formatUnitPrice(Number.NEGATIVE_INFINITY)).toBe('---')
  })
})

describe('groupPurchaseHistoryByMonth', () => {
  test('returns an empty array for empty input', () => {
    expect(groupPurchaseHistoryByMonth([])).toEqual([])
  })

  test('groups valid YYYY-MM-DD entries by month with Japanese labels while preserving order', () => {
    const entries: readonly PurchaseHistoryEntry[] = [
      makeEntry('r1', '2026-03-10'),
      makeEntry('r2', '2026-03-01'),
      makeEntry('r3', '2026-02-28'),
      makeEntry('r4', '2025-12-15'),
      makeEntry('r5', '2025-12-01'),
    ]
    const snapshot = [...entries]

    const groups: readonly PurchaseHistoryMonthGroup[] =
      groupPurchaseHistoryByMonth(entries)

    expect(entries).toEqual(snapshot)
    expect(groups.map((g) => ({ key: g.key, label: g.label, ids: g.entries.map((e) => e.id) }))).toEqual([
      { key: '2026-03', label: '2026年3月', ids: ['r1', 'r2'] },
      { key: '2026-02', label: '2026年2月', ids: ['r3'] },
      { key: '2025-12', label: '2025年12月', ids: ['r4', 'r5'] },
    ])
  })

  test('groups invalid or unparseable dates under unknown / 日付不明', () => {
    const entries = [
      makeEntry('valid', '2026-01-05'),
      makeEntry('empty', ''),
      makeEntry('month-zero', '2026-00-10'),
      makeEntry('month-13', '2026-13-01'),
      makeEntry('invalid-day', '2026-02-31'),
      makeEntry('slash', '2026/03/01'),
      makeEntry('unpadded', '2026-3-1'),
      makeEntry('garbage', 'not-a-date'),
    ]

    const groups = groupPurchaseHistoryByMonth(entries)

    expect(groups.map((g) => ({ key: g.key, label: g.label, ids: g.entries.map((e) => e.id) }))).toEqual([
      { key: '2026-01', label: '2026年1月', ids: ['valid'] },
      {
        key: 'unknown',
        label: '日付不明',
        ids: ['empty', 'month-zero', 'month-13', 'invalid-day', 'slash', 'unpadded', 'garbage'],
      },
    ])
  })

  test('consolidates non-contiguous entries of the same month under first-seen group order', () => {
    const entries = [
      makeEntry('r1', '2026-03-10'),
      makeEntry('r2', '2026-02-20'),
      makeEntry('r3', '2026-03-02'),
    ]

    const groups = groupPurchaseHistoryByMonth(entries)

    expect(groups.map((g) => ({ key: g.key, ids: g.entries.map((e) => e.id) }))).toEqual([
      { key: '2026-03', ids: ['r1', 'r3'] },
      { key: '2026-02', ids: ['r2'] },
    ])
  })
})
