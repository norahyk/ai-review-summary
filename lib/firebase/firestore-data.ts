import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore'
import { getFirebaseErrorCode, translateFirestoreError } from '@/lib/firebase/firebase-errors'
import {
  isPackageTypeValue,
  PACKAGE_TYPES,
  PurchaseRecordNotFoundError,
  type Brand,
  type HouseholdRepository,
  type HouseholdSnapshot,
  type Item,
  type ItemPackSettingsPatch,
  type NewBrandInput,
  type NewItemInput,
  type NewPurchaseRecordInput,
  type NewStoreInput,
  type PackageType,
  type PackageTypeValue,
  type PurchaseRecord,
  type StoreDef,
  type UpdatePurchaseRecordInput,
} from '@/lib/domain'

export {
  isPackageTypeValue,
  PACKAGE_TYPES,
  type Brand,
  type Item,
  type ItemPackSettingsPatch,
  type NewBrandInput,
  type NewItemInput,
  type NewPurchaseRecordInput,
  type NewStoreInput,
  type PackageType,
  type PackageTypeValue,
  type PurchaseRecord,
  type StoreDef,
  type UpdatePurchaseRecordInput,
}

export const FIRESTORE_BATCH_LIMIT = 450

async function withFirestoreError<T>(actionLabel: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof PurchaseRecordNotFoundError) {
      throw error
    }
    console.error(`Firestore error (${actionLabel}):`, error)
    throw translateFirestoreError(error, actionLabel)
  }
}

async function deleteReferencesInBatches(db: Firestore, refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = writeBatch(db)
    const slice = refs.slice(i, i + FIRESTORE_BATCH_LIMIT)
    slice.forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

function normalizePackUnitLabel(label: unknown): string | null {
  if (typeof label !== 'string') return null
  const trimmed = label.trim()
  return trimmed ? trimmed : null
}

function mapItemDoc(id: string, data: Record<string, unknown>): Item {
  return {
    id,
    name: String(data.name ?? ''),
    icon_name: typeof data.icon_name === 'string' ? data.icon_name : null,
    location: typeof data.location === 'string' ? data.location : null,
    base_unit_label: String(data.base_unit_label ?? ''),
    base_unit_value: Number(data.base_unit_value ?? 1),
    pack_input_enabled: data.pack_input_enabled === true,
    pack_unit_label: normalizePackUnitLabel(data.pack_unit_label),
  }
}

export function createFirestoreHouseholdRepository(
  dbOrGetter: Firestore | (() => Firestore)
): HouseholdRepository {
  const resolveDb = (): Firestore =>
    typeof dbOrGetter === 'function' ? dbOrGetter() : dbOrGetter

  return {
    fetchSnapshot(householdId: string): Promise<HouseholdSnapshot> {
      return withFirestoreError('世帯データの読み込み', async () => {
        const db = resolveDb()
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

        const items: Item[] = itemsSnap.docs.map((d) => mapItemDoc(d.id, d.data()))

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
          const hasValidBreakdown =
            typeof data.unit_amount === 'number' &&
            Number.isFinite(data.unit_amount) &&
            data.unit_amount > 0 &&
            typeof data.pack_count === 'number' &&
            Number.isInteger(data.pack_count) &&
            data.pack_count >= 1
          return {
            id: d.id,
            brand_id: String(data.brand_id ?? ''),
            store_id: String(data.store_id ?? ''),
            price_without_tax: Number(data.price_without_tax ?? 0),
            content_amount: Number(data.content_amount ?? 0),
            ...(hasValidBreakdown
              ? {
                  unit_amount: data.unit_amount as number,
                  pack_count: data.pack_count as number,
                }
              : {}),
            unit_price: Number(data.unit_price ?? 0),
            purchase_date: String(data.purchase_date ?? ''),
          }
        })

        return { items, brands, stores, records }
      })
    },

    createItem(householdId: string, input: NewItemInput): Promise<Item> {
      return withFirestoreError('カテゴリの追加', async () => {
        const db = resolveDb()
        const payload = {
          name: input.name.trim(),
          icon_name: input.icon_name ?? null,
          location: normalizePackUnitLabel(input.location),
          base_unit_label: input.base_unit_label.trim(),
          base_unit_value: Number(input.base_unit_value),
          pack_input_enabled: Boolean(input.pack_input_enabled),
          pack_unit_label: normalizePackUnitLabel(input.pack_unit_label),
        }
        const ref = await addDoc(collection(db, 'households', householdId, 'items'), payload)
        return { id: ref.id, ...payload }
      })
    },

    updateItem(householdId: string, itemId: string, patch: ItemPackSettingsPatch): Promise<Item> {
      return withFirestoreError('カテゴリの更新', async () => {
        const db = resolveDb()
        const ref = doc(db, 'households', householdId, 'items', itemId)
        const payload: {
          location?: string | null
          pack_input_enabled: boolean
          pack_unit_label: string | null
        } = {
          ...(patch.location !== undefined
            ? { location: normalizePackUnitLabel(patch.location) }
            : {}),
          pack_input_enabled: Boolean(patch.pack_input_enabled),
          pack_unit_label: normalizePackUnitLabel(patch.pack_unit_label),
        }
        await updateDoc(ref, payload)
        const snap = await getDoc(ref)
        if (!snap.exists()) {
          throw new Error('更新対象のカテゴリが見つかりませんでした。')
        }
        return mapItemDoc(snap.id, snap.data())
      })
    },

    deleteItemCascade(householdId: string, itemId: string): Promise<void> {
      return withFirestoreError('カテゴリの削除', async () => {
        const db = resolveDb()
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
      })
    },

    createBrand(householdId: string, input: NewBrandInput): Promise<Brand> {
      return withFirestoreError('ブランドの追加', async () => {
        const db = resolveDb()
        const payload = {
          item_id: input.item_id,
          name: input.name.trim(),
          package_type: input.package_type ?? null,
        }
        const ref = await addDoc(collection(db, 'households', householdId, 'brands'), payload)
        return { id: ref.id, ...payload }
      })
    },

    deleteBrandCascade(householdId: string, brandId: string): Promise<void> {
      return withFirestoreError('ブランドの削除', async () => {
        const db = resolveDb()
        const recordsRef = collection(db, 'households', householdId, 'purchase_records')
        const recordsSnap = await getDocs(query(recordsRef, where('brand_id', '==', brandId)))
        const refsToDelete: DocumentReference[] = [
          ...recordsSnap.docs.map((r) => r.ref),
          doc(db, 'households', householdId, 'brands', brandId),
        ]
        await deleteReferencesInBatches(db, refsToDelete)
      })
    },

    createStore(householdId: string, input: NewStoreInput): Promise<StoreDef> {
      return withFirestoreError('店舗の追加', async () => {
        const db = resolveDb()
        const payload = {
          name: input.name.trim(),
        }
        const ref = await addDoc(collection(db, 'households', householdId, 'stores'), payload)
        return { id: ref.id, ...payload }
      })
    },

    deleteStoreCascade(householdId: string, storeId: string): Promise<void> {
      return withFirestoreError('店舗の削除', async () => {
        const db = resolveDb()
        const recordsRef = collection(db, 'households', householdId, 'purchase_records')
        const recordsSnap = await getDocs(query(recordsRef, where('store_id', '==', storeId)))
        const refsToDelete: DocumentReference[] = [
          ...recordsSnap.docs.map((r) => r.ref),
          doc(db, 'households', householdId, 'stores', storeId),
        ]
        await deleteReferencesInBatches(db, refsToDelete)
      })
    },

    createRecord(householdId: string, input: NewPurchaseRecordInput): Promise<PurchaseRecord> {
      return withFirestoreError('購入記録の保存', async () => {
        const db = resolveDb()
        const hasBreakdown = input.unit_amount !== undefined && input.pack_count !== undefined
        const breakdown = hasBreakdown
          ? {
              unit_amount: Number(input.unit_amount),
              pack_count: Math.trunc(Number(input.pack_count)),
            }
          : {}
        const payload = {
          brand_id: input.brand_id,
          store_id: input.store_id,
          purchase_date: input.purchase_date,
          price_without_tax: Number(input.price_without_tax),
          content_amount: Number(input.content_amount),
          ...breakdown,
          unit_price: Number(input.unit_price),
          created_at: serverTimestamp(),
        }
        const ref = await addDoc(
          collection(db, 'households', householdId, 'purchase_records'),
          payload
        )
        return {
          id: ref.id,
          brand_id: payload.brand_id,
          store_id: payload.store_id,
          purchase_date: payload.purchase_date,
          price_without_tax: payload.price_without_tax,
          content_amount: payload.content_amount,
          ...breakdown,
          unit_price: payload.unit_price,
        }
      })
    },

    updateRecord(
      householdId: string,
      recordId: string,
      input: UpdatePurchaseRecordInput
    ): Promise<PurchaseRecord> {
      return withFirestoreError('購入記録の更新', async () => {
        const db = resolveDb()
        const hasBreakdown = input.unit_amount !== undefined && input.pack_count !== undefined
        const breakdown = hasBreakdown
          ? {
              unit_amount: Number(input.unit_amount),
              pack_count: Math.trunc(Number(input.pack_count)),
            }
          : {}
        const baseFields = {
          brand_id: input.brand_id,
          store_id: input.store_id,
          purchase_date: input.purchase_date,
          price_without_tax: Number(input.price_without_tax),
          content_amount: Number(input.content_amount),
          unit_price: Number(input.unit_price),
        }
        const firestorePayload = hasBreakdown
          ? {
              ...baseFields,
              ...breakdown,
            }
          : {
              ...baseFields,
              unit_amount: deleteField(),
              pack_count: deleteField(),
            }
        const ref = doc(db, 'households', householdId, 'purchase_records', recordId)
        try {
          await runTransaction(db, async (tx) => {
            const snap = await tx.get(ref)
            if (!snap.exists()) {
              throw new PurchaseRecordNotFoundError()
            }
            tx.update(ref, firestorePayload)
          })
        } catch (error) {
          if (error instanceof PurchaseRecordNotFoundError) {
            throw error
          }
          if (getFirebaseErrorCode(error) === 'not-found') {
            throw new PurchaseRecordNotFoundError()
          }
          throw error
        }
        return {
          id: recordId,
          ...baseFields,
          ...breakdown,
        }
      })
    },

    deleteRecord(householdId: string, recordId: string): Promise<void> {
      return withFirestoreError('購入記録の削除', async () => {
        const db = resolveDb()
        await deleteDoc(doc(db, 'households', householdId, 'purchase_records', recordId))
      })
    },
  }
}
