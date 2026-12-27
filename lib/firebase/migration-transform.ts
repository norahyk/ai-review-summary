import { isPackageTypeValue, type PackageType } from './firestore-data'

export type SupabaseHouseholdRow = {
  id: string
  name: string
}

export type SupabaseItemRow = {
  id: string
  household_id: string
  name: string
  icon_name?: string | null
  location?: string | null
  base_unit_label: string
  base_unit_value: number | string
}

export type SupabaseBrandRow = {
  id: string
  item_id: string
  name: string
  package_type?: string | null
}

export type SupabaseStoreRow = {
  id: string
  household_id: string
  name: string
}

export type SupabasePurchaseRecordRow = {
  id: string
  household_id: string
  brand_id: string
  store_id: string
  purchase_date: string
  price_without_tax: number | string
  content_amount: number | string
  unit_price: number | string
  created_at?: string | null
}

export type SupabaseExportPayload = {
  households: SupabaseHouseholdRow[]
  items: SupabaseItemRow[]
  brands: SupabaseBrandRow[]
  stores: SupabaseStoreRow[]
  purchase_records: SupabasePurchaseRecordRow[]
}

export type FirestoreWriteOperation = {
  path: string
  data: Record<string, unknown>
}

export type MigrationPlan = {
  writes: FirestoreWriteOperation[]
  summary: {
    households: number
    items: number
    brands: number
    stores: number
    purchase_records: number
    skippedBrands: number
    skippedRecords: number
  }
  householdIds: string[]
}

const MAX_NUMERIC_VALUE = 100_000_000

function normalizePackageType(value: string | null | undefined): PackageType {
  return isPackageTypeValue(value) ? value : null
}

function normalizeRequiredName(value: string | null | undefined, maxLen: number, fallback: string): string {
  const trimmed = String(value ?? '').trim().slice(0, maxLen)
  return trimmed.length > 0 ? trimmed : fallback
}

function normalizePurchaseDate(value: string): string {
  const match = String(value ?? '').match(/^(\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))/)
  return match ? match[1] : '1970-01-01'
}

function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.min(value, MAX_NUMERIC_VALUE)
}

function parseTimestamp(value: string | null | undefined, fallback: Date): Date {
  if (!value) return fallback
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed
}

export function buildFirestoreMigrationPlan(
  payload: SupabaseExportPayload,
  now: Date = new Date()
): MigrationPlan {
  const writes: FirestoreWriteOperation[] = []
  const householdIds: string[] = []
  const validHouseholdIds = new Set<string>()
  const itemHouseholdMap = new Map<string, string>()
  const validBrandIdsByHousehold = new Map<string, Set<string>>()
  const validStoreIdsByHousehold = new Map<string, Set<string>>()

  for (const h of payload.households) {
    if (!h.id) continue
    validHouseholdIds.add(h.id)
    householdIds.push(h.id)
    writes.push({
      path: `households/${h.id}`,
      data: {
        name: normalizeRequiredName(h.name, 100, 'My Household'),
        created_by: 'migrated',
        created_at: now,
      },
    })
  }

  let itemsCount = 0
  for (const item of payload.items) {
    if (!item.id || !item.household_id || !validHouseholdIds.has(item.household_id)) continue
    const baseUnitValue = Number(item.base_unit_value)
    const normalizedBaseUnit =
      Number.isFinite(baseUnitValue) && baseUnitValue > 0
        ? Math.min(baseUnitValue, MAX_NUMERIC_VALUE)
        : 1

    itemHouseholdMap.set(item.id, item.household_id)
    writes.push({
      path: `households/${item.household_id}/items/${item.id}`,
      data: {
        name: normalizeRequiredName(item.name, 100, '名称未設定'),
        icon_name: item.icon_name ? String(item.icon_name).trim().slice(0, 50) || null : null,
        location: item.location ? String(item.location).trim().slice(0, 50) || null : null,
        base_unit_label: normalizeRequiredName(item.base_unit_label, 30, '1個'),
        base_unit_value: normalizedBaseUnit,
      },
    })
    itemsCount++
  }

  let brandsCount = 0
  let skippedBrands = 0
  for (const brand of payload.brands) {
    const householdId = itemHouseholdMap.get(brand.item_id)
    if (!brand.id || !brand.item_id || !householdId) {
      skippedBrands++
      continue
    }
    if (!validBrandIdsByHousehold.has(householdId)) {
      validBrandIdsByHousehold.set(householdId, new Set())
    }
    validBrandIdsByHousehold.get(householdId)!.add(brand.id)

    writes.push({
      path: `households/${householdId}/brands/${brand.id}`,
      data: {
        item_id: brand.item_id,
        name: normalizeRequiredName(brand.name, 100, '名称未設定'),
        package_type: normalizePackageType(brand.package_type),
      },
    })
    brandsCount++
  }

  let storesCount = 0
  for (const store of payload.stores) {
    if (!store.id || !store.household_id || !validHouseholdIds.has(store.household_id)) continue
    if (!validStoreIdsByHousehold.has(store.household_id)) {
      validStoreIdsByHousehold.set(store.household_id, new Set())
    }
    validStoreIdsByHousehold.get(store.household_id)!.add(store.id)

    writes.push({
      path: `households/${store.household_id}/stores/${store.id}`,
      data: {
        name: normalizeRequiredName(store.name, 100, '名称未設定'),
      },
    })
    storesCount++
  }

  let recordsCount = 0
  let skippedRecords = 0
  for (const record of payload.purchase_records) {
    if (
      !record.id ||
      !record.household_id ||
      !record.brand_id ||
      !record.store_id ||
      !validHouseholdIds.has(record.household_id) ||
      !validBrandIdsByHousehold.get(record.household_id)?.has(record.brand_id) ||
      !validStoreIdsByHousehold.get(record.household_id)?.has(record.store_id)
    ) {
      skippedRecords++
      continue
    }
    const priceWithoutTax = Number(record.price_without_tax)
    const contentAmount = Number(record.content_amount)
    const unitPrice = Number(record.unit_price)
    if (!Number.isFinite(contentAmount) || contentAmount <= 0 || contentAmount > MAX_NUMERIC_VALUE) {
      skippedRecords++
      continue
    }

    writes.push({
      path: `households/${record.household_id}/purchase_records/${record.id}`,
      data: {
        brand_id: record.brand_id,
        store_id: record.store_id,
        purchase_date: normalizePurchaseDate(record.purchase_date),
        price_without_tax: clampNonNegative(priceWithoutTax),
        content_amount: contentAmount,
        unit_price: clampNonNegative(unitPrice),
        created_at: parseTimestamp(record.created_at, now),
      },
    })
    recordsCount++
  }

  return {
    writes,
    summary: {
      households: householdIds.length,
      items: itemsCount,
      brands: brandsCount,
      stores: storesCount,
      purchase_records: recordsCount,
      skippedBrands,
      skippedRecords,
    },
    householdIds,
  }
}
