import { describe, expect, it } from 'bun:test'
import {
  createPriceBook,
  formatQuantityDisplay,
  isComparisonMetric,
  isPackageTypeValue,
  type Brand,
  type HouseholdSnapshot,
  type Item,
  type PurchaseRecord,
  type StoreDef,
} from '../index'

const ITEMS: Item[] = [
  {
    id: 'cat-detergent',
    name: '食器洗剤',
    icon_name: 'Droplets',
    location: 'キッチン',
    base_unit_label: '100ml',
    base_unit_value: 100,
  },
  {
    id: 'cat-shampoo',
    name: 'シャンプー',
    icon_name: 'Sparkles',
    location: 'お風呂',
    base_unit_label: '100ml',
    base_unit_value: 100,
  },
  {
    id: 'cat-paper',
    name: 'キッチンペーパー',
    icon_name: 'Scroll',
    location: null,
    base_unit_label: '100カット',
    base_unit_value: 100,
  },
  {
    id: 'cat-custom',
    name: 'ペットシーツ',
    icon_name: null,
    location: 'リビング',
    base_unit_label: '1個',
    base_unit_value: 1,
  },
]

const BRANDS: Brand[] = [
  {
    id: 'brand-cucute-refill',
    item_id: 'cat-detergent',
    name: 'キュキュット',
    package_type: 'refill',
  },
  {
    id: 'brand-cucute-bottle',
    item_id: 'cat-detergent',
    name: 'キュキュット',
    package_type: 'bottle',
  },
  {
    id: 'brand-joy-box',
    item_id: 'cat-detergent',
    name: 'JOY',
    package_type: 'box',
  },
  {
    id: 'brand-paper-plain',
    item_id: 'cat-paper',
    name: 'スコッティ',
    package_type: null,
  },
]

const STORES: StoreDef[] = [
  { id: 'store-cosmos', name: 'コスモス' },
  { id: 'store-tsuruha', name: 'ツルハ' },
]

function makeSnapshot(overrides?: Partial<HouseholdSnapshot>): HouseholdSnapshot {
  return {
    items: ITEMS.map((i) => ({ ...i })),
    brands: BRANDS.map((b) => ({ ...b })),
    stores: STORES.map((s) => ({ ...s })),
    records: [],
    ...overrides,
  }
}

describe('domain type guards', () => {
  it('validates package types and comparison metrics', () => {
    expect(isPackageTypeValue('bottle')).toBe(true)
    expect(isPackageTypeValue('refill')).toBe(true)
    expect(isPackageTypeValue('box')).toBe(true)
    expect(isPackageTypeValue('bag')).toBe(false)
    expect(isPackageTypeValue(null)).toBe(false)

    expect(isComparisonMetric('LATEST')).toBe(true)
    expect(isComparisonMetric('AVG3')).toBe(true)
    expect(isComparisonMetric('MIN1Y')).toBe(true)
    expect(isComparisonMetric('AVG5')).toBe(false)
    expect(isComparisonMetric(undefined)).toBe(false)
  })
})

describe('PriceBook.listCategoryGroups', () => {
  it('groups categories in canonical order, normalizes missing location, appends custom locations, and omits empty groups', () => {
    const book = createPriceBook(makeSnapshot())
    const groups = book.listCategoryGroups()

    expect(groups.map((g) => g.location)).toEqual(['キッチン', 'お風呂', 'その他', 'リビング'])
    expect(groups[0].categories[0]).toMatchObject({
      id: 'cat-detergent',
      name: '食器洗剤',
      unitSuffix: 'ml',
    })
    expect(groups[2].categories[0]).toMatchObject({
      id: 'cat-paper',
      unitSuffix: 'カット',
    })
    expect(groups[3].categories[0]).toMatchObject({
      id: 'cat-custom',
      unitSuffix: '個',
    })
  })

  it('extracts unit suffix cleanly for decimal base unit labels', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [
          {
            id: 'cat-water',
            name: 'ミネラルウォーター',
            location: 'キッチン',
            base_unit_label: '1.5L',
            base_unit_value: 1.5,
          },
        ],
      })
    )
    expect(book.listCategoryGroups()[0].categories[0].unitSuffix).toBe('L')
  })
})

describe('PriceBook.listPurchaseHistory', () => {
  it('sorts descending by purchase_date without mutating caller arrays and preserves same-day tie order', () => {
    const records: PurchaseRecord[] = [
      {
        id: 'rec-old',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 200,
        content_amount: 400,
        unit_price: 50,
        purchase_date: '2026-01-10',
      },
      {
        id: 'rec-tie-newer',
        brand_id: 'brand-cucute-bottle',
        store_id: 'store-tsuruha',
        price_without_tax: 180,
        content_amount: 240,
        unit_price: 75,
        purchase_date: '2026-05-01',
      },
      {
        id: 'rec-tie-older',
        brand_id: 'brand-joy-box',
        store_id: 'store-deleted',
        price_without_tax: 300,
        content_amount: 600,
        unit_price: 50,
        purchase_date: '2026-05-01',
      },
    ]

    const originalOrder = records.map((r) => r.id)
    const book = createPriceBook(makeSnapshot({ records }))
    const history = book.listPurchaseHistory()

    // Caller array must remain untouched
    expect(records.map((r) => r.id)).toEqual(originalOrder)

    // Stable descending order
    expect(history.map((h) => h.id)).toEqual(['rec-tie-newer', 'rec-tie-older', 'rec-old'])
    expect(history[0]).toMatchObject({
      formattedBrandName: 'キュキュット (本体)',
      categoryName: '食器洗剤',
      unitSuffix: 'ml',
      storeName: 'ツルハ',
    })
    expect(history[1]).toMatchObject({
      formattedBrandName: 'JOY (箱)',
      storeName: null,
    })
    expect(history[2].formattedBrandName).toBe('キュキュット (詰替)')
  })
})

describe('PriceBook.searchBrands', () => {
  it('returns empty list for blank query and matches brand name, package label, and category name case-insensitively', () => {
    const records: PurchaseRecord[] = [
      {
        id: 'rec-free',
        brand_id: 'brand-joy-box',
        store_id: 'store-cosmos',
        price_without_tax: 0,
        content_amount: 500,
        unit_price: 0,
        purchase_date: '2026-10-01',
      },
      {
        id: 'rec-old',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 280,
        content_amount: 700,
        unit_price: 40,
        purchase_date: '2026-09-01',
      },
      {
        id: 'rec-new',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-tsuruha',
        price_without_tax: 245,
        content_amount: 700,
        unit_price: 35,
        purchase_date: '2026-11-15',
      },
    ]

    const book = createPriceBook(makeSnapshot({ records }))

    expect(book.searchBrands('')).toEqual([])
    expect(book.searchBrands('   ')).toEqual([])

    // Case-insensitive match + 0-yen unit price must NOT be treated as falsy null
    const joyHits = book.searchBrands('joy')
    expect(joyHits).toHaveLength(1)
    expect(joyHits[0]).toMatchObject({
      brandId: 'brand-joy-box',
      formattedBrandName: 'JOY (箱)',
      categoryName: '食器洗剤',
      baseUnitLabel: '100ml',
      latestUnitPrice: 0,
      latestPurchaseDate: '2026-10-01',
    })

    // Package label match
    const refillHits = book.searchBrands('詰替')
    expect(refillHits).toHaveLength(1)
    expect(refillHits[0]).toMatchObject({
      brandId: 'brand-cucute-refill',
      latestUnitPrice: 35,
      latestPurchaseDate: '2026-11-15',
    })

    // Category name match (includes brand without history)
    const paperHits = book.searchBrands('キッチンペーパー')
    expect(paperHits).toHaveLength(1)
    expect(paperHits[0]).toMatchObject({
      brandId: 'brand-paper-plain',
      formattedBrandName: 'スコッティ',
      baseUnitLabel: '100カット',
      latestUnitPrice: null,
      latestPurchaseDate: null,
    })
  })
})

describe('PriceBook.getCategoryWorkspace', () => {
  it('returns null when category does not exist', () => {
    const book = createPriceBook(makeSnapshot())
    expect(book.getCategoryWorkspace('unknown-id')).toBeNull()
  })

  it('computes category-wide and brand-scoped benchmarks, suggested amounts, and local record defaults', () => {
    const records: PurchaseRecord[] = [
      {
        id: 'r1',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 280,
        content_amount: 700,
        unit_price: 40,
        purchase_date: '2026-12-01',
      },
      {
        id: 'r2',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-tsuruha',
        price_without_tax: 150,
        content_amount: 500,
        unit_price: 30,
        purchase_date: '2026-06-01',
      },
      {
        id: 'r3',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 210,
        content_amount: 700,
        unit_price: 30,
        purchase_date: '2026-03-01',
      },
      {
        id: 'r-other-brand',
        brand_id: 'brand-joy-box',
        store_id: 'store-deleted',
        price_without_tax: 120,
        content_amount: 500,
        unit_price: 24,
        purchase_date: '2026-12-20',
      },
    ]

    const book = createPriceBook(makeSnapshot({ records }))
    // Local time 00:30 on 2026-12-27 (in JST this is 2026-12-26 in UTC — must still yield 2026-12-27)
    const localNow = new Date(2026, 11, 27, 0, 30, 0)

    const catWs = book.getCategoryWorkspace('cat-detergent', { now: localNow })!
    expect(catWs.benchmarkScope).toBe('category')
    expect(catWs.benchmarks.latest?.recordId).toBe('r-other-brand')
    expect(catWs.benchmarks.lowest?.recordId).toBe('r-other-brand')
    expect(catWs.suggestedAmounts).toEqual([])
    // r-other-brand points to deleted store, so defaultStoreId falls back to newest record with valid store (r1 -> store-cosmos)
    expect(catWs.recordDefaults).toEqual({
      storeId: 'store-cosmos',
      purchaseDate: '2026-12-27',
    })

    const brandWs = book.getCategoryWorkspace('cat-detergent', {
      brandId: 'brand-cucute-refill',
      brandQuery: '詰替',
      now: localNow,
    })!
    expect(brandWs.benchmarkScope).toBe('brand')
    expect(brandWs.filteredBrands.map((b) => b.id)).toEqual(['brand-cucute-refill'])
    // Deduplicated newest-first content_amounts
    expect(brandWs.suggestedAmounts).toEqual([700, 500])
    // Tie on lowest unit_price (r2 and r3 both 30) picks newer record r2
    expect(brandWs.benchmarks.lowest?.recordId).toBe('r2')
    expect(brandWs.benchmarks.avg3).toEqual({
      unitPrice: (40 + 30 + 30) / 3,
      sampleCount: 3,
    })
  })
})

describe('PriceBook.evaluatePurchase', () => {
  it('returns validation errors for invalid inputs or mismatched references', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [
          ...ITEMS,
          {
            id: 'cat-bad-unit',
            name: '不正カテゴリ',
            base_unit_label: '0ml',
            base_unit_value: 0,
          },
        ],
        brands: [
          ...BRANDS,
          { id: 'brand-bad-unit', item_id: 'cat-bad-unit', name: 'Bad' },
        ],
      })
    )

    expect(
      book.evaluatePurchase({
        itemId: 'missing',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'category_not_found' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'missing',
        priceWithoutTax: 100,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'brand_not_found' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-paper',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'brand_category_mismatch' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-bad-unit',
        brandId: 'brand-bad-unit',
        priceWithoutTax: 100,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'invalid_base_unit_value' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: -1,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'invalid_price' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: Number.NaN,
        contentAmount: 300,
      })
    ).toEqual({ ok: false, reason: 'invalid_price' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 0,
        contentAmount: 0,
      })
    ).toEqual({ ok: false, reason: 'invalid_content_amount' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100_000_001,
        contentAmount: 100,
      })
    ).toEqual({ ok: false, reason: 'invalid_price' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100,
        contentAmount: 100_000_001,
      })
    ).toEqual({ ok: false, reason: 'invalid_content_amount' })

    // Calculated/rounded unit price exceeds Firestore upper bound (100_000_000)
    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100_000_000,
        contentAmount: 1,
      })
    ).toEqual({ ok: false, reason: 'invalid_unit_price' })

    // Boundary: price 100_000_000, amount 100, baseUnitValue 100 -> unitPrice 100_000_000 (allowed)
    const boundaryEval = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 100_000_000,
      contentAmount: 100,
    })
    expect(boundaryEval.ok).toBe(true)
    if (boundaryEval.ok) {
      expect(boundaryEval.verdict.roundedUnitPrice).toBe(100_000_000)
    }
  })

  it('returns first_record when brand has no prior records (even if category has other brands)', () => {
    const book = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r-other',
            brand_id: 'brand-joy-box',
            store_id: 'store-cosmos',
            price_without_tax: 200,
            content_amount: 500,
            unit_price: 40,
            purchase_date: '2026-12-01',
          },
        ],
      })
    )

    const res = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 198,
      contentAmount: 770,
      metric: 'LATEST',
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.verdict.status).toBe('first_record')
    expect(res.verdict.roundedUnitPrice).toBe(25.7)
  })

  it('evaluates LATEST thresholds at ±0.5 yen and attaches referenceStore', () => {
    const book = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r-latest',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-tsuruha',
            price_without_tax: 500,
            content_amount: 1000,
            unit_price: 50,
            purchase_date: '2026-12-10',
          },
        ],
      })
    )

    // totalDiff = +0.5 -> cheaper
    const cheaper = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 499.5,
      contentAmount: 1000,
      metric: 'LATEST',
    })
    expect(cheaper.ok && cheaper.verdict.status === 'cheaper').toBe(true)
    if (cheaper.ok && cheaper.verdict.status !== 'first_record') {
      expect(cheaper.verdict.totalDiff).toBeCloseTo(0.5, 5)
      expect(cheaper.verdict.referenceStore).toEqual({ id: 'store-tsuruha', name: 'ツルハ' })
    }

    // totalDiff = +0.49 -> same
    const sameHigh = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 499.51,
      contentAmount: 1000,
      metric: 'LATEST',
    })
    expect(sameHigh.ok && sameHigh.verdict.status === 'same').toBe(true)

    // totalDiff = -0.49 -> same
    const sameLow = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 500.49,
      contentAmount: 1000,
      metric: 'LATEST',
    })
    expect(sameLow.ok && sameLow.verdict.status === 'same').toBe(true)

    // totalDiff = -0.5 -> more_expensive
    const expensive = book.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 500.5,
      contentAmount: 1000,
      metric: 'LATEST',
    })
    expect(expensive.ok && expensive.verdict.status === 'more_expensive').toBe(true)
    if (expensive.ok && expensive.verdict.status !== 'first_record') {
      expect(expensive.verdict.referenceStore).toEqual({ id: 'store-tsuruha', name: 'ツルハ' })
    }
  })

  it('evaluates AVG3 with 1..3 records, ignores 4th older record, and returns referenceStore: null', () => {
    // 2 records case
    const book2 = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r1',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 400,
            content_amount: 1000,
            unit_price: 40,
            purchase_date: '2026-12-02',
          },
          {
            id: 'r2',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-tsuruha',
            price_without_tax: 600,
            content_amount: 1000,
            unit_price: 60,
            purchase_date: '2026-12-01',
          },
        ],
      })
    )

    const res2 = book2.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 450,
      contentAmount: 1000,
      metric: 'AVG3',
    })
    expect(res2.ok).toBe(true)
    if (res2.ok && res2.verdict.status !== 'first_record') {
      expect(res2.verdict.status).toBe('cheaper')
      expect(res2.verdict.referenceUnitPrice).toBe(50)
      expect(res2.verdict.sampleCount).toBe(2)
      expect(res2.verdict.referenceStore).toBeNull()
    }

    // 4 records case (oldest unit_price: 100 must be ignored)
    const book4 = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r1',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 300,
            content_amount: 1000,
            unit_price: 30,
            purchase_date: '2026-12-04',
          },
          {
            id: 'r2',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 400,
            content_amount: 1000,
            unit_price: 40,
            purchase_date: '2026-12-03',
          },
          {
            id: 'r3',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 500,
            content_amount: 1000,
            unit_price: 50,
            purchase_date: '2026-12-02',
          },
          {
            id: 'r4-ignored',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 1000,
            content_amount: 1000,
            unit_price: 100,
            purchase_date: '2026-12-01',
          },
        ],
      })
    )

    const res4 = book4.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 400,
      contentAmount: 1000,
      metric: 'AVG3',
    })
    expect(res4.ok).toBe(true)
    if (res4.ok && res4.verdict.status !== 'first_record') {
      expect(res4.verdict.status).toBe('same')
      expect(res4.verdict.referenceUnitPrice).toBe(40)
      expect(res4.verdict.sampleCount).toBe(3)
      expect(res4.verdict.referenceStore).toBeNull()
    }
  })

  it('evaluates MIN1Y with exact 365-day boundary and falls back to all-time lowest with flag when older than 365 days', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0) // 2026-12-27; 365 days ago is 2025-12-27

    const bookInWindow = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r-366-days-old-cheaper',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 200,
            content_amount: 1000,
            unit_price: 20,
            purchase_date: '2025-12-26',
          },
          {
            id: 'r-365-days-exact',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-tsuruha',
            price_without_tax: 350,
            content_amount: 1000,
            unit_price: 35,
            purchase_date: '2025-12-27',
          },
          {
            id: 'r-recent',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 450,
            content_amount: 1000,
            unit_price: 45,
            purchase_date: '2026-11-01',
          },
        ],
      })
    )

    const inWindow = bookInWindow.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 400,
      contentAmount: 1000,
      metric: 'MIN1Y',
      now,
    })
    expect(inWindow.ok).toBe(true)
    if (inWindow.ok && inWindow.verdict.status !== 'first_record') {
      expect(inWindow.verdict.status).toBe('more_expensive')
      expect(inWindow.verdict.referenceUnitPrice).toBe(35)
      expect(inWindow.verdict.usedAllTimeFallback).toBe(false)
      expect(inWindow.verdict.referenceStore).toEqual({ id: 'store-tsuruha', name: 'ツルハ' })
    }

    // All records older than 365 days -> fallback to all-time lowest
    const bookFallback = createPriceBook(
      makeSnapshot({
        records: [
          {
            id: 'r-old-high',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-cosmos',
            price_without_tax: 500,
            content_amount: 1000,
            unit_price: 50,
            purchase_date: '2025-12-26',
          },
          {
            id: 'r-old-low',
            brand_id: 'brand-cucute-refill',
            store_id: 'store-tsuruha',
            price_without_tax: 250,
            content_amount: 1000,
            unit_price: 25,
            purchase_date: '2025-06-01',
          },
        ],
      })
    )

    const fallback = bookFallback.evaluatePurchase({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      priceWithoutTax: 300,
      contentAmount: 1000,
      metric: 'MIN1Y',
      now,
    })
    expect(fallback.ok).toBe(true)
    if (fallback.ok && fallback.verdict.status !== 'first_record') {
      expect(fallback.verdict.status).toBe('more_expensive')
      expect(fallback.verdict.referenceUnitPrice).toBe(25)
      expect(fallback.verdict.usedAllTimeFallback).toBe(true)
      expect(fallback.verdict.referenceStore).toEqual({ id: 'store-tsuruha', name: 'ツルハ' })
      expect(fallback.verdict.subMetrics.min1y?.usedAllTimeFallback).toBe(true)
    }
  })
})

describe('PriceBook.buildPurchaseRecord', () => {
  it('builds a rounded NewPurchaseRecordInput and validates store and calendar date', () => {
    const book = createPriceBook(makeSnapshot())

    const ok = book.buildPurchaseRecord({
      itemId: 'cat-detergent',
      brandId: 'brand-cucute-refill',
      storeId: 'store-cosmos',
      priceWithoutTax: 198,
      contentAmount: 770,
      purchaseDate: '2026-12-27',
    })
    expect(ok).toEqual({
      ok: true,
      record: {
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 198,
        content_amount: 770,
        unit_amount: 770,
        pack_count: 1,
        unit_price: 25.7,
        purchase_date: '2026-12-27',
      },
    })

    // Reject unknown store
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'missing-store',
        priceWithoutTax: 198,
        contentAmount: 770,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({ ok: false, reason: 'store_not_found' })

    // Reject invalid calendar date (Feb 30)
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 198,
        contentAmount: 770,
        purchaseDate: '2026-02-30',
      })
    ).toEqual({ ok: false, reason: 'invalid_purchase_date' })

    // Reject malformed date
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 198,
        contentAmount: 770,
        purchaseDate: '2026/12/27',
      })
    ).toEqual({ ok: false, reason: 'invalid_purchase_date' })

    // Reject upper-bound violations matching firestore.rules
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 100_000_001,
        contentAmount: 100,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({ ok: false, reason: 'invalid_price' })

    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 100,
        contentAmount: 100_000_001,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({ ok: false, reason: 'invalid_content_amount' })

    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 100_000_000,
        contentAmount: 1,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({ ok: false, reason: 'invalid_unit_price' })
  })

  it('enforces firestore.rules upper bound of 100_000_000 on price, content amount, and unit price', () => {
    const book = createPriceBook(makeSnapshot())

    // Boundary values at exactly 100_000_000 succeed
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 100_000_000,
        contentAmount: 100_000_000,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({
      ok: true,
      record: {
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        price_without_tax: 100_000_000,
        content_amount: 100_000_000,
        unit_amount: 100_000_000,
        pack_count: 1,
        unit_price: 100,
        purchase_date: '2026-12-27',
      },
    })

    // price_without_tax > 100_000_000
    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100_000_001,
        contentAmount: 100,
      })
    ).toEqual({ ok: false, reason: 'invalid_price' })

    // content_amount > 100_000_000
    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 100,
        contentAmount: 100_000_001,
      })
    ).toEqual({ ok: false, reason: 'invalid_content_amount' })

    // unit_price > 100_000_000 (price=10_000_000, content=1, baseUnit=100 -> unit_price=1_000_000_000)
    expect(
      book.buildPurchaseRecord({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        priceWithoutTax: 10_000_000,
        contentAmount: 1,
        purchaseDate: '2026-12-27',
      })
    ).toEqual({ ok: false, reason: 'invalid_unit_price' })

    expect(
      book.evaluatePurchase({
        itemId: 'cat-detergent',
        brandId: 'brand-cucute-refill',
        priceWithoutTax: 10_000_000,
        contentAmount: 1,
      })
    ).toEqual({ ok: false, reason: 'invalid_unit_price' })
  })

  it('normalizes pack breakdown fields on buildPurchaseRecord (defaulting packCount to 1)', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [
          ...ITEMS,
          {
            id: 'cat-tp',
            name: 'トイレットペーパー（ダブル）',
            location: 'トイレ',
            base_unit_label: '100m',
            base_unit_value: 100,
            pack_input_enabled: true,
            pack_unit_label: 'ロール',
          },
        ],
        brands: [
          ...BRANDS,
          { id: 'brand-nepia', item_id: 'cat-tp', name: 'ネピア' },
        ],
      })
    )

    const packRes = book.buildPurchaseRecord({
      itemId: 'cat-tp',
      brandId: 'brand-nepia',
      storeId: 'store-cosmos',
      priceWithoutTax: 450,
      unitAmount: 37.5,
      packCount: 8,
      purchaseDate: '2026-12-27',
    })
    expect(packRes).toEqual({
      ok: true,
      record: {
        brand_id: 'brand-nepia',
        store_id: 'store-cosmos',
        price_without_tax: 450,
        content_amount: 300,
        unit_amount: 37.5,
        pack_count: 8,
        unit_price: 150,
        purchase_date: '2026-12-27',
      },
    })

    // Single-unit fallback via contentAmount without unitAmount/packCount
    const singleRes = book.buildPurchaseRecord({
      itemId: 'cat-paper',
      brandId: 'brand-paper-plain',
      storeId: 'store-tsuruha',
      priceWithoutTax: 198,
      contentAmount: 150,
      purchaseDate: '2026-12-27',
    })
    expect(singleRes).toEqual({
      ok: true,
      record: {
        brand_id: 'brand-paper-plain',
        store_id: 'store-tsuruha',
        price_without_tax: 198,
        content_amount: 150,
        unit_amount: 150,
        pack_count: 1,
        unit_price: 132,
        purchase_date: '2026-12-27',
      },
    })
  })
})

describe('PriceBook.getPurchaseRecordEditWorkspace', () => {
  it('returns null when record does not exist', () => {
    const book = createPriceBook(makeSnapshot())
    expect(book.getPurchaseRecordEditWorkspace('missing-record')).toBeNull()
  })

  it('returns category, same-category formatted brands, all stores, and initialDraft for a valid record', () => {
    const record: PurchaseRecord = {
      id: 'rec-1',
      brand_id: 'brand-cucute-refill',
      store_id: 'store-cosmos',
      price_without_tax: 280,
      content_amount: 700,
      unit_price: 40,
      purchase_date: '2026-12-10',
    }
    const book = createPriceBook(makeSnapshot({ records: [record] }))
    const ws = book.getPurchaseRecordEditWorkspace('rec-1')

    expect(ws).not.toBeNull()
    if (!ws) return
    expect(ws.record).toEqual(record)
    expect(ws.category).toMatchObject({
      id: 'cat-detergent',
      name: '食器洗剤',
      baseUnitLabel: '100ml',
      baseUnitValue: 100,
      unitSuffix: 'ml',
    })
    expect(ws.isReferenceMissing).toBe(false)
    expect(ws.isStoreMissing).toBe(false)
    // Same-category brands only (with package type display names)
    expect(ws.brands.map((b) => ({ id: b.id, displayName: b.displayName }))).toEqual([
      { id: 'brand-cucute-refill', displayName: 'キュキュット (詰替)' },
      { id: 'brand-cucute-bottle', displayName: 'キュキュット (本体)' },
      { id: 'brand-joy-box', displayName: 'JOY (箱)' },
    ])
    expect(ws.stores).toEqual(STORES)
    expect(ws.initialDraft).toEqual({
      brandId: 'brand-cucute-refill',
      storeId: 'store-cosmos',
      purchaseDate: '2026-12-10',
      priceWithoutTax: '280',
      contentAmount: '700',
    })
  })

  it('flags missing brand or category reference with empty brands list without crashing', () => {
    const orphanBrandRecord: PurchaseRecord = {
      id: 'rec-orphan-brand',
      brand_id: 'deleted-brand',
      store_id: 'store-cosmos',
      price_without_tax: 200,
      content_amount: 500,
      unit_price: 40,
      purchase_date: '2026-11-01',
    }
    const orphanCategoryRecord: PurchaseRecord = {
      id: 'rec-orphan-category',
      brand_id: 'brand-orphan-cat',
      store_id: 'store-cosmos',
      price_without_tax: 300,
      content_amount: 600,
      unit_price: 50,
      purchase_date: '2026-11-02',
    }
    const book = createPriceBook(
      makeSnapshot({
        brands: [
          ...BRANDS,
          { id: 'brand-orphan-cat', item_id: 'deleted-category', name: '迷子ブランド', package_type: 'bottle' },
        ],
        records: [orphanBrandRecord, orphanCategoryRecord],
      })
    )

    const ws1 = book.getPurchaseRecordEditWorkspace('rec-orphan-brand')!
    expect(ws1.isReferenceMissing).toBe(true)
    expect(ws1.isStoreMissing).toBe(false)
    expect(ws1.category).toBeNull()
    expect(ws1.brands).toEqual([])
    expect(ws1.stores).toEqual(STORES)

    const ws2 = book.getPurchaseRecordEditWorkspace('rec-orphan-category')!
    expect(ws2.isReferenceMissing).toBe(true)
    expect(ws2.isStoreMissing).toBe(false)
    expect(ws2.category).toBeNull()
    expect(ws2.brands).toEqual([])
  })

  it('flags missing store while preserving category, same-category brands, and resetting initialDraft.storeId', () => {
    const record: PurchaseRecord = {
      id: 'rec-missing-store',
      brand_id: 'brand-cucute-refill',
      store_id: 'deleted-store',
      price_without_tax: 280,
      content_amount: 700,
      unit_price: 40,
      purchase_date: '2026-12-10',
    }
    const book = createPriceBook(makeSnapshot({ records: [record] }))
    const ws = book.getPurchaseRecordEditWorkspace('rec-missing-store')!

    expect(ws.isReferenceMissing).toBe(false)
    expect(ws.isStoreMissing).toBe(true)
    expect(ws.category?.id).toBe('cat-detergent')
    expect(ws.brands).toHaveLength(3)
    expect(ws.stores).toEqual(STORES)
    expect(ws.initialDraft.storeId).toBe('')
  })
})

describe('PriceBook.evaluatePurchaseRecordEdit', () => {
  const baseRecord: PurchaseRecord = {
    id: 'rec-1',
    brand_id: 'brand-cucute-refill',
    store_id: 'store-cosmos',
    price_without_tax: 280,
    content_amount: 700,
    unit_price: 40,
    purchase_date: '2026-12-10',
  }

  it('returns null when record does not exist', () => {
    const book = createPriceBook(makeSnapshot({ records: [baseRecord] }))
    expect(
      book.evaluatePurchaseRecordEdit('missing-id', {
        brandId: 'brand-cucute-refill',
        storeId: 'store-cosmos',
        purchaseDate: '2026-12-10',
        priceWithoutTax: '280',
        contentAmount: '700',
      })
    ).toBeNull()
  })

  it('disables saving when unchanged, enables saving on valid edits with rounded previewUnitPrice and patch, and disables again if reverted', () => {
    const book = createPriceBook(makeSnapshot({ records: [baseRecord] }))
    const ws = book.getPurchaseRecordEditWorkspace('rec-1')!

    // Unchanged initialDraft: valid (validationError is null), preview computed, cannot save
    const unchanged = book.evaluatePurchaseRecordEdit('rec-1', ws.initialDraft)!
    expect(unchanged).toEqual({
      hasChanges: false,
      previewUnitPrice: 40,
      canSave: false,
      validationError: null,
      patch: null,
    })

    // Valid edit changing brand (same category), store, date, price, and content amount
    const edited = book.evaluatePurchaseRecordEdit('rec-1', {
      brandId: 'brand-cucute-bottle',
      storeId: 'store-tsuruha',
      purchaseDate: '2026-12-15',
      priceWithoutTax: '198',
      contentAmount: '770',
    })!
    expect(edited).toEqual({
      hasChanges: true,
      previewUnitPrice: 25.7,
      canSave: true,
      validationError: null,
      patch: {
        brand_id: 'brand-cucute-bottle',
        store_id: 'store-tsuruha',
        purchase_date: '2026-12-15',
        price_without_tax: 198,
        content_amount: 770,
        unit_price: 25.7,
      },
    })

    // Equivalent numeric representation ("280.0", "700.0") is not a change
    const equivalent = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '280.0',
      contentAmount: '700.0',
    })!
    expect(equivalent.hasChanges).toBe(false)
    expect(equivalent.canSave).toBe(false)
    expect(equivalent.patch).toBeNull()

    // 0 yen price (including -0 input) is valid and normalized to +0
    const zeroPrice = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '-0',
    })!
    expect(zeroPrice).toEqual({
      hasChanges: true,
      previewUnitPrice: 0,
      canSave: true,
      validationError: null,
      patch: {
        brand_id: 'brand-cucute-refill',
        store_id: 'store-cosmos',
        purchase_date: '2026-12-10',
        price_without_tax: 0,
        content_amount: 700,
        unit_price: 0,
      },
    })
    expect(Object.is(zeroPrice.patch?.price_without_tax, -0)).toBe(false)
  })

  it('rejects cross-category brand, missing/invalid store, invalid calendar date, and out-of-range numeric inputs with Japanese GLOSSARY messages', () => {
    const book = createPriceBook(makeSnapshot({ records: [baseRecord] }))
    const ws = book.getPurchaseRecordEditWorkspace('rec-1')!

    // Brand from another category (cat-paper)
    const crossCat = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      brandId: 'brand-paper-plain',
    })!
    expect(crossCat.canSave).toBe(false)
    expect(crossCat.patch).toBeNull()
    expect(crossCat.validationError).toContain('ブランド')

    // Unknown store
    const unknownStore = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      storeId: 'missing-store',
    })!
    expect(unknownStore.canSave).toBe(false)
    expect(unknownStore.validationError).toContain('店舗')

    // Invalid calendar date (Feb 30)
    const badDate = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      purchaseDate: '2026-02-30',
    })!
    expect(badDate.canSave).toBe(false)
    expect(badDate.validationError).not.toBeNull()

    // Empty / negative / > 100M price
    const emptyPrice = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '',
    })!
    expect(emptyPrice.canSave).toBe(false)
    expect(emptyPrice.previewUnitPrice).toBeNull()
    expect(emptyPrice.validationError).not.toBeNull()

    const negPrice = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '-10',
    })!
    expect(negPrice.canSave).toBe(false)
    expect(negPrice.previewUnitPrice).toBeNull()

    const hugePrice = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '100000001',
    })!
    expect(hugePrice.canSave).toBe(false)
    expect(hugePrice.previewUnitPrice).toBeNull()

    // 0 / negative / > 100M contentAmount
    const zeroAmount = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      contentAmount: '0',
    })!
    expect(zeroAmount.canSave).toBe(false)
    expect(zeroAmount.previewUnitPrice).toBeNull()
    expect(zeroAmount.validationError).toContain('総内容量')

    const hugeAmount = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      contentAmount: '100000001',
    })!
    expect(hugeAmount.canSave).toBe(false)
    expect(hugeAmount.previewUnitPrice).toBeNull()
    expect(hugeAmount.validationError).toContain('総内容量')

    // Unit price overflow (> 100_000_000) while price and amount individually are <= 100_000_000
    const unitOverflow = book.evaluatePurchaseRecordEdit('rec-1', {
      ...ws.initialDraft,
      priceWithoutTax: '100000000',
      contentAmount: '1',
    })!
    expect(unitOverflow.canSave).toBe(false)
    expect(unitOverflow.patch).toBeNull()
    expect(unitOverflow.previewUnitPrice).toBe(10_000_000_000)
    expect(unitOverflow.validationError).toContain('単価')
  })

  it('blocks saving when brand or category reference is missing, and allows saving when missing store is re-selected', () => {
    const missingRefRecord: PurchaseRecord = {
      id: 'rec-missing-ref',
      brand_id: 'deleted-brand',
      store_id: 'store-cosmos',
      price_without_tax: 280,
      content_amount: 700,
      unit_price: 40,
      purchase_date: '2026-12-10',
    }
    const missingStoreRecord: PurchaseRecord = {
      id: 'rec-missing-store',
      brand_id: 'brand-cucute-refill',
      store_id: 'deleted-store',
      price_without_tax: 280,
      content_amount: 700,
      unit_price: 40,
      purchase_date: '2026-12-10',
    }
    const book = createPriceBook(makeSnapshot({ records: [missingRefRecord, missingStoreRecord] }))

    // Missing brand/category -> cannot save even if user supplies another brandId
    const wsRef = book.getPurchaseRecordEditWorkspace('rec-missing-ref')!
    const evalRef = book.evaluatePurchaseRecordEdit('rec-missing-ref', {
      ...wsRef.initialDraft,
      brandId: 'brand-cucute-refill',
    })!
    expect(evalRef.canSave).toBe(false)
    expect(evalRef.previewUnitPrice).toBeNull()
    expect(evalRef.patch).toBeNull()
    expect(evalRef.validationError).toContain('ブランド')
    expect(evalRef.validationError).toContain('カテゴリ')

    // Missing store -> initialDraft cannot save (store missing), but selecting a valid store enables saving
    const wsStore = book.getPurchaseRecordEditWorkspace('rec-missing-store')!
    const evalStoreInitial = book.evaluatePurchaseRecordEdit(
      'rec-missing-store',
      wsStore.initialDraft
    )!
    expect(evalStoreInitial.hasChanges).toBe(false)
    expect(evalStoreInitial.canSave).toBe(false)
    expect(evalStoreInitial.previewUnitPrice).toBe(40)
    expect(evalStoreInitial.validationError).toContain('店舗')

    const evalStoreFixed = book.evaluatePurchaseRecordEdit('rec-missing-store', {
      ...wsStore.initialDraft,
      storeId: 'store-tsuruha',
    })!
    expect(evalStoreFixed).toEqual({
      hasChanges: true,
      previewUnitPrice: 40,
      canSave: true,
      validationError: null,
      patch: {
        brand_id: 'brand-cucute-refill',
        store_id: 'store-tsuruha',
        purchase_date: '2026-12-10',
        price_without_tax: 280,
        content_amount: 700,
        unit_price: 40,
      },
    })
  })

  it('preserves pack breakdown when content_amount is unchanged and clears it when content_amount changes', () => {
    const tpItem: Item = {
      id: 'cat-tp',
      name: 'トイレットペーパー（ダブル）',
      location: 'トイレ',
      base_unit_label: '100m',
      base_unit_value: 100,
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    }
    const tpBrands: Brand[] = [
      { id: 'brand-nepia', item_id: 'cat-tp', name: 'ネピア' },
      { id: 'brand-elleair', item_id: 'cat-tp', name: 'エリエール' },
    ]
    const packRecord: PurchaseRecord = {
      id: 'rec-tp-pack',
      brand_id: 'brand-nepia',
      store_id: 'store-cosmos',
      price_without_tax: 300,
      content_amount: 300,
      unit_amount: 25,
      pack_count: 12,
      unit_price: 100,
      purchase_date: '2026-12-10',
    }

    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, ...ITEMS],
        brands: [...tpBrands, ...BRANDS],
        records: [packRecord],
      })
    )
    const ws = book.getPurchaseRecordEditWorkspace('rec-tp-pack')!

    // Editing price, store, date, and brand while leaving content_amount unchanged preserves unit_amount & pack_count
    const preserveRes = book.evaluatePurchaseRecordEdit('rec-tp-pack', {
      brandId: 'brand-elleair',
      storeId: 'store-tsuruha',
      purchaseDate: '2026-12-12',
      priceWithoutTax: '270',
      contentAmount: '300.0',
    })!
    expect(preserveRes).toEqual({
      hasChanges: true,
      previewUnitPrice: 90,
      canSave: true,
      validationError: null,
      patch: {
        brand_id: 'brand-elleair',
        store_id: 'store-tsuruha',
        purchase_date: '2026-12-12',
        price_without_tax: 270,
        content_amount: 300,
        unit_amount: 25,
        pack_count: 12,
        unit_price: 90,
      },
    })

    // Editing content_amount omits unit_amount & pack_count so Firestore breakdown invariant stays valid
    const clearRes = book.evaluatePurchaseRecordEdit('rec-tp-pack', {
      ...ws.initialDraft,
      contentAmount: '400',
    })!
    expect(clearRes).toEqual({
      hasChanges: true,
      previewUnitPrice: 75,
      canSave: true,
      validationError: null,
      patch: {
        brand_id: 'brand-nepia',
        store_id: 'store-cosmos',
        purchase_date: '2026-12-10',
        price_without_tax: 300,
        content_amount: 400,
        unit_price: 75,
      },
    })
    expect('unit_amount' in clearRes.patch!).toBe(false)
    expect('pack_count' in clearRes.patch!).toBe(false)
  })
})

describe('pack quantity breakdown & backward compatibility', () => {
  const tpItem: Item = {
    id: 'cat-tp',
    name: 'トイレットペーパー（ダブル）',
    location: 'トイレ',
    base_unit_label: '100m',
    base_unit_value: 100,
    pack_input_enabled: true,
    pack_unit_label: 'ロール',
  }

  const tpBrand: Brand = {
    id: 'brand-nepia',
    item_id: 'cat-tp',
    name: 'ネピア',
  }

  const paperNoLabelItem: Item = {
    id: 'cat-kp-nolabel',
    name: 'キッチンペーパー（箱）',
    location: 'キッチン',
    base_unit_label: '100カット',
    base_unit_value: 100,
    pack_input_enabled: true,
    pack_unit_label: null,
  }

  const paperNoLabelBrand: Brand = {
    id: 'brand-kp',
    item_id: 'cat-kp-nolabel',
    name: 'スコッティ',
  }

  it('exposes packInputEnabled and packUnitLabel on CategorySummary with safe defaults', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, paperNoLabelItem, ...ITEMS],
        brands: [tpBrand, paperNoLabelBrand, ...BRANDS],
      })
    )
    const groups = book.listCategoryGroups()
    const allCats = groups.flatMap((g) => g.categories)
    expect(allCats.find((c) => c.id === 'cat-tp')).toMatchObject({
      packInputEnabled: true,
      packUnitLabel: 'ロール',
    })
    expect(allCats.find((c) => c.id === 'cat-kp-nolabel')).toMatchObject({
      packInputEnabled: true,
      packUnitLabel: null,
    })
    expect(allCats.find((c) => c.id === 'cat-detergent')).toMatchObject({
      packInputEnabled: false,
      packUnitLabel: null,
    })
  })

  it('formats single-unit, labeled pack, unlabeled pack, and decimal quantities cleanly', () => {
    expect(
      formatQuantityDisplay({
        unitAmount: 150,
        packCount: 1,
        contentAmount: 150,
        unitSuffix: 'カット',
        packUnitLabel: 'ロール',
      })
    ).toBe('150カット')

    expect(
      formatQuantityDisplay({
        unitAmount: 25,
        packCount: 12,
        contentAmount: 300,
        unitSuffix: 'm',
        packUnitLabel: 'ロール',
      })
    ).toBe('25m × 12ロール（計300m）')

    expect(
      formatQuantityDisplay({
        unitAmount: 50,
        packCount: 4,
        contentAmount: 200,
        unitSuffix: 'カット',
        packUnitLabel: null,
      })
    ).toBe('50カット × 4（計200カット）')

    expect(
      formatQuantityDisplay({
        unitAmount: 37.5,
        packCount: 8,
        contentAmount: 300.00000000004,
        unitSuffix: 'm',
        packUnitLabel: 'ロール',
      })
    ).toBe('37.5m × 8ロール（計300m）')
  })

  it('calculates unit prices and verdicts for pack inputs including decimals and omitted packCount', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, paperNoLabelItem, ...ITEMS],
        brands: [tpBrand, paperNoLabelBrand, ...BRANDS],
        records: [
          {
            id: 'r-legacy-tp',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 300,
            content_amount: 300,
            unit_price: 100,
            purchase_date: '2026-12-01',
          },
        ],
      })
    )

    // 25m × 12 = 300m, ¥300 -> ¥100/100m (same as legacy 300m ¥300)
    const sameRes = book.evaluatePurchase({
      itemId: 'cat-tp',
      brandId: 'brand-nepia',
      priceWithoutTax: 300,
      unitAmount: 25,
      packCount: 12,
      metric: 'LATEST',
    })
    expect(sameRes.ok).toBe(true)
    if (sameRes.ok && sameRes.verdict.status !== 'first_record') {
      expect(sameRes.verdict.status).toBe('same')
      expect(sameRes.verdict.totalContentAmount).toBe(300)
      expect(sameRes.verdict.unitAmount).toBe(25)
      expect(sameRes.verdict.packCount).toBe(12)
      expect(sameRes.verdict.currentUnitPrice).toBeCloseTo(100, 5)
    }

    // 50m × 6 = 300m, ¥270 -> ¥90/100m (cheaper by ¥30 total)
    const cheaperRes = book.evaluatePurchase({
      itemId: 'cat-tp',
      brandId: 'brand-nepia',
      priceWithoutTax: 270,
      unitAmount: 50,
      packCount: 6,
      metric: 'LATEST',
    })
    expect(cheaperRes.ok).toBe(true)
    if (cheaperRes.ok && cheaperRes.verdict.status !== 'first_record') {
      expect(cheaperRes.verdict.status).toBe('cheaper')
      expect(cheaperRes.verdict.totalContentAmount).toBe(300)
      expect(cheaperRes.verdict.totalDiff).toBeCloseTo(30, 5)
    }

    // 37.5m × 8 = 300m (decimal unitAmount), ¥360 -> ¥120/100m (more expensive)
    const decimalRes = book.evaluatePurchase({
      itemId: 'cat-tp',
      brandId: 'brand-nepia',
      priceWithoutTax: 360,
      unitAmount: 37.5,
      packCount: 8,
      metric: 'LATEST',
    })
    expect(decimalRes.ok).toBe(true)
    if (decimalRes.ok && decimalRes.verdict.status !== 'first_record') {
      expect(decimalRes.verdict.status).toBe('more_expensive')
      expect(decimalRes.verdict.totalContentAmount).toBe(300)
      expect(decimalRes.verdict.currentUnitPrice).toBeCloseTo(120, 5)
    }

    // 50カット × 4 = 200カット, ¥200 -> ¥100/100カット
    const kpPackRes = book.evaluatePurchase({
      itemId: 'cat-kp-nolabel',
      brandId: 'brand-kp',
      priceWithoutTax: 200,
      unitAmount: 50,
      packCount: 4,
    })
    expect(kpPackRes.ok).toBe(true)
    if (kpPackRes.ok) {
      expect(kpPackRes.verdict.status).toBe('first_record')
      expect(kpPackRes.verdict.totalContentAmount).toBe(200)
      expect(kpPackRes.verdict.unitAmount).toBe(50)
      expect(kpPackRes.verdict.packCount).toBe(4)
      expect(kpPackRes.verdict.roundedUnitPrice).toBe(100)
    }

    // Omitted packCount defaults to 1
    const kpSingleRes = book.evaluatePurchase({
      itemId: 'cat-kp-nolabel',
      brandId: 'brand-kp',
      priceWithoutTax: 150,
      unitAmount: 150,
    })
    expect(kpSingleRes.ok).toBe(true)
    if (kpSingleRes.ok) {
      expect(kpSingleRes.verdict.totalContentAmount).toBe(150)
      expect(kpSingleRes.verdict.packCount).toBe(1)
      expect(kpSingleRes.verdict.roundedUnitPrice).toBe(100)
    }
  })

  it('rejects invalid unitAmount and packCount boundary values', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, ...ITEMS],
        brands: [tpBrand, ...BRANDS],
      })
    )

    for (const badAmount of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        book.evaluatePurchase({
          itemId: 'cat-tp',
          brandId: 'brand-nepia',
          priceWithoutTax: 300,
          unitAmount: badAmount,
          packCount: 12,
        })
      ).toEqual({ ok: false, reason: 'invalid_content_amount' })
    }

    for (const badPack of [0, -2, 1.5, 10001, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        book.evaluatePurchase({
          itemId: 'cat-tp',
          brandId: 'brand-nepia',
          priceWithoutTax: 300,
          unitAmount: 25,
          packCount: badPack,
        })
      ).toEqual({ ok: false, reason: 'invalid_pack_count' })
    }
  })

  it('normalizes partial pack breakdown (valid unit_amount without pack_count) to single-unit fallback', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, ...ITEMS],
        brands: [tpBrand, ...BRANDS],
        records: [
          {
            id: 'r-partial',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 300,
            content_amount: 300,
            unit_amount: 25,
            unit_price: 100,
            purchase_date: '2026-12-20',
          },
        ],
      })
    )

    const history = book.listPurchaseHistory()
    expect(history[0]).toMatchObject({
      id: 'r-partial',
      unitAmount: 300,
      packCount: 1,
      contentAmount: 300,
      formattedQuantity: '300m',
    })
  })

  it('mixes legacy and pack records seamlessly in LATEST, AVG3, MIN1Y, history, and benchmarks', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0)
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, ...ITEMS],
        brands: [tpBrand, ...BRANDS],
        records: [
          {
            id: 'r-pack-new',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 360,
            content_amount: 300,
            unit_amount: 25,
            pack_count: 12,
            unit_price: 120,
            purchase_date: '2026-12-20',
          },
          {
            id: 'r-legacy-mid',
            brand_id: 'brand-nepia',
            store_id: 'store-tsuruha',
            price_without_tax: 300,
            content_amount: 300,
            unit_price: 100,
            purchase_date: '2026-10-01',
          },
          {
            id: 'r-pack-old',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 240,
            content_amount: 300,
            unit_amount: 50,
            pack_count: 6,
            unit_price: 80,
            purchase_date: '2026-08-01',
          },
        ],
      })
    )

    const ws = book.getCategoryWorkspace('cat-tp', { brandId: 'brand-nepia', now })!
    expect(ws.benchmarks.latest).toMatchObject({
      recordId: 'r-pack-new',
      unitAmount: 25,
      packCount: 12,
      contentAmount: 300,
      formattedQuantity: '25m × 12ロール（計300m）',
    })
    expect(ws.benchmarks.avg3).toEqual({
      unitPrice: (120 + 100 + 80) / 3,
      sampleCount: 3,
    })
    expect(ws.benchmarks.min1y).toMatchObject({
      recordId: 'r-pack-old',
      unitAmount: 50,
      packCount: 6,
      formattedQuantity: '50m × 6ロール（計300m）',
      usedAllTimeFallback: false,
    })

    const history = book.listPurchaseHistory()
    expect(history[0]).toMatchObject({
      id: 'r-pack-new',
      unitAmount: 25,
      packCount: 12,
      formattedQuantity: '25m × 12ロール（計300m）',
    })
    expect(history[1]).toMatchObject({
      id: 'r-legacy-mid',
      unitAmount: 300,
      packCount: 1,
      formattedQuantity: '300m',
    })
  })

  it('deduplicates suggestedPacks by (unitAmount, packCount) while keeping distinct specs with same total', () => {
    const book = createPriceBook(
      makeSnapshot({
        items: [tpItem, ...ITEMS],
        brands: [tpBrand, ...BRANDS],
        records: [
          {
            id: 'r1',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 300,
            content_amount: 300,
            unit_amount: 25,
            pack_count: 12,
            unit_price: 100,
            purchase_date: '2026-12-20',
          },
          {
            id: 'r2',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 310,
            content_amount: 300,
            unit_amount: 50,
            pack_count: 6,
            unit_price: 103.3,
            purchase_date: '2026-12-10',
          },
          {
            id: 'r3-dup',
            brand_id: 'brand-nepia',
            store_id: 'store-tsuruha',
            price_without_tax: 290,
            content_amount: 300,
            unit_amount: 25,
            pack_count: 12,
            unit_price: 96.7,
            purchase_date: '2026-12-01',
          },
          {
            id: 'r4-legacy',
            brand_id: 'brand-nepia',
            store_id: 'store-tsuruha',
            price_without_tax: 250,
            content_amount: 300,
            unit_price: 83.3,
            purchase_date: '2026-11-01',
          },
        ],
      })
    )

    const ws = book.getCategoryWorkspace('cat-tp', { brandId: 'brand-nepia' })!
    expect(ws.suggestedPacks).toEqual([
      { key: '25x12', unitAmount: 25, packCount: 12, contentAmount: 300, label: '25m × 12' },
      { key: '50x6', unitAmount: 50, packCount: 6, contentAmount: 300, label: '50m × 6' },
      { key: '300x1', unitAmount: 300, packCount: 1, contentAmount: 300, label: '300m' },
    ])
    // Backward-compatible suggestedAmounts still deduplicated by contentAmount
    expect(ws.suggestedAmounts).toEqual([300])
  })
})
