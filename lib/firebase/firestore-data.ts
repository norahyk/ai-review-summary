import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore'

export const PACKAGE_TYPES = ['bottle', 'refill', 'box'] as const
export type PackageTypeValue = (typeof PACKAGE_TYPES)[number]
export type PackageType = PackageTypeValue | null

export function isPackageTypeValue(value: unknown): value is PackageTypeValue {
  return typeof value === 'string' && (PACKAGE_TYPES as readonly string[]).includes(value)
}

export type Item = {
  id: string
  name: string
  icon_name?: string | null
  location?: string | null
  base_unit_label: string
  base_unit_value: number
}

export type Brand = {
  id: string
  item_id: string
  name: string
  package_type?: PackageType
}

export type StoreDef = {
  id: string
  name: string
}

export type PurchaseRecord = {
  id: string
  brand_id: string
  store_id: string
  price_without_tax: number
  content_amount: number
  unit_price: number
  purchase_date: string
}

export type NewItemInput = Omit<Item, 'id'>
export type NewBrandInput = Omit<Brand, 'id'>
export type NewStoreInput = Omit<StoreDef, 'id'>
export type NewPurchaseRecordInput = Omit<PurchaseRecord, 'id'>

export const FIRESTORE_BATCH_LIMIT = 450

async function deleteReferencesInBatches(db: Firestore, refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = writeBatch(db)
    const slice = refs.slice(i, i + FIRESTORE_BATCH_LIMIT)
    slice.forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

export async function fetchHouseholdMasterData(db: Firestore, householdId: string) {
  const itemsRef = collection(db, 'households', householdId, 'items')
  const brandsRef = collection(db, 'households', householdId, 'brands')
  const storesRef = collection(db, 'households', householdId, 'stores')
  const recordsRef = collection(db, 'households', householdId, 'purchase_records')

  const [itemsSnap, brandsSnap, storesSnap, recordsSnap] = await Promise.all([
    getDocs(query(itemsRef, orderBy('name'))),
    getDocs(query(brandsRef, orderBy('name'))),
    getDocs(query(storesRef, orderBy('name'))),
    getDocs(query(recordsRef, orderBy('purchase_date', 'desc'))),
  ])

  const items: Item[] = itemsSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      name: String(data.name ?? ''),
      icon_name: data.icon_name ?? null,
      location: data.location ?? null,
      base_unit_label: String(data.base_unit_label ?? ''),
      base_unit_value: Number(data.base_unit_value ?? 1),
    }
  })

  const brands: Brand[] = brandsSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      item_id: String(data.item_id ?? ''),
      name: String(data.name ?? ''),
      package_type: isPackageTypeValue(data.package_type) ? data.package_type : null,
    }
  })

  const stores: StoreDef[] = storesSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      name: String(data.name ?? ''),
    }
  })

  const records: PurchaseRecord[] = recordsSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      brand_id: String(data.brand_id ?? ''),
      store_id: String(data.store_id ?? ''),
      price_without_tax: Number(data.price_without_tax ?? 0),
      content_amount: Number(data.content_amount ?? 0),
      unit_price: Number(data.unit_price ?? 0),
      purchase_date: String(data.purchase_date ?? ''),
    }
  })

  return { items, brands, stores, records }
}

export async function createHouseholdItem(
  db: Firestore,
  householdId: string,
  input: NewItemInput
): Promise<Item> {
  const payload = {
    name: input.name.trim(),
    icon_name: input.icon_name ?? null,
    location: input.location ?? null,
    base_unit_label: input.base_unit_label.trim(),
    base_unit_value: Number(input.base_unit_value),
  }
  const ref = await addDoc(collection(db, 'households', householdId, 'items'), payload)
  return { id: ref.id, ...payload }
}

export async function deleteHouseholdItemCascade(
  db: Firestore,
  householdId: string,
  itemId: string
): Promise<string[]> {
  const brandsRef = collection(db, 'households', householdId, 'brands')
  const recordsRef = collection(db, 'households', householdId, 'purchase_records')

  const brandsSnap = await getDocs(query(brandsRef, where('item_id', '==', itemId)))
  const recordSnaps = await Promise.all(
    brandsSnap.docs.map((brandDoc) =>
      getDocs(query(recordsRef, where('brand_id', '==', brandDoc.id)))
    )
  )

  // Delete children before parents (records -> brands -> item) so partial batch failure never leaves orphans
  const refsToDelete: DocumentReference[] = [
    ...recordSnaps.flatMap((snap) => snap.docs.map((r) => r.ref)),
    ...brandsSnap.docs.map((b) => b.ref),
    doc(db, 'households', householdId, 'items', itemId),
  ]

  await deleteReferencesInBatches(db, refsToDelete)
  return brandsSnap.docs.map((b) => b.id)
}

export async function createHouseholdBrand(
  db: Firestore,
  householdId: string,
  input: NewBrandInput
): Promise<Brand> {
  const payload = {
    item_id: input.item_id,
    name: input.name.trim(),
    package_type: input.package_type ?? null,
  }
  const ref = await addDoc(collection(db, 'households', householdId, 'brands'), payload)
  return { id: ref.id, ...payload }
}

export async function deleteHouseholdBrandCascade(
  db: Firestore,
  householdId: string,
  brandId: string
): Promise<void> {
  const recordsRef = collection(db, 'households', householdId, 'purchase_records')
  const recordsSnap = await getDocs(query(recordsRef, where('brand_id', '==', brandId)))
  const refsToDelete: DocumentReference[] = [
    ...recordsSnap.docs.map((r) => r.ref),
    doc(db, 'households', householdId, 'brands', brandId),
  ]
  await deleteReferencesInBatches(db, refsToDelete)
}

export async function createHouseholdStore(
  db: Firestore,
  householdId: string,
  input: NewStoreInput
): Promise<StoreDef> {
  const payload = {
    name: input.name.trim(),
  }
  const ref = await addDoc(collection(db, 'households', householdId, 'stores'), payload)
  return { id: ref.id, ...payload }
}

export async function deleteHouseholdStoreCascade(
  db: Firestore,
  householdId: string,
  storeId: string
): Promise<void> {
  const recordsRef = collection(db, 'households', householdId, 'purchase_records')
  const recordsSnap = await getDocs(query(recordsRef, where('store_id', '==', storeId)))
  const refsToDelete: DocumentReference[] = [
    ...recordsSnap.docs.map((r) => r.ref),
    doc(db, 'households', householdId, 'stores', storeId),
  ]
  await deleteReferencesInBatches(db, refsToDelete)
}

export async function createHouseholdRecord(
  db: Firestore,
  householdId: string,
  input: NewPurchaseRecordInput
): Promise<PurchaseRecord> {
  const payload = {
    brand_id: input.brand_id,
    store_id: input.store_id,
    purchase_date: input.purchase_date,
    price_without_tax: Number(input.price_without_tax),
    content_amount: Number(input.content_amount),
    unit_price: Number(input.unit_price),
    created_at: serverTimestamp(),
  }
  const ref = await addDoc(collection(db, 'households', householdId, 'purchase_records'), payload)
  return {
    id: ref.id,
    brand_id: payload.brand_id,
    store_id: payload.store_id,
    purchase_date: payload.purchase_date,
    price_without_tax: payload.price_without_tax,
    content_amount: payload.content_amount,
    unit_price: payload.unit_price,
  }
}
