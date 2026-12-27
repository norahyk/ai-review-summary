'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/app/providers/auth-provider'
import { getFirebaseDb } from '@/lib/firebase/client'
import {
  createHouseholdBrand,
  createHouseholdItem,
  createHouseholdRecord,
  createHouseholdStore,
  deleteHouseholdBrandCascade,
  deleteHouseholdItemCascade,
  deleteHouseholdStoreCascade,
  fetchHouseholdMasterData,
  type Brand,
  type Item,
  type NewBrandInput,
  type NewItemInput,
  type NewPurchaseRecordInput,
  type NewStoreInput,
  type PurchaseRecord,
  type StoreDef,
} from '@/lib/firebase/firestore-data'

export type { Brand, Item, PurchaseRecord, StoreDef }

export function useMasterData() {
  const { householdId, loading: authLoading } = useAuth()
  const [loadedHouseholdId, setLoadedHouseholdId] = useState<string | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [stores, setStores] = useState<StoreDef[]>([])
  const [records, setRecords] = useState<PurchaseRecord[]>([])
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (authLoading || !householdId) {
      return
    }

    let cancelled = false
    const db = getFirebaseDb()

    fetchHouseholdMasterData(db, householdId)
      .then((data) => {
        if (cancelled) return
        setItems(data.items)
        setBrands(data.brands)
        setStores(data.stores)
        setRecords(data.records)
        setLoadedHouseholdId(householdId)
      })
      .catch((error) => {
        if (cancelled) return
        console.error('Error fetching master data:', error)
        setItems([])
        setBrands([])
        setStores([])
        setRecords([])
        setLoadedHouseholdId(householdId)
      })

    return () => {
      cancelled = true
    }
  }, [authLoading, householdId, reloadToken])

  const refetch = useCallback(() => {
    setReloadToken((n) => n + 1)
  }, [])

  const loading = authLoading || (Boolean(householdId) && loadedHouseholdId !== householdId)
  const activeItems = householdId ? items : []
  const activeBrands = householdId ? brands : []
  const activeStores = householdId ? stores : []
  const activeRecords = householdId ? records : []

  const runHouseholdOp = useCallback(
    async <T,>(label: string, fn: (db: ReturnType<typeof getFirebaseDb>, hid: string) => Promise<T>): Promise<T | null> => {
      if (!householdId) return null
      try {
        return await fn(getFirebaseDb(), householdId)
      } catch (error) {
        console.error(`Error ${label}:`, error)
        return null
      }
    },
    [householdId]
  )

  const addRecord = useCallback(
    async (record: NewPurchaseRecordInput) => {
      const created = await runHouseholdOp('adding record', (db, hid) =>
        createHouseholdRecord(db, hid, record)
      )
      if (created) {
        setRecords((prev) =>
          [created, ...prev].sort(
            (a, b) => new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime()
          )
        )
      }
      return created
    },
    [runHouseholdOp]
  )

  const addBrand = useCallback(
    async (brand: NewBrandInput) => {
      const created = await runHouseholdOp('adding brand', (db, hid) =>
        createHouseholdBrand(db, hid, brand)
      )
      if (created) {
        setBrands((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      }
      return created
    },
    [runHouseholdOp]
  )

  const deleteBrand = useCallback(
    async (brandId: string) => {
      const result = await runHouseholdOp('deleting brand', async (db, hid) => {
        await deleteHouseholdBrandCascade(db, hid, brandId)
        return true
      })
      if (result) {
        setBrands((prev) => prev.filter((b) => b.id !== brandId))
        setRecords((prev) => prev.filter((r) => r.brand_id !== brandId))
      }
    },
    [runHouseholdOp]
  )

  const addItem = useCallback(
    async (item: NewItemInput) => {
      const created = await runHouseholdOp('adding item', (db, hid) =>
        createHouseholdItem(db, hid, item)
      )
      if (created) {
        setItems((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      }
      return created
    },
    [runHouseholdOp]
  )

  const deleteItem = useCallback(
    async (itemId: string) => {
      const deletedBrandIds = await runHouseholdOp('deleting item', (db, hid) =>
        deleteHouseholdItemCascade(db, hid, itemId)
      )
      if (deletedBrandIds) {
        const removedBrandIds = new Set(deletedBrandIds)
        setItems((prev) => prev.filter((i) => i.id !== itemId))
        setBrands((prev) => prev.filter((b) => b.item_id !== itemId))
        setRecords((prev) => prev.filter((r) => !removedBrandIds.has(r.brand_id)))
      }
    },
    [runHouseholdOp]
  )

  const addStore = useCallback(
    async (store: NewStoreInput) => {
      const created = await runHouseholdOp('adding store', (db, hid) =>
        createHouseholdStore(db, hid, store)
      )
      if (created) {
        setStores((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      }
      return created
    },
    [runHouseholdOp]
  )

  const deleteStore = useCallback(
    async (storeId: string) => {
      const result = await runHouseholdOp('deleting store', async (db, hid) => {
        await deleteHouseholdStoreCascade(db, hid, storeId)
        return true
      })
      if (result) {
        setStores((prev) => prev.filter((s) => s.id !== storeId))
        setRecords((prev) => prev.filter((r) => r.store_id !== storeId))
      }
    },
    [runHouseholdOp]
  )

  return {
    loading,
    items: activeItems,
    brands: activeBrands,
    stores: activeStores,
    records: activeRecords,
    refetch,
    addRecord,
    addBrand,
    deleteBrand,
    addItem,
    deleteItem,
    addStore,
    deleteStore,
  }
}
