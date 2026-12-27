import {
  DEFAULT_COMPARISON_METRIC,
  ITEM_LOCATIONS,
  type Brand,
  type ComparisonMetric,
  type HouseholdSnapshot,
  type Item,
  type NewPurchaseRecordInput,
  type PackageType,
  type PackageTypeValue,
  type PurchaseRecord,
  type StoreDef,
  type UpdatePurchaseRecordInput,
} from './types'

const PACKAGE_TYPE_LABELS: Record<PackageTypeValue, string> = {
  bottle: '本体',
  refill: '詰替',
  box: '箱',
}

const DEFAULT_LOCATION_ORDER = ITEM_LOCATIONS

const DEFAULT_LOCATION = 'その他'
const SAME_PRICE_DIFF_THRESHOLD = 0.5
const ONE_YEAR_DAYS = 365
const AVG3_WINDOW_SIZE = 3
const DATE_STRING_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
export const MAX_PURCHASE_NUMBER = 100_000_000
export const MAX_PACK_COUNT = 10_000

export type CategorySummary = {
  readonly id: string
  readonly name: string
  readonly iconName: string | null
  readonly location: string
  readonly baseUnitLabel: string
  readonly baseUnitValue: number
  readonly unitSuffix: string
  readonly packInputEnabled: boolean
  readonly packUnitLabel: string | null
}

export type CategoryGroup = {
  readonly location: string
  readonly categories: readonly CategorySummary[]
}

export type BrandOption = {
  readonly id: string
  readonly categoryId: string
  readonly name: string
  readonly displayName: string
  readonly packageType: PackageType
}

export type RecordBenchmark = {
  readonly recordId: string
  readonly brandId: string
  readonly formattedBrandName: string
  readonly storeId: string
  readonly storeName: string | null
  readonly priceWithoutTax: number
  readonly contentAmount: number
  readonly unitAmount: number
  readonly packCount: number
  readonly formattedQuantity: string
  readonly unitPrice: number
  readonly purchaseDate: string
}

export type Avg3Benchmark = {
  readonly unitPrice: number
  readonly sampleCount: 1 | 2 | 3
}

export type Min1yBenchmark = RecordBenchmark & {
  readonly usedAllTimeFallback: boolean
}

export type PriceBenchmarks = {
  readonly recordCount: number
  readonly latest: RecordBenchmark | null
  readonly lowest: RecordBenchmark | null
  readonly avg3: Avg3Benchmark | null
  readonly min1y: Min1yBenchmark | null
}

export type CategoryWorkspaceOptions = {
  readonly brandId?: string
  readonly brandQuery?: string
  readonly now?: Date
}

export type AmountSuggestion = {
  readonly key: string
  readonly unitAmount: number
  readonly packCount: number
  readonly contentAmount: number
  readonly label: string
}

export type CategoryWorkspace = {
  readonly category: CategorySummary
  readonly brands: readonly BrandOption[]
  readonly filteredBrands: readonly BrandOption[]
  readonly selectedBrand: BrandOption | null
  readonly benchmarkScope: 'brand' | 'category'
  readonly benchmarks: PriceBenchmarks
  readonly suggestedAmounts: readonly number[]
  readonly suggestedPacks: readonly AmountSuggestion[]
  readonly recordDefaults: {
    readonly storeId: string
    readonly purchaseDate: string
  }
}

export type PurchaseHistoryEntry = {
  readonly id: string
  readonly purchaseDate: string
  readonly categoryId: string | null
  readonly categoryName: string | null
  readonly baseUnitLabel: string
  readonly unitSuffix: string
  readonly brandId: string
  readonly formattedBrandName: string
  readonly storeId: string
  readonly storeName: string | null
  readonly priceWithoutTax: number
  readonly contentAmount: number
  readonly unitAmount: number
  readonly packCount: number
  readonly formattedQuantity: string
  readonly unitPrice: number
}

export type BrandSearchHit = {
  readonly brandId: string
  readonly categoryId: string | null
  readonly formattedBrandName: string
  readonly categoryName: string | null
  readonly baseUnitLabel: string
  readonly latestUnitPrice: number | null
  readonly latestPurchaseDate: string | null
}

export type EvaluatePurchaseInput = {
  readonly itemId: string
  readonly brandId: string
  readonly priceWithoutTax: number
  readonly contentAmount?: number
  readonly unitAmount?: number
  readonly packCount?: number
  readonly metric?: ComparisonMetric
  readonly now?: Date
}

export type PurchaseValidationError =
  | 'category_not_found'
  | 'brand_not_found'
  | 'brand_category_mismatch'
  | 'invalid_base_unit_value'
  | 'invalid_price'
  | 'invalid_content_amount'
  | 'invalid_pack_count'
  | 'invalid_unit_price'

export type VerdictSubMetrics = {
  readonly latest: RecordBenchmark | null
  readonly avg3: Avg3Benchmark | null
  readonly min1y: Min1yBenchmark | null
}

export type PurchaseVerdict =
  | {
      readonly status: 'first_record'
      readonly metric: ComparisonMetric
      readonly baseUnitLabel: string
      readonly baseUnitValue: number
      readonly unitSuffix: string
      readonly totalContentAmount: number
      readonly unitAmount: number
      readonly packCount: number
      readonly currentUnitPrice: number
      readonly roundedUnitPrice: number
      readonly subMetrics: VerdictSubMetrics
    }
  | {
      readonly status: 'cheaper' | 'same' | 'more_expensive'
      readonly metric: ComparisonMetric
      readonly baseUnitLabel: string
      readonly baseUnitValue: number
      readonly unitSuffix: string
      readonly totalContentAmount: number
      readonly unitAmount: number
      readonly packCount: number
      readonly currentUnitPrice: number
      readonly roundedUnitPrice: number
      readonly referenceUnitPrice: number
      readonly unitDiff: number
      readonly totalDiff: number
      readonly sampleCount: number
      readonly usedAllTimeFallback: boolean
      readonly referenceStore: { readonly id: string; readonly name: string | null } | null
      readonly subMetrics: VerdictSubMetrics
    }

export type EvaluatePurchaseResult =
  | { readonly ok: true; readonly verdict: PurchaseVerdict }
  | { readonly ok: false; readonly reason: PurchaseValidationError }

export type BuildPurchaseRecordInput = {
  readonly itemId: string
  readonly brandId: string
  readonly storeId: string
  readonly priceWithoutTax: number
  readonly contentAmount?: number
  readonly unitAmount?: number
  readonly packCount?: number
  readonly purchaseDate: string
}

export type BuildPurchaseRecordError =
  | PurchaseValidationError
  | 'store_not_found'
  | 'invalid_purchase_date'

export type BuildPurchaseRecordResult =
  | { readonly ok: true; readonly record: NewPurchaseRecordInput }
  | { readonly ok: false; readonly reason: BuildPurchaseRecordError }

export type PurchaseRecordEditDraft = {
  readonly brandId: string
  readonly storeId: string
  readonly purchaseDate: string
  readonly priceWithoutTax: string
  readonly contentAmount: string
}

export type PurchaseRecordEditWorkspace = {
  readonly record: PurchaseRecord
  readonly category: CategorySummary | null
  readonly isReferenceMissing: boolean
  readonly isStoreMissing: boolean
  readonly brands: readonly BrandOption[]
  readonly stores: readonly StoreDef[]
  readonly initialDraft: PurchaseRecordEditDraft
}

export type PurchaseRecordEditEvaluation = {
  readonly hasChanges: boolean
  readonly previewUnitPrice: number | null
  readonly canSave: boolean
  readonly validationError: string | null
  readonly patch: UpdatePurchaseRecordInput | null
}

export interface PriceBook {
  listCategoryGroups(): readonly CategoryGroup[]
  listPurchaseHistory(): readonly PurchaseHistoryEntry[]
  searchBrands(query: string): readonly BrandSearchHit[]
  getCategoryWorkspace(itemId: string, options?: CategoryWorkspaceOptions): CategoryWorkspace | null
  getPurchaseRecordEditWorkspace(recordId: string): PurchaseRecordEditWorkspace | null
  evaluatePurchaseRecordEdit(
    recordId: string,
    draft: PurchaseRecordEditDraft
  ): PurchaseRecordEditEvaluation | null
  evaluatePurchase(input: EvaluatePurchaseInput): EvaluatePurchaseResult
  buildPurchaseRecord(input: BuildPurchaseRecordInput): BuildPurchaseRecordResult
}

type RecordScope =
  | { readonly kind: 'brand'; readonly brandId: string }
  | { readonly kind: 'category'; readonly itemId: string }

type MetricSelection = {
  readonly referenceUnitPrice: number
  readonly sampleCount: number
  readonly usedAllTimeFallback: boolean
  readonly referenceStore: { readonly id: string; readonly name: string | null } | null
}

function formatBrandDisplayName(brand: Brand | undefined): string {
  if (!brand) return ''
  const label = brand.package_type ? PACKAGE_TYPE_LABELS[brand.package_type] : undefined
  return label ? `${brand.name} (${label})` : brand.name
}

function extractUnitSuffix(baseUnitLabel: string | undefined): string {
  if (!baseUnitLabel) return ''
  return baseUnitLabel.replace(/^\s*\d+(?:\.\d+)?\s*/, '')
}

function formatLocalDate(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function subtractLocalDays(now: Date, days: number): string {
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)
  return formatLocalDate(target)
}

function isValidDateString(value: string): boolean {
  const match = DATE_STRING_REGEX.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

function comparePurchaseDateDesc(a: PurchaseRecord, b: PurchaseRecord): number {
  if (a.purchase_date === b.purchase_date) return 0
  return a.purchase_date > b.purchase_date ? -1 : 1
}

function roundUnitPrice(value: number): number {
  const rounded = Math.round(value * 10) / 10
  return Object.is(rounded, -0) ? 0 : rounded
}

function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return null
  return Object.is(parsed, -0) ? 0 : parsed
}

function isValidPriceBound(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_PURCHASE_NUMBER
}

function isValidPositiveBound(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= MAX_PURCHASE_NUMBER
}

type NumericPurchaseEvaluation =
  | {
      readonly ok: true
      readonly priceWithoutTax: number
      readonly totalContentAmount: number
      readonly unitMultiplier: number
      readonly currentUnitPrice: number
      readonly roundedUnitPrice: number
    }
  | {
      readonly ok: false
      readonly reason:
        | 'invalid_base_unit_value'
        | 'invalid_price'
        | 'invalid_content_amount'
        | 'invalid_unit_price'
      readonly roundedUnitPrice: number | null
    }

function evaluateUnitPriceNumbers(params: {
  readonly baseUnitValue: number
  readonly priceWithoutTax: number | null
  readonly totalContentAmount: number | null
}): NumericPurchaseEvaluation {
  if (!isValidPositiveBound(params.baseUnitValue)) {
    return { ok: false, reason: 'invalid_base_unit_value', roundedUnitPrice: null }
  }
  if (params.priceWithoutTax === null || !isValidPriceBound(params.priceWithoutTax)) {
    return { ok: false, reason: 'invalid_price', roundedUnitPrice: null }
  }
  if (
    params.totalContentAmount === null ||
    !isValidPositiveBound(params.totalContentAmount)
  ) {
    return { ok: false, reason: 'invalid_content_amount', roundedUnitPrice: null }
  }
  const unitMultiplier = params.totalContentAmount / params.baseUnitValue
  const currentUnitPrice = params.priceWithoutTax / unitMultiplier
  const roundedUnitPrice = roundUnitPrice(currentUnitPrice)
  const validRounded = Number.isFinite(roundedUnitPrice) ? roundedUnitPrice : null
  if (
    !Number.isFinite(currentUnitPrice) ||
    validRounded === null ||
    !isValidPriceBound(validRounded)
  ) {
    return { ok: false, reason: 'invalid_unit_price', roundedUnitPrice: validRounded }
  }
  return {
    ok: true,
    priceWithoutTax: params.priceWithoutTax,
    totalContentAmount: params.totalContentAmount,
    unitMultiplier,
    currentUnitPrice,
    roundedUnitPrice: validRounded,
  }
}

function roundAmount(value: number): number {
  const rounded = Math.round(value * 10000) / 10000
  return Object.is(rounded, -0) ? 0 : rounded
}

function formatAmountNumber(value: number): string {
  return String(roundAmount(value))
}

function normalizePackUnitLabel(label: string | null | undefined): string | null {
  const trimmed = label?.trim()
  return trimmed ? trimmed : null
}

function hasValidRecordPackBreakdown(
  record: PurchaseRecord
): record is PurchaseRecord & { readonly unit_amount: number; readonly pack_count: number } {
  return (
    typeof record.unit_amount === 'number' &&
    Number.isFinite(record.unit_amount) &&
    record.unit_amount > 0 &&
    record.unit_amount <= MAX_PURCHASE_NUMBER &&
    typeof record.pack_count === 'number' &&
    Number.isInteger(record.pack_count) &&
    record.pack_count >= 1 &&
    record.pack_count <= MAX_PACK_COUNT &&
    Math.abs(record.content_amount - record.unit_amount * record.pack_count) <= 0.01
  )
}

function normalizeRecordQuantity(record: PurchaseRecord): {
  readonly unitAmount: number
  readonly packCount: number
  readonly contentAmount: number
} {
  if (hasValidRecordPackBreakdown(record)) {
    return {
      unitAmount: record.unit_amount,
      packCount: record.pack_count,
      contentAmount: record.content_amount,
    }
  }
  return {
    unitAmount: record.content_amount,
    packCount: 1,
    contentAmount: record.content_amount,
  }
}

export function formatQuantityDisplay(params: {
  readonly unitAmount: number
  readonly packCount: number
  readonly contentAmount: number
  readonly unitSuffix: string
  readonly packUnitLabel?: string | null
}): string {
  const totalText = `${formatAmountNumber(params.contentAmount)}${params.unitSuffix}`
  if (params.packCount <= 1) {
    return totalText
  }
  const unitText = `${formatAmountNumber(params.unitAmount)}${params.unitSuffix}`
  const packLabel = normalizePackUnitLabel(params.packUnitLabel)
  const packText = packLabel ? `${params.packCount}${packLabel}` : `${params.packCount}`
  return `${unitText} × ${packText}（計${totalText}）`
}

function normalizeLocation(location: string | null | undefined): string {
  const trimmed = location?.trim()
  return trimmed ? trimmed : DEFAULT_LOCATION
}

function selectMetricReference(
  metric: ComparisonMetric,
  benchmarks: PriceBenchmarks
): MetricSelection | null {
  switch (metric) {
    case 'LATEST': {
      const latest = benchmarks.latest
      if (!latest) return null
      return {
        referenceUnitPrice: latest.unitPrice,
        sampleCount: 1,
        usedAllTimeFallback: false,
        referenceStore: { id: latest.storeId, name: latest.storeName },
      }
    }
    case 'AVG3': {
      const avg3 = benchmarks.avg3
      if (!avg3) return null
      return {
        referenceUnitPrice: avg3.unitPrice,
        sampleCount: avg3.sampleCount,
        usedAllTimeFallback: false,
        referenceStore: null,
      }
    }
    case 'MIN1Y': {
      const min1y = benchmarks.min1y
      if (!min1y) return null
      return {
        referenceUnitPrice: min1y.unitPrice,
        sampleCount: 1,
        usedAllTimeFallback: min1y.usedAllTimeFallback,
        referenceStore: { id: min1y.storeId, name: min1y.storeName },
      }
    }
  }
}

export function createPriceBook(snapshot: HouseholdSnapshot): PriceBook {
  const itemsById = new Map<string, Item>()
  const categorySummariesById = new Map<string, CategorySummary>()
  for (const item of snapshot.items) {
    itemsById.set(item.id, item)
    categorySummariesById.set(item.id, {
      id: item.id,
      name: item.name,
      iconName: item.icon_name ?? null,
      location: normalizeLocation(item.location),
      baseUnitLabel: item.base_unit_label,
      baseUnitValue: item.base_unit_value,
      unitSuffix: extractUnitSuffix(item.base_unit_label),
      packInputEnabled: item.pack_input_enabled === true,
      packUnitLabel: normalizePackUnitLabel(item.pack_unit_label),
    })
  }

  const brandsById = new Map<string, Brand>()
  const brandOptionsById = new Map<string, BrandOption>()
  const brandOptionsByCategory = new Map<string, BrandOption[]>()
  for (const brand of snapshot.brands) {
    brandsById.set(brand.id, brand)
    const option: BrandOption = {
      id: brand.id,
      categoryId: brand.item_id,
      name: brand.name,
      displayName: formatBrandDisplayName(brand),
      packageType: brand.package_type ?? null,
    }
    brandOptionsById.set(brand.id, option)
    const list = brandOptionsByCategory.get(brand.item_id)
    if (list) {
      list.push(option)
    } else {
      brandOptionsByCategory.set(brand.item_id, [option])
    }
  }

  const storesById = new Map<string, StoreDef>()
  const storesList: StoreDef[] = []
  for (const store of snapshot.stores) {
    storesById.set(store.id, store)
    storesList.push(store)
  }

  // Immutable stable descending sort by purchase_date (YYYY-MM-DD)
  const sortedRecords = [...snapshot.records].sort(comparePurchaseDateDesc)
  const recordsById = new Map<string, PurchaseRecord>()
  const recordsByBrand = new Map<string, PurchaseRecord[]>()
  const recordsByCategory = new Map<string, PurchaseRecord[]>()
  for (const record of sortedRecords) {
    recordsById.set(record.id, record)
    const brandRecords = recordsByBrand.get(record.brand_id)
    if (brandRecords) {
      brandRecords.push(record)
    } else {
      recordsByBrand.set(record.brand_id, [record])
    }

    const brand = brandsById.get(record.brand_id)
    if (brand) {
      const categoryRecords = recordsByCategory.get(brand.item_id)
      if (categoryRecords) {
        categoryRecords.push(record)
      } else {
        recordsByCategory.set(brand.item_id, [record])
      }
    }
  }

  const defaultStoreId =
    sortedRecords.find((r) => storesById.has(r.store_id))?.store_id ??
    snapshot.stores[0]?.id ??
    ''

  const toRecordBenchmark = (record: PurchaseRecord): RecordBenchmark => {
    const brand = brandsById.get(record.brand_id)
    const category = brand ? categorySummariesById.get(brand.item_id) : undefined
    const store = storesById.get(record.store_id)
    const quantity = normalizeRecordQuantity(record)
    return {
      recordId: record.id,
      brandId: record.brand_id,
      formattedBrandName: formatBrandDisplayName(brand),
      storeId: record.store_id,
      storeName: store?.name ?? null,
      priceWithoutTax: record.price_without_tax,
      contentAmount: quantity.contentAmount,
      unitAmount: quantity.unitAmount,
      packCount: quantity.packCount,
      formattedQuantity: formatQuantityDisplay({
        unitAmount: quantity.unitAmount,
        packCount: quantity.packCount,
        contentAmount: quantity.contentAmount,
        unitSuffix: category?.unitSuffix ?? '',
        packUnitLabel: category?.packUnitLabel ?? null,
      }),
      unitPrice: record.unit_price,
      purchaseDate: record.purchase_date,
    }
  }

  const getScopedRecords = (scope: RecordScope): readonly PurchaseRecord[] => {
    if (scope.kind === 'brand') {
      return recordsByBrand.get(scope.brandId) ?? []
    }
    return recordsByCategory.get(scope.itemId) ?? []
  }

  const computeBenchmarks = (scope: RecordScope, now: Date): PriceBenchmarks => {
    const scoped = getScopedRecords(scope)
    if (scoped.length === 0) {
      return {
        recordCount: 0,
        latest: null,
        lowest: null,
        avg3: null,
        min1y: null,
      }
    }

    const latestRecord = scoped[0]

    // Strict `<` preserves the newest record when unit_price ties
    let lowestRecord = scoped[0]
    for (let i = 1; i < scoped.length; i += 1) {
      if (scoped[i].unit_price < lowestRecord.unit_price) {
        lowestRecord = scoped[i]
      }
    }

    const avgWindow = scoped.slice(0, AVG3_WINDOW_SIZE)
    const avgUnitPrice =
      avgWindow.reduce((sum, r) => sum + r.unit_price, 0) / avgWindow.length
    const avg3: Avg3Benchmark = {
      unitPrice: avgUnitPrice,
      sampleCount: avgWindow.length as 1 | 2 | 3,
    }

    const cutoffDate = subtractLocalDays(now, ONE_YEAR_DAYS)
    let min1yRecord: PurchaseRecord | null = null
    for (const record of scoped) {
      if (record.purchase_date >= cutoffDate) {
        if (!min1yRecord || record.unit_price < min1yRecord.unit_price) {
          min1yRecord = record
        }
      }
    }

    const usedAllTimeFallback = min1yRecord === null
    const resolvedMin1y = min1yRecord ?? lowestRecord

    return {
      recordCount: scoped.length,
      latest: toRecordBenchmark(latestRecord),
      lowest: toRecordBenchmark(lowestRecord),
      avg3,
      min1y: {
        ...toRecordBenchmark(resolvedMin1y),
        usedAllTimeFallback,
      },
    }
  }

  const validateCalculationInputs = (
    itemId: string,
    brandId: string,
    priceWithoutTax: number,
    rawUnitAmount: number | undefined,
    rawPackCount: number | undefined
  ):
    | {
        readonly ok: true
        readonly category: CategorySummary
        readonly brand: Brand
        readonly unitAmount: number
        readonly packCount: number
        readonly totalContentAmount: number
        readonly unitMultiplier: number
        readonly currentUnitPrice: number
        readonly roundedUnitPrice: number
      }
    | { readonly ok: false; readonly reason: PurchaseValidationError } => {
    const category = categorySummariesById.get(itemId)
    if (!category) {
      return { ok: false, reason: 'category_not_found' }
    }
    const brand = brandsById.get(brandId)
    if (!brand) {
      return { ok: false, reason: 'brand_not_found' }
    }
    if (brand.item_id !== itemId) {
      return { ok: false, reason: 'brand_category_mismatch' }
    }
    if (!isValidPositiveBound(category.baseUnitValue)) {
      return { ok: false, reason: 'invalid_base_unit_value' }
    }
    if (!isValidPriceBound(priceWithoutTax)) {
      return { ok: false, reason: 'invalid_price' }
    }
    if (typeof rawUnitAmount !== 'number' || !isValidPositiveBound(rawUnitAmount)) {
      return { ok: false, reason: 'invalid_content_amount' }
    }
    const packCount = rawPackCount === undefined ? 1 : rawPackCount
    if (
      typeof packCount !== 'number' ||
      !Number.isFinite(packCount) ||
      !Number.isInteger(packCount) ||
      packCount < 1 ||
      packCount > MAX_PACK_COUNT
    ) {
      return { ok: false, reason: 'invalid_pack_count' }
    }
    const totalContentAmount = roundAmount(rawUnitAmount * packCount)
    const numeric = evaluateUnitPriceNumbers({
      baseUnitValue: category.baseUnitValue,
      priceWithoutTax,
      totalContentAmount,
    })
    if (!numeric.ok) {
      return { ok: false, reason: numeric.reason }
    }
    return {
      ok: true,
      category,
      brand,
      unitAmount: rawUnitAmount,
      packCount,
      totalContentAmount: numeric.totalContentAmount,
      unitMultiplier: numeric.unitMultiplier,
      currentUnitPrice: numeric.currentUnitPrice,
      roundedUnitPrice: numeric.roundedUnitPrice,
    }
  }

  return {
    listCategoryGroups(): readonly CategoryGroup[] {
      const grouped = new Map<string, CategorySummary[]>()
      for (const location of DEFAULT_LOCATION_ORDER) {
        grouped.set(location, [])
      }

      for (const item of snapshot.items) {
        const summary = categorySummariesById.get(item.id)
        if (!summary) continue
        const bucket = grouped.get(summary.location)
        if (bucket) {
          bucket.push(summary)
        } else {
          grouped.set(summary.location, [summary])
        }
      }

      const groups: CategoryGroup[] = []
      for (const [location, categories] of grouped.entries()) {
        if (categories.length > 0) {
          groups.push({ location, categories })
        }
      }
      return groups
    },

    listPurchaseHistory(): readonly PurchaseHistoryEntry[] {
      return sortedRecords.map((record) => {
        const brand = brandsById.get(record.brand_id)
        const category = brand ? categorySummariesById.get(brand.item_id) : undefined
        const store = storesById.get(record.store_id)
        const quantity = normalizeRecordQuantity(record)
        return {
          id: record.id,
          purchaseDate: record.purchase_date,
          categoryId: category?.id ?? null,
          categoryName: category?.name ?? null,
          baseUnitLabel: category?.baseUnitLabel ?? '',
          unitSuffix: category?.unitSuffix ?? '',
          brandId: record.brand_id,
          formattedBrandName: formatBrandDisplayName(brand),
          storeId: record.store_id,
          storeName: store?.name ?? null,
          priceWithoutTax: record.price_without_tax,
          contentAmount: quantity.contentAmount,
          unitAmount: quantity.unitAmount,
          packCount: quantity.packCount,
          formattedQuantity: formatQuantityDisplay({
            unitAmount: quantity.unitAmount,
            packCount: quantity.packCount,
            contentAmount: quantity.contentAmount,
            unitSuffix: category?.unitSuffix ?? '',
            packUnitLabel: category?.packUnitLabel ?? null,
          }),
          unitPrice: record.unit_price,
        }
      })
    },

    searchBrands(query: string): readonly BrandSearchHit[] {
      const normalized = query.trim().toLowerCase()
      if (!normalized) return []

      const hits: BrandSearchHit[] = []
      for (const brand of snapshot.brands) {
        const option = brandOptionsById.get(brand.id)
        if (!option) continue
        const category = categorySummariesById.get(brand.item_id)
        const matches =
          option.name.toLowerCase().includes(normalized) ||
          option.displayName.toLowerCase().includes(normalized) ||
          (category?.name.toLowerCase().includes(normalized) ?? false)

        if (!matches) continue

        const latestRecord = recordsByBrand.get(brand.id)?.[0]
        hits.push({
          brandId: option.id,
          categoryId: category?.id ?? null,
          formattedBrandName: option.displayName,
          categoryName: category?.name ?? null,
          baseUnitLabel: category?.baseUnitLabel ?? '',
          latestUnitPrice: latestRecord ? latestRecord.unit_price : null,
          latestPurchaseDate: latestRecord ? latestRecord.purchase_date : null,
        })
      }
      return hits
    },

    getCategoryWorkspace(
      itemId: string,
      options?: CategoryWorkspaceOptions
    ): CategoryWorkspace | null {
      const category = categorySummariesById.get(itemId)
      if (!category) return null

      const brands = brandOptionsByCategory.get(itemId) ?? []
      const normalizedQuery = options?.brandQuery?.trim().toLowerCase() ?? ''
      const filteredBrands = normalizedQuery
        ? brands.filter(
            (b) =>
              b.displayName.toLowerCase().includes(normalizedQuery) ||
              b.name.toLowerCase().includes(normalizedQuery)
          )
        : brands

      const requestedBrand = options?.brandId
        ? brandOptionsById.get(options.brandId)
        : undefined
      const selectedBrand =
        requestedBrand && requestedBrand.categoryId === itemId ? requestedBrand : null

      const now = options?.now ?? new Date()
      const benchmarkScope: 'brand' | 'category' = selectedBrand ? 'brand' : 'category'
      const benchmarks = computeBenchmarks(
        selectedBrand
          ? { kind: 'brand', brandId: selectedBrand.id }
          : { kind: 'category', itemId },
        now
      )

      const suggestedAmounts: number[] = []
      const suggestedPacks: AmountSuggestion[] = []
      if (selectedBrand) {
        const seenAmounts = new Set<number>()
        const seenPacks = new Set<string>()
        for (const record of recordsByBrand.get(selectedBrand.id) ?? []) {
          if (!seenAmounts.has(record.content_amount)) {
            seenAmounts.add(record.content_amount)
            suggestedAmounts.push(record.content_amount)
          }
          const quantity = normalizeRecordQuantity(record)
          const key = `${quantity.unitAmount}x${quantity.packCount}`
          if (!seenPacks.has(key)) {
            seenPacks.add(key)
            const unitText = `${formatAmountNumber(quantity.unitAmount)}${category.unitSuffix}`
            const label =
              quantity.packCount >= 2 ? `${unitText} × ${quantity.packCount}` : unitText
            suggestedPacks.push({
              key,
              unitAmount: quantity.unitAmount,
              packCount: quantity.packCount,
              contentAmount: quantity.contentAmount,
              label,
            })
          }
        }
      }

      return {
        category,
        brands,
        filteredBrands,
        selectedBrand,
        benchmarkScope,
        benchmarks,
        suggestedAmounts,
        suggestedPacks,
        recordDefaults: {
          storeId: defaultStoreId,
          purchaseDate: formatLocalDate(now),
        },
      }
    },

    getPurchaseRecordEditWorkspace(recordId: string): PurchaseRecordEditWorkspace | null {
      const record = recordsById.get(recordId)
      if (!record) return null

      const brand = brandsById.get(record.brand_id)
      const category = brand ? (categorySummariesById.get(brand.item_id) ?? null) : null
      const isReferenceMissing = !brand || !category
      const isStoreMissing = !storesById.has(record.store_id)
      const brands = category ? (brandOptionsByCategory.get(category.id) ?? []) : []

      return {
        record,
        category,
        isReferenceMissing,
        isStoreMissing,
        brands,
        stores: storesList,
        initialDraft: {
          brandId: isReferenceMissing ? '' : record.brand_id,
          storeId: isStoreMissing ? '' : record.store_id,
          purchaseDate: record.purchase_date,
          priceWithoutTax: String(record.price_without_tax),
          contentAmount: String(record.content_amount),
        },
      }
    },

    evaluatePurchaseRecordEdit(
      recordId: string,
      draft: PurchaseRecordEditDraft
    ): PurchaseRecordEditEvaluation | null {
      const record = recordsById.get(recordId)
      if (!record) return null

      const originalBrand = brandsById.get(record.brand_id)
      const category = originalBrand ? (categorySummariesById.get(originalBrand.item_id) ?? null) : null
      const isReferenceMissing = !originalBrand || !category
      const isStoreMissing = !storesById.has(record.store_id)

      const parsedPrice = parseNumericInput(draft.priceWithoutTax)
      const parsedAmount = parseNumericInput(draft.contentAmount)

      const baselineBrandId = isReferenceMissing ? '' : record.brand_id
      const baselineStoreId = isStoreMissing ? '' : record.store_id
      const priceChanged =
        parsedPrice === null
          ? draft.priceWithoutTax.trim() !== String(record.price_without_tax)
          : parsedPrice !== record.price_without_tax
      const amountChanged =
        parsedAmount === null
          ? draft.contentAmount.trim() !== String(record.content_amount)
          : parsedAmount !== record.content_amount
      const hasChanges =
        draft.brandId !== baselineBrandId ||
        draft.storeId !== baselineStoreId ||
        draft.purchaseDate !== record.purchase_date ||
        priceChanged ||
        amountChanged

      if (isReferenceMissing) {
        return {
          hasChanges,
          previewUnitPrice: null,
          canSave: false,
          validationError:
            '参照先のブランドまたはカテゴリが見つからないため編集できません。不要な場合は削除してください。',
          patch: null,
        }
      }

      const numeric = evaluateUnitPriceNumbers({
        baseUnitValue: category.baseUnitValue,
        priceWithoutTax: parsedPrice,
        totalContentAmount: parsedAmount,
      })
      const previewUnitPrice = numeric.roundedUnitPrice

      const selectedBrand = brandsById.get(draft.brandId)
      if (!draft.brandId) {
        return {
          hasChanges,
          previewUnitPrice,
          canSave: false,
          validationError: 'ブランドを選択してください。',
          patch: null,
        }
      }
      if (!selectedBrand || selectedBrand.item_id !== category.id) {
        return {
          hasChanges,
          previewUnitPrice,
          canSave: false,
          validationError: '同一カテゴリ内の登録済みブランドを選択してください。',
          patch: null,
        }
      }

      if (!draft.storeId || !storesById.has(draft.storeId)) {
        return {
          hasChanges,
          previewUnitPrice,
          canSave: false,
          validationError:
            isStoreMissing && !draft.storeId
              ? '参照先の店舗が見つかりません。登録済みの店舗を選択してください。'
              : '店舗を選択してください。',
          patch: null,
        }
      }

      if (!isValidDateString(draft.purchaseDate)) {
        return {
          hasChanges,
          previewUnitPrice,
          canSave: false,
          validationError: '購入日は正しい日付（YYYY-MM-DD）で入力してください。',
          patch: null,
        }
      }

      if (!numeric.ok) {
        switch (numeric.reason) {
          case 'invalid_base_unit_value':
            return {
              hasChanges,
              previewUnitPrice: null,
              canSave: false,
              validationError: 'カテゴリの基準単位が不正なため保存できません。',
              patch: null,
            }
          case 'invalid_price':
            return {
              hasChanges,
              previewUnitPrice: null,
              canSave: false,
              validationError:
                parsedPrice !== null && parsedPrice > MAX_PURCHASE_NUMBER
                  ? '税抜価格は100,000,000円以下で入力してください。'
                  : '税抜価格は0以上の数値で入力してください。',
              patch: null,
            }
          case 'invalid_content_amount':
            return {
              hasChanges,
              previewUnitPrice: null,
              canSave: false,
              validationError:
                parsedAmount !== null && parsedAmount > MAX_PURCHASE_NUMBER
                  ? '総内容量は100,000,000以下で入力してください。'
                  : '総内容量は0より大きい数値で入力してください。',
              patch: null,
            }
          case 'invalid_unit_price':
            return {
              hasChanges,
              previewUnitPrice,
              canSave: false,
              validationError:
                '算出される単価が上限（100,000,000円）を超えています。税抜価格または総内容量を見直してください。',
              patch: null,
            }
        }
      }

      if (!hasChanges) {
        return {
          hasChanges: false,
          previewUnitPrice,
          canSave: false,
          validationError: null,
          patch: null,
        }
      }

      const preservePackBreakdown = !amountChanged && hasValidRecordPackBreakdown(record)

      return {
        hasChanges: true,
        previewUnitPrice,
        canSave: true,
        validationError: null,
        patch: {
          brand_id: draft.brandId,
          store_id: draft.storeId,
          purchase_date: draft.purchaseDate,
          price_without_tax: numeric.priceWithoutTax,
          content_amount: numeric.totalContentAmount,
          ...(preservePackBreakdown
            ? {
                unit_amount: record.unit_amount,
                pack_count: record.pack_count,
              }
            : {}),
          unit_price: numeric.roundedUnitPrice,
        },
      }
    },

    evaluatePurchase(input: EvaluatePurchaseInput): EvaluatePurchaseResult {
      const resolvedUnitAmount =
        input.unitAmount !== undefined ? input.unitAmount : input.contentAmount
      const validated = validateCalculationInputs(
        input.itemId,
        input.brandId,
        input.priceWithoutTax,
        resolvedUnitAmount,
        input.packCount
      )
      if (!validated.ok) return validated

      const {
        category,
        unitAmount,
        packCount,
        totalContentAmount,
        unitMultiplier,
        currentUnitPrice,
        roundedUnitPrice,
      } = validated
      const metric = input.metric ?? DEFAULT_COMPARISON_METRIC
      const now = input.now ?? new Date()
      const benchmarks = computeBenchmarks({ kind: 'brand', brandId: input.brandId }, now)
      const subMetrics: VerdictSubMetrics = {
        latest: benchmarks.latest,
        avg3: benchmarks.avg3,
        min1y: benchmarks.min1y,
      }

      const selectedReference = selectMetricReference(metric, benchmarks)
      if (!selectedReference) {
        return {
          ok: true,
          verdict: {
            status: 'first_record',
            metric,
            baseUnitLabel: category.baseUnitLabel,
            baseUnitValue: category.baseUnitValue,
            unitSuffix: category.unitSuffix,
            totalContentAmount,
            unitAmount,
            packCount,
            currentUnitPrice,
            roundedUnitPrice,
            subMetrics,
          },
        }
      }

      const unitDiff = selectedReference.referenceUnitPrice - currentUnitPrice
      const totalDiff = selectedReference.referenceUnitPrice * unitMultiplier - input.priceWithoutTax

      const status =
        Math.abs(totalDiff) < SAME_PRICE_DIFF_THRESHOLD
          ? 'same'
          : totalDiff >= SAME_PRICE_DIFF_THRESHOLD
            ? 'cheaper'
            : 'more_expensive'

      return {
        ok: true,
        verdict: {
          status,
          metric,
          baseUnitLabel: category.baseUnitLabel,
          baseUnitValue: category.baseUnitValue,
          unitSuffix: category.unitSuffix,
          totalContentAmount,
          unitAmount,
          packCount,
          currentUnitPrice,
          roundedUnitPrice,
          referenceUnitPrice: selectedReference.referenceUnitPrice,
          unitDiff,
          totalDiff,
          sampleCount: selectedReference.sampleCount,
          usedAllTimeFallback: selectedReference.usedAllTimeFallback,
          referenceStore: selectedReference.referenceStore,
          subMetrics,
        },
      }
    },

    buildPurchaseRecord(input: BuildPurchaseRecordInput): BuildPurchaseRecordResult {
      const resolvedUnitAmount =
        input.unitAmount !== undefined ? input.unitAmount : input.contentAmount
      const validated = validateCalculationInputs(
        input.itemId,
        input.brandId,
        input.priceWithoutTax,
        resolvedUnitAmount,
        input.packCount
      )
      if (!validated.ok) return validated

      if (!storesById.has(input.storeId)) {
        return { ok: false, reason: 'store_not_found' }
      }
      if (!isValidDateString(input.purchaseDate)) {
        return { ok: false, reason: 'invalid_purchase_date' }
      }

      return {
        ok: true,
        record: {
          brand_id: input.brandId,
          store_id: input.storeId,
          price_without_tax: input.priceWithoutTax,
          content_amount: validated.totalContentAmount,
          unit_amount: validated.unitAmount,
          pack_count: validated.packCount,
          unit_price: validated.roundedUnitPrice,
          purchase_date: input.purchaseDate,
        },
      }
    },
  }
}
