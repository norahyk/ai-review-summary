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

  const addRecord = useCallback(
    async (record: NewPurchaseRecordInput) => {
      if (!householdId) return null
      try {
        const db = getFirebaseDb()
        const created = await createHouseholdRecord(db, householdId, record)
        setRecords((prev) =>
          [created, ...prev].sort(
            (a, b) => new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime()
          )
        )
        return created
      } catch (error) {
        console.error('Error adding record:', error)
        return null
      }
    },
    [householdId]
  )

  const addBrand = useCallback(
    async (brand: NewBrandInput) => {
      if (!householdId) return null
      try {
        const db = getFirebaseDb()
        const created = await createHouseholdBrand(db, householdId, brand)
        setBrands((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
        return created
      } catch (error) {
        console.error('Error adding brand:', error)
        return null
      }
    },
    [householdId]
  )

  const deleteBrand = useCallback(
    async (brandId: string) => {
      if (!householdId) return
      try {
        const db = getFirebaseDb()
        await deleteHouseholdBrandCascade(db, householdId, brandId)
        setBrands((prev) => prev.filter((b) => b.id !== brandId))
        setRecords((prev) => prev.filter((r) => r.brand_id !== brandId))
      } catch (error) {
        console.error('Error deleting brand:', error)
      }
    },
    [householdId]
  )

  const addItem = useCallback(
    async (item: NewItemInput) => {
      if (!householdId) return null
      try {
        const db = getFirebaseDb()
        const created = await createHouseholdItem(db, householdId, item)
        setItems((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
        return created
      } catch (error) {
        console.error('Error adding item:', error)
        return null
      }
    },
    [householdId]
  )

  const deleteItem = useCallback(
    async (itemId: string) => {
      if (!householdId) return
      try {
        const db = getFirebaseDb()
        await deleteHouseholdItemCascade(db, householdId, itemId)
        const removedBrandIds = new Set(brands.filter((b) => b.item_id === itemId).map((b) => b.id))
        setItems((prev) => prev.filter((i) => i.id !== itemId))
        setBrands((prev) => prev.filter((b) => b.item_id !== itemId))
        setRecords((prev) => prev.filter((r) => !removedBrandIds.has(r.brand_id)))
      } catch (error) {
        console.error('Error deleting item:', error)
      }
    },
    [householdId, brands]
  )

  const addStore = useCallback(
    async (store: NewStoreInput) => {
      if (!householdId) return null
      try {
        const db = getFirebaseDb()
        const created = await createHouseholdStore(db, householdId, store)
        setStores((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
        return created
      } catch (error) {
        console.error('Error adding store:', error)
        return null
      }
    },
    [householdId]
  )

  const deleteStore = useCallback(
    async (storeId: string) => {
      if (!householdId) return
      try {
        const db = getFirebaseDb()
        await deleteHouseholdStoreCascade(db, householdId, storeId)
        setStores((prev) => prev.filter((s) => s.id !== storeId))
        setRecords((prev) => prev.filter((r) => r.store_id !== storeId))
      } catch (error) {
        console.error('Error deleting store:', error)
      }
    },
    [householdId]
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
