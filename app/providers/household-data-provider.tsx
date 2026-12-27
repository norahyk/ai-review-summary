'use client'

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAuth } from '@/app/providers/auth-provider'
import { getFirebaseDb } from '@/lib/firebase/client'
import { createFirestoreHouseholdRepository } from '@/lib/firebase/firestore-data'
import {
  createHouseholdStore,
  type Brand,
  type HouseholdCreateResult,
  type HouseholdDeleteResult,
  type HouseholdMutationResult,
  type Item,
  type ItemPackSettingsPatch,
  type NewBrandInput,
  type NewItemInput,
  type NewPurchaseRecordInput,
  type NewStoreInput,
  type PriceBook,
  type PurchaseRecord,
  type StoreDef,
  type UpdatePurchaseRecordInput,
} from '@/lib/domain'

export type HouseholdDataContextValue = {
  loading: boolean
  error: string | null
  items: readonly Item[]
  brands: readonly Brand[]
  stores: readonly StoreDef[]
  records: readonly PurchaseRecord[]
  priceBook: PriceBook
  refetch: () => Promise<void>
  addItem: (input: NewItemInput) => Promise<HouseholdCreateResult<Item>>
  updateItem: (itemId: string, patch: ItemPackSettingsPatch) => Promise<HouseholdMutationResult<Item>>
  deleteItem: (itemId: string) => Promise<HouseholdDeleteResult>
  addBrand: (input: NewBrandInput) => Promise<HouseholdCreateResult<Brand>>
  deleteBrand: (brandId: string) => Promise<HouseholdDeleteResult>
  addStore: (input: NewStoreInput) => Promise<HouseholdCreateResult<StoreDef>>
  deleteStore: (storeId: string) => Promise<HouseholdDeleteResult>
  addRecord: (input: NewPurchaseRecordInput) => Promise<HouseholdCreateResult<PurchaseRecord>>
  updateRecord: (
    recordId: string,
    input: UpdatePurchaseRecordInput
  ) => Promise<HouseholdMutationResult<PurchaseRecord>>
  deleteRecord: (recordId: string) => Promise<HouseholdDeleteResult>
}

const HouseholdDataContext = createContext<HouseholdDataContextValue | null>(null)

export function HouseholdDataProvider({ children }: { children: React.ReactNode }) {
  const { householdId, loading: authLoading } = useAuth()

  const [store] = useState(() =>
    createHouseholdStore(createFirestoreHouseholdRepository(getFirebaseDb), {
      initialLoading: authLoading,
    })
  )

  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)

  useEffect(() => {
    void store.syncAuth(authLoading, householdId)
  }, [store, authLoading, householdId])

  const effectiveLoading =
    authLoading || state.loading || (Boolean(householdId) && state.householdId !== householdId)

  const value = useMemo<HouseholdDataContextValue>(
    () => ({
      loading: effectiveLoading,
      error: effectiveLoading ? null : state.error,
      items: state.snapshot.items,
      brands: state.snapshot.brands,
      stores: state.snapshot.stores,
      records: state.snapshot.records,
      priceBook: state.priceBook,
      refetch: store.refetch,
      addItem: store.addItem,
      updateItem: store.updateItem,
      deleteItem: store.deleteItem,
      addBrand: store.addBrand,
      deleteBrand: store.deleteBrand,
      addStore: store.addStore,
      deleteStore: store.deleteStore,
      addRecord: store.addRecord,
      updateRecord: store.updateRecord,
      deleteRecord: store.deleteRecord,
    }),
    [effectiveLoading, state, store]
  )

  return (
    <HouseholdDataContext.Provider value={value}>
      {children}
    </HouseholdDataContext.Provider>
  )
}

export function useHouseholdData(): HouseholdDataContextValue {
  const context = useContext(HouseholdDataContext)
  if (!context) {
    throw new Error('useHouseholdData must be used within a HouseholdDataProvider')
  }
  return context
}
