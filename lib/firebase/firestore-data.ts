import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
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
      })
    },

    createItem(householdId: string, input: NewItemInput): Promise<Item> {
      return withFirestoreError('カテゴリの追加', async () => {
        const db = resolveDb()
        const payload = {
          name: input.name.trim(),
          icon_name: input.icon_name ?? null,
          location: input.location ?? null,
          base_unit_label: input.base_unit_label.trim(),
          base_unit_value: Number(input.base_unit_value),
        }
        const ref = await addDoc(collection(db, 'households', householdId, 'items'), payload)
        return { id: ref.id, ...payload }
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
        const payload = {
          brand_id: input.brand_id,
          store_id: input.store_id,
          purchase_date: input.purchase_date,
          price_without_tax: Number(input.price_without_tax),
          content_amount: Number(input.content_amount),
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
        const payload = {
          brand_id: input.brand_id,
          store_id: input.store_id,
          purchase_date: input.purchase_date,
          price_without_tax: Number(input.price_without_tax),
          content_amount: Number(input.content_amount),
          unit_price: Number(input.unit_price),
        }
        try {
          await updateDoc(
            doc(db, 'households', householdId, 'purchase_records', recordId),
            payload
          )
        } catch (error) {
          if (getFirebaseErrorCode(error) === 'not-found') {
            throw new PurchaseRecordNotFoundError()
          }
          throw error
        }
        return {
          id: recordId,
          ...payload,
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
