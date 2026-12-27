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

const VALID_PACKAGE_TYPES = new Set(['bottle', 'refill', 'box'])

function normalizePackageType(value: string | null | undefined): 'bottle' | 'refill' | 'box' | null {
  if (typeof value === 'string' && VALID_PACKAGE_TYPES.has(value)) {
    return value as 'bottle' | 'refill' | 'box'
  }
  return null
}

function normalizePurchaseDate(value: string): string {
  const match = String(value ?? '').match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : '1970-01-01'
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
  const itemHouseholdMap = new Map<string, string>()

  for (const h of payload.households) {
    if (!h.id) continue
    householdIds.push(h.id)
    writes.push({
      path: `households/${h.id}`,
      data: {
        name: (h.name || 'My Household').slice(0, 100),
        created_by: 'migrated',
        created_at: now,
      },
    })
  }

  let itemsCount = 0
  for (const item of payload.items) {
    if (!item.id || !item.household_id) continue
    const baseUnitValue = Number(item.base_unit_value)
    itemHouseholdMap.set(item.id, item.household_id)
    writes.push({
      path: `households/${item.household_id}/items/${item.id}`,
      data: {
        name: String(item.name || '').slice(0, 100),
        icon_name: item.icon_name ? String(item.icon_name).slice(0, 50) : null,
        location: item.location ? String(item.location).slice(0, 50) : null,
        base_unit_label: String(item.base_unit_label || '1個').slice(0, 30),
        base_unit_value: Number.isFinite(baseUnitValue) && baseUnitValue > 0 ? baseUnitValue : 1,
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
    writes.push({
      path: `households/${householdId}/brands/${brand.id}`,
      data: {
        item_id: brand.item_id,
        name: String(brand.name || '').slice(0, 100),
        package_type: normalizePackageType(brand.package_type),
      },
    })
    brandsCount++
  }

  let storesCount = 0
  for (const store of payload.stores) {
    if (!store.id || !store.household_id) continue
    writes.push({
      path: `households/${store.household_id}/stores/${store.id}`,
      data: {
        name: String(store.name || '').slice(0, 100),
      },
    })
    storesCount++
  }

  let recordsCount = 0
  let skippedRecords = 0
  for (const record of payload.purchase_records) {
    if (!record.id || !record.household_id || !record.brand_id || !record.store_id) {
      skippedRecords++
      continue
    }
    const priceWithoutTax = Number(record.price_without_tax)
    const contentAmount = Number(record.content_amount)
    const unitPrice = Number(record.unit_price)
    if (!Number.isFinite(contentAmount) || contentAmount <= 0) {
      skippedRecords++
      continue
    }

    writes.push({
      path: `households/${record.household_id}/purchase_records/${record.id}`,
      data: {
        brand_id: record.brand_id,
        store_id: record.store_id,
        purchase_date: normalizePurchaseDate(record.purchase_date),
        price_without_tax: Number.isFinite(priceWithoutTax) && priceWithoutTax >= 0 ? priceWithoutTax : 0,
        content_amount: contentAmount,
        unit_price: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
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
