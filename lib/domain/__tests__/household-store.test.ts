import { describe, expect, it } from 'bun:test'
import {
  createHouseholdStore,
  createInMemoryHouseholdRepository,
  normalizeItemSettingsPatch,
  normalizeNewItemPayload,
  PurchaseRecordNotFoundError,
  type HouseholdRepository,
  type HouseholdSnapshot,
  type ItemSettingsPatch,
} from '../index'

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const SEED_HOUSEHOLD_A: Partial<HouseholdSnapshot> = {
  items: [
    {
      id: 'item-shampoo',
      name: 'シャンプー',
      location: 'お風呂',
      base_unit_label: '100ml',
      base_unit_value: 100,
    },
    {
      id: 'item-detergent',
      name: '食器洗剤',
      location: 'キッチン',
      base_unit_label: '100ml',
      base_unit_value: 100,
    },
  ],
  brands: [
    {
      id: 'brand-cucute',
      item_id: 'item-detergent',
      name: 'キュキュット',
      package_type: 'refill',
    },
    {
      id: 'brand-merit',
      item_id: 'item-shampoo',
      name: 'メリット',
      package_type: 'bottle',
    },
  ],
  stores: [
    { id: 'store-tsuruha', name: 'ツルハ' },
    { id: 'store-cosmos', name: 'コスモス' },
  ],
  records: [
    {
      id: 'rec-detergent-1',
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 280,
      content_amount: 700,
      unit_price: 40,
      purchase_date: '2026-11-01',
    },
    {
      id: 'rec-shampoo-1',
      brand_id: 'brand-merit',
      store_id: 'store-tsuruha',
      price_without_tax: 500,
      content_amount: 480,
      unit_price: 104.2,
      purchase_date: '2026-12-01',
    },
  ],
}

describe('HouseholdStore lifecycle & error handling', () => {
  it('stays idle while authLoading or logged out, loads once per householdId, and supports refetch', async () => {
    const baseRepo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    let fetchCount = 0
    const repo: HouseholdRepository = {
      ...baseRepo,
      async fetchSnapshot(hid) {
        fetchCount += 1
        return baseRepo.fetchSnapshot(hid)
      },
    }

    const store = createHouseholdStore(repo, { initialLoading: true })
    let notifications = 0
    const unsubscribe = store.subscribe(() => {
      notifications += 1
    })

    // While auth is loading, do not fetch
    await store.syncAuth(true, null)
    expect(store.getState().loading).toBe(true)
    expect(fetchCount).toBe(0)

    // Logged out clears loading without fetching
    await store.syncAuth(false, null)
    expect(store.getState().loading).toBe(false)
    expect(store.getState().householdId).toBeNull()
    expect(fetchCount).toBe(0)

    // First load for hh-a
    await store.syncAuth(false, 'hh-a')
    expect(fetchCount).toBe(1)
    expect(store.getState().loading).toBe(false)
    expect(store.getState().error).toBeNull()
    expect(store.getState().snapshot.items).toHaveLength(2)
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual([
      'rec-shampoo-1',
      'rec-detergent-1',
    ])
    expect(store.getState().priceBook.listPurchaseHistory().map((h) => h.id)).toEqual([
      'rec-shampoo-1',
      'rec-detergent-1',
    ])

    // Repeated syncAuth with same householdId is idempotent
    await store.syncAuth(false, 'hh-a')
    expect(fetchCount).toBe(1)

    // Explicit refetch fetches again
    await store.refetch()
    expect(fetchCount).toBe(2)
    expect(notifications).toBeGreaterThan(0)
    unsubscribe()
  })

  it('surfaces load errors explicitly instead of presenting an empty household, and recovers on refetch', async () => {
    const baseRepo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    let shouldFail = true
    const repo: HouseholdRepository = {
      ...baseRepo,
      async fetchSnapshot(hid) {
        if (shouldFail) {
          throw new Error('通信エラーにより世帯データの読み込みに失敗しました。')
        }
        return baseRepo.fetchSnapshot(hid)
      },
    }

    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    expect(store.getState().loading).toBe(false)
    expect(store.getState().error).toBe('通信エラーにより世帯データの読み込みに失敗しました。')
    expect(store.getState().snapshot.items).toEqual([])

    shouldFail = false
    await store.refetch()
    expect(store.getState().error).toBeNull()
    expect(store.getState().snapshot.items).toHaveLength(2)
  })

  it('ignores stale fetch responses and stale mutations when switching households or signing out', async () => {
    const deferredFetchA = createDeferred<HouseholdSnapshot>()
    const deferredCreateA = createDeferred<void>()
    const baseRepo = createInMemoryHouseholdRepository({
      'hh-a': SEED_HOUSEHOLD_A,
      'hh-b': {
        items: [
          {
            id: 'item-b',
            name: '洗濯洗剤',
            location: 'ランドリー',
            base_unit_label: '100g',
            base_unit_value: 100,
          },
        ],
      },
    })

    let interceptFetchA = true
    const repo: HouseholdRepository = {
      ...baseRepo,
      fetchSnapshot(hid) {
        if (hid === 'hh-a' && interceptFetchA) {
          interceptFetchA = false
          return deferredFetchA.promise
        }
        return baseRepo.fetchSnapshot(hid)
      },
      async createStore(hid, input) {
        if (hid === 'hh-a') {
          await deferredCreateA.promise
        }
        return baseRepo.createStore(hid, input)
      },
    }

    const store = createHouseholdStore(repo)

    // Start slow fetch for hh-a, then switch to hh-b before it resolves
    const fetchAPromise = store.syncAuth(false, 'hh-a')
    await store.syncAuth(false, 'hh-b')
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.items.map((i) => i.id)).toEqual(['item-b'])

    // Late resolution of hh-a must NOT clobber hh-b
    deferredFetchA.resolve(await baseRepo.fetchSnapshot('hh-a'))
    await fetchAPromise
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.items.map((i) => i.id)).toEqual(['item-b'])

    // Now load hh-a, start slow createStore, switch to hh-b mid-flight
    await store.syncAuth(false, 'hh-a')
    const createPromise = store.addStore({ name: 'ウエルシア' })
    await store.syncAuth(false, 'hh-b')
    deferredCreateA.resolve()

    const createResult = await createPromise
    expect(createResult.ok).toBe(false)
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.stores).toEqual([])

    // Sign out clears snapshot and error
    await store.syncAuth(false, null)
    expect(store.getState().householdId).toBeNull()
    expect(store.getState().snapshot.items).toEqual([])
  })
})

describe('HouseholdStore mutations, cascade deletes & PriceBook sync', () => {
  it('applies creates and cascade deletes consistently and keeps PriceBook in sync', async () => {
    const repo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    // Add item, brand, store, and record
    const itemRes = await store.addItem({
      name: 'キッチンペーパー',
      location: 'キッチン',
      base_unit_label: '100カット',
      base_unit_value: 100,
    })
    expect(itemRes.ok).toBe(true)
    if (!itemRes.ok) return

    const brandRes = await store.addBrand({
      item_id: itemRes.data.id,
      name: 'スコッティ',
      package_type: 'box',
    })
    expect(brandRes.ok).toBe(true)
    if (!brandRes.ok) return

    const storeRes = await store.addStore({ name: 'エバグリーン' })
    expect(storeRes.ok).toBe(true)
    if (!storeRes.ok) return

    const recordRes = await store.addRecord({
      brand_id: brandRes.data.id,
      store_id: storeRes.data.id,
      price_without_tax: 240,
      content_amount: 200,
      unit_price: 120,
      purchase_date: '2026-12-27',
    })
    expect(recordRes.ok).toBe(true)
    if (!recordRes.ok) return

    // PriceBook reflects newly added entities immediately
    expect(store.getState().priceBook.listPurchaseHistory()[0]).toMatchObject({
      id: recordRes.data.id,
      formattedBrandName: 'スコッティ (箱)',
      storeName: 'エバグリーン',
    })

    // Cascade delete item -> removes item, its brand, AND its purchase record
    const delItemRes = await store.deleteItem(itemRes.data.id)
    expect(delItemRes).toEqual({ ok: true })
    expect(store.getState().snapshot.items.some((i) => i.id === itemRes.data.id)).toBe(false)
    expect(store.getState().snapshot.brands.some((b) => b.id === brandRes.data.id)).toBe(false)
    expect(store.getState().snapshot.records.some((r) => r.id === recordRes.data.id)).toBe(false)
    expect(repo.getStoredSnapshot('hh-a').records.some((r) => r.id === recordRes.data.id)).toBe(
      false
    )

    // Cascade delete brand -> removes brand and its purchase records
    const delBrandRes = await store.deleteBrand('brand-cucute')
    expect(delBrandRes).toEqual({ ok: true })
    expect(store.getState().snapshot.brands.some((b) => b.id === 'brand-cucute')).toBe(false)
    expect(store.getState().snapshot.records.some((r) => r.id === 'rec-detergent-1')).toBe(false)

    // Cascade delete store -> removes store and remaining record for that store
    const delStoreRes = await store.deleteStore('store-tsuruha')
    expect(delStoreRes).toEqual({ ok: true })
    expect(store.getState().snapshot.stores.some((s) => s.id === 'store-tsuruha')).toBe(false)
    expect(store.getState().snapshot.records.some((r) => r.id === 'rec-shampoo-1')).toBe(false)
    expect(store.getState().priceBook.listPurchaseHistory()).toEqual([])
  })

  it('returns error results without corrupting local state when unauthenticated or repository fails', async () => {
    const baseRepo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const repo: HouseholdRepository = {
      ...baseRepo,
      async deleteItemCascade() {
        throw new Error('カテゴリの削除に失敗しました。アクセス権限がないか、入力内容が制限を超えています。')
      },
      async createRecord() {
        throw new Error('購入記録の保存に失敗しました。')
      },
    }

    const store = createHouseholdStore(repo)

    // Calling mutation without loaded householdId fails cleanly
    const noHouseholdRes = await store.addStore({ name: 'テスト店' })
    expect(noHouseholdRes.ok).toBe(false)

    await store.syncAuth(false, 'hh-a')
    const beforeItems = store.getState().snapshot.items.map((i) => i.id)
    const beforeRecords = store.getState().snapshot.records.map((r) => r.id)

    const delFail = await store.deleteItem('item-detergent')
    expect(delFail).toEqual({
      ok: false,
      error: 'カテゴリの削除に失敗しました。アクセス権限がないか、入力内容が制限を超えています。',
    })
    expect(store.getState().snapshot.items.map((i) => i.id)).toEqual(beforeItems)

    const recFail = await store.addRecord({
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 250,
      content_amount: 700,
      unit_price: 35.7,
      purchase_date: '2026-12-27',
    })
    expect(recFail).toEqual({
      ok: false,
      error: '購入記録の保存に失敗しました。',
    })
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(beforeRecords)
  })

  it('updates and deletes purchase records immutably, preserves purchase_date descending order, and syncs PriceBook benchmarks and search immediately', async () => {
    const repo = createInMemoryHouseholdRepository({
      'hh-a': {
        ...SEED_HOUSEHOLD_A,
        brands: [
          ...(SEED_HOUSEHOLD_A.brands ?? []),
          {
            id: 'brand-cucute-bottle',
            item_id: 'item-detergent',
            name: 'キュキュット',
            package_type: 'bottle',
          },
        ],
        records: [
          ...(SEED_HOUSEHOLD_A.records ?? []),
          {
            id: 'rec-detergent-2',
            brand_id: 'brand-cucute',
            store_id: 'store-tsuruha',
            price_without_tax: 210,
            content_amount: 700,
            unit_price: 30,
            purchase_date: '2026-10-01',
          },
        ],
      },
    })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    const beforeRecordsRef = store.getState().snapshot.records

    // Update rec-detergent-1 with a newer purchase_date (moves to top), different brand, store, and lower unit_price
    const updateRes = await store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute-bottle',
      store_id: 'store-tsuruha',
      price_without_tax: 150,
      content_amount: 500,
      unit_price: 30,
      purchase_date: '2026-12-20',
    })
    expect(updateRes).toEqual({
      ok: true,
      data: {
        id: 'rec-detergent-1',
        brand_id: 'brand-cucute-bottle',
        store_id: 'store-tsuruha',
        price_without_tax: 150,
        content_amount: 500,
        unit_price: 30,
        purchase_date: '2026-12-20',
      },
    })

    // Snapshot records array is replaced immutably and re-sorted by purchase_date desc
    expect(store.getState().snapshot.records).not.toBe(beforeRecordsRef)
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual([
      'rec-detergent-1',
      'rec-shampoo-1',
      'rec-detergent-2',
    ])
    expect(repo.getStoredSnapshot('hh-a').records.find((r) => r.id === 'rec-detergent-1')).toEqual(
      updateRes.ok ? updateRes.data : undefined
    )

    // PriceBook reflects update immediately in history, category workspace benchmarks, and brand search
    const historyAfterUpdate = store.getState().priceBook.listPurchaseHistory()
    expect(historyAfterUpdate[0]).toMatchObject({
      id: 'rec-detergent-1',
      formattedBrandName: 'キュキュット (本体)',
      storeName: 'ツルハ',
      priceWithoutTax: 150,
      contentAmount: 500,
      unitPrice: 30,
      purchaseDate: '2026-12-20',
    })

    const detergentWs = store.getState().priceBook.getCategoryWorkspace('item-detergent', {
      brandId: 'brand-cucute-bottle',
      now: new Date(2026, 11, 27),
    })!
    expect(detergentWs.benchmarks.latest?.unitPrice).toBe(30)
    expect(detergentWs.benchmarks.avg3).toEqual({ unitPrice: 30, sampleCount: 1 })
    expect(detergentWs.benchmarks.min1y?.unitPrice).toBe(30)

    const searchBottle = store.getState().priceBook.searchBrands('本体')
    expect(searchBottle[0]).toMatchObject({
      brandId: 'brand-cucute-bottle',
      latestUnitPrice: 30,
      latestPurchaseDate: '2026-12-20',
    })

    // Delete rec-detergent-1 -> removed from snapshot, repository, history, benchmarks, and search
    const deleteRes = await store.deleteRecord('rec-detergent-1')
    expect(deleteRes).toEqual({ ok: true })
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual([
      'rec-shampoo-1',
      'rec-detergent-2',
    ])
    expect(
      repo.getStoredSnapshot('hh-a').records.some((r) => r.id === 'rec-detergent-1')
    ).toBe(false)
    expect(store.getState().priceBook.listPurchaseHistory().map((h) => h.id)).toEqual([
      'rec-shampoo-1',
      'rec-detergent-2',
    ])
    const bottleWsAfterDelete = store.getState().priceBook.getCategoryWorkspace('item-detergent', {
      brandId: 'brand-cucute-bottle',
    })!
    expect(bottleWsAfterDelete.benchmarks.recordCount).toBe(0)
    expect(bottleWsAfterDelete.benchmarks.latest).toBeNull()
    expect(store.getState().priceBook.searchBrands('本体')[0].latestUnitPrice).toBeNull()
  })

  it('preserves local state when updateRecord or deleteRecord fails or is called while unauthenticated', async () => {
    const baseRepo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const repo: HouseholdRepository = {
      ...baseRepo,
      async updateRecord() {
        throw new Error('通信エラーにより購入記録の更新に失敗しました。')
      },
      async deleteRecord() {
        throw new Error('通信エラーにより購入記録の削除に失敗しました。')
      },
    }

    const store = createHouseholdStore(repo)
    expect(
      await store.updateRecord('rec-detergent-1', {
        brand_id: 'brand-cucute',
        store_id: 'store-cosmos',
        price_without_tax: 250,
        content_amount: 700,
        unit_price: 35.7,
        purchase_date: '2026-11-01',
      })
    ).toMatchObject({ ok: false })
    expect(await store.deleteRecord('rec-detergent-1')).toMatchObject({ ok: false })

    await store.syncAuth(false, 'hh-a')
    const beforeSnapshot = store.getState().snapshot

    const updateFail = await store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 250,
      content_amount: 700,
      unit_price: 35.7,
      purchase_date: '2026-11-01',
    })
    expect(updateFail).toEqual({
      ok: false,
      error: '通信エラーにより購入記録の更新に失敗しました。',
    })
    expect(store.getState().snapshot).toBe(beforeSnapshot)

    const deleteFail = await store.deleteRecord('rec-detergent-1')
    expect(deleteFail).toEqual({
      ok: false,
      error: '通信エラーにより購入記録の削除に失敗しました。',
    })
    expect(store.getState().snapshot).toBe(beforeSnapshot)
  })

  it('refetches and reconciles state when updateRecord hits PurchaseRecordNotFoundError from a concurrent delete', async () => {
    const baseRepo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    let fetchCount = 0
    const repo: HouseholdRepository = {
      ...baseRepo,
      async fetchSnapshot(hid) {
        fetchCount += 1
        return baseRepo.fetchSnapshot(hid)
      },
    }

    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')
    expect(fetchCount).toBe(1)
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual([
      'rec-shampoo-1',
      'rec-detergent-1',
    ])

    // Simulate another device deleting rec-detergent-1 directly in backend
    await baseRepo.deleteRecord('hh-a', 'rec-detergent-1')

    const updateRes = await store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 260,
      content_amount: 700,
      unit_price: 37.1,
      purchase_date: '2026-11-01',
    })

    expect(updateRes).toEqual({
      ok: false,
      error: new PurchaseRecordNotFoundError().message,
    })
    // Automatic refetch reconciled snapshot & PriceBook
    expect(fetchCount).toBe(2)
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(['rec-shampoo-1'])
    expect(store.getState().priceBook.listPurchaseHistory().map((h) => h.id)).toEqual([
      'rec-shampoo-1',
    ])
  })

  it('ignores stale updateRecord and deleteRecord results and skips refetch when switching households or signing out mid-flight', async () => {
    const deferredUpdate = createDeferred<void>()
    const deferredNotFoundUpdate = createDeferred<void>()
    const deferredDelete = createDeferred<void>()

    const baseRepo = createInMemoryHouseholdRepository({
      'hh-a': SEED_HOUSEHOLD_A,
      'hh-b': {
        items: [
          {
            id: 'item-b',
            name: '洗濯洗剤',
            location: 'ランドリー',
            base_unit_label: '100g',
            base_unit_value: 100,
          },
        ],
        brands: [{ id: 'brand-b', item_id: 'item-b', name: 'アタック', package_type: 'bottle' }],
        stores: [{ id: 'store-b', name: 'イオン' }],
        records: [
          {
            id: 'rec-b-1',
            brand_id: 'brand-b',
            store_id: 'store-b',
            price_without_tax: 300,
            content_amount: 600,
            unit_price: 50,
            purchase_date: '2026-12-05',
          },
        ],
      },
    })

    let fetchCountForA = 0
    let updateMode: 'ok' | 'not-found' = 'ok'
    const repo: HouseholdRepository = {
      ...baseRepo,
      fetchSnapshot(hid) {
        if (hid === 'hh-a') fetchCountForA += 1
        return baseRepo.fetchSnapshot(hid)
      },
      async updateRecord(hid, recordId, input) {
        if (hid === 'hh-a') {
          if (updateMode === 'ok') {
            await deferredUpdate.promise
          } else {
            await deferredNotFoundUpdate.promise
            throw new PurchaseRecordNotFoundError()
          }
        }
        return baseRepo.updateRecord(hid, recordId, input)
      },
      async deleteRecord(hid, recordId) {
        if (hid === 'hh-a') {
          await deferredDelete.promise
        }
        return baseRepo.deleteRecord(hid, recordId)
      },
    }

    const store = createHouseholdStore(repo)

    // 1. Stale updateRecord resolving after switching to hh-b
    await store.syncAuth(false, 'hh-a')
    const staleUpdatePromise = store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 260,
      content_amount: 700,
      unit_price: 37.1,
      purchase_date: '2026-12-25',
    })
    await store.syncAuth(false, 'hh-b')
    deferredUpdate.resolve()
    const staleUpdateRes = await staleUpdatePromise
    expect(staleUpdateRes.ok).toBe(false)
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(['rec-b-1'])

    // 2. Stale updateRecord rejecting with PurchaseRecordNotFoundError after sign-out must NOT trigger refetch
    await store.syncAuth(false, 'hh-a')
    const fetchCountBefore = fetchCountForA
    updateMode = 'not-found'
    const staleNotFoundPromise = store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 260,
      content_amount: 700,
      unit_price: 37.1,
      purchase_date: '2026-12-25',
    })
    await store.syncAuth(false, null)
    deferredNotFoundUpdate.resolve()
    const staleNotFoundRes = await staleNotFoundPromise
    expect(staleNotFoundRes.ok).toBe(false)
    expect(fetchCountForA).toBe(fetchCountBefore)
    expect(store.getState().householdId).toBeNull()
    expect(store.getState().snapshot.records).toEqual([])

    // 3. Stale deleteRecord resolving after switching to hh-b must NOT affect hh-b
    await store.syncAuth(false, 'hh-a')
    const staleDeletePromise = store.deleteRecord('rec-shampoo-1')
    await store.syncAuth(false, 'hh-b')
    deferredDelete.resolve()
    const staleDeleteRes = await staleDeletePromise
    expect(staleDeleteRes.ok).toBe(false)
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(['rec-b-1'])
  })

  it('returns HOUSEHOLD_SWITCHED_ERROR and preserves new household when switching households during concurrent-delete refetch', async () => {
    const deferredRefetchA = createDeferred<HouseholdSnapshot>()
    const baseRepo = createInMemoryHouseholdRepository({
      'hh-a': SEED_HOUSEHOLD_A,
      'hh-b': {
        items: [
          {
            id: 'item-b',
            name: '洗濯洗剤',
            location: 'ランドリー',
            base_unit_label: '100g',
            base_unit_value: 100,
          },
        ],
        brands: [{ id: 'brand-b', item_id: 'item-b', name: 'アタック', package_type: 'bottle' }],
        stores: [{ id: 'store-b', name: 'イオン' }],
        records: [
          {
            id: 'rec-b-1',
            brand_id: 'brand-b',
            store_id: 'store-b',
            price_without_tax: 300,
            content_amount: 600,
            unit_price: 50,
            purchase_date: '2026-12-05',
          },
        ],
      },
    })

    let hhAFetchCount = 0
    const repo: HouseholdRepository = {
      ...baseRepo,
      fetchSnapshot(hid) {
        if (hid === 'hh-a') {
          hhAFetchCount += 1
          if (hhAFetchCount === 2) {
            return deferredRefetchA.promise
          }
        }
        return baseRepo.fetchSnapshot(hid)
      },
    }

    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    // Simulate another device deleting rec-detergent-1 so updateRecord triggers PurchaseRecordNotFoundError -> refetch
    await baseRepo.deleteRecord('hh-a', 'rec-detergent-1')

    const updatePromise = store.updateRecord('rec-detergent-1', {
      brand_id: 'brand-cucute',
      store_id: 'store-cosmos',
      price_without_tax: 260,
      content_amount: 700,
      unit_price: 37.1,
      purchase_date: '2026-11-01',
    })

    // Wait for updateRecord to reject with PurchaseRecordNotFoundError and enter refetch
    await Promise.resolve()
    await Promise.resolve()
    expect(hhAFetchCount).toBe(2)

    // Switch household while the concurrent-delete refetch is still in flight
    await store.syncAuth(false, 'hh-b')
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(['rec-b-1'])

    // Now resolve the stale hh-a refetch
    deferredRefetchA.resolve(await baseRepo.fetchSnapshot('hh-a'))
    const updateRes = await updatePromise

    expect(updateRes).toEqual({
      ok: false,
      error: '世帯が切り替わったため操作を反映できませんでした。',
    })
    expect(store.getState().householdId).toBe('hh-b')
    expect(store.getState().snapshot.records.map((r) => r.id)).toEqual(['rec-b-1'])
  })
})

describe('HouseholdStore pack settings & record breakdown support', () => {
  it('supports addItem with pack settings, updateItem preserving brands/records and refreshing PriceBook, and addRecord with breakdown', async () => {
    const repo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    // Add category with pack input disabled initially and whitespace label normalized to null
    const itemRes = await store.addItem({
      name: 'トイレットペーパー（ダブル）',
      location: 'トイレ',
      base_unit_label: '100m',
      base_unit_value: 100,
      pack_input_enabled: false,
      pack_unit_label: '   ',
    })
    expect(itemRes.ok).toBe(true)
    if (!itemRes.ok) return
    expect(itemRes.data.pack_input_enabled).toBe(false)
    expect(itemRes.data.pack_unit_label).toBeNull()

    const brandRes = await store.addBrand({
      item_id: itemRes.data.id,
      name: 'ネピア',
      package_type: null,
    })
    expect(brandRes.ok).toBe(true)
    if (!brandRes.ok) return

    const recRes = await store.addRecord({
      brand_id: brandRes.data.id,
      store_id: 'store-cosmos',
      price_without_tax: 300,
      content_amount: 300,
      unit_amount: 25,
      pack_count: 12,
      unit_price: 100,
      purchase_date: '2026-12-27',
    })
    expect(recRes.ok).toBe(true)
    if (!recRes.ok) return

    // Before updateItem, formattedQuantity has no pack unit label
    expect(store.getState().priceBook.listPurchaseHistory()[0]).toMatchObject({
      id: recRes.data.id,
      unitAmount: 25,
      packCount: 12,
      formattedQuantity: '25m × 12（計300m）',
    })

    // Update pack settings -> preserves brands/records and immediately updates PriceBook
    const updateRes = await store.updateItem(itemRes.data.id, {
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    })
    expect(updateRes.ok).toBe(true)
    if (!updateRes.ok) return
    expect(updateRes.data).toMatchObject({
      id: itemRes.data.id,
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    })

    // Brands and records remain intact
    expect(store.getState().snapshot.brands.some((b) => b.id === brandRes.data.id)).toBe(true)
    expect(store.getState().snapshot.records.some((r) => r.id === recRes.data.id)).toBe(true)

    // PriceBook immediately reflects the new pack_input_enabled and pack_unit_label
    const ws = store.getState().priceBook.getCategoryWorkspace(itemRes.data.id, {
      brandId: brandRes.data.id,
    })!
    expect(ws.category).toMatchObject({
      packInputEnabled: true,
      packUnitLabel: 'ロール',
    })
    expect(ws.benchmarks.latest?.formattedQuantity).toBe('25m × 12ロール（計300m）')
    expect(store.getState().priceBook.listPurchaseHistory()[0].formattedQuantity).toBe(
      '25m × 12ロール（計300m）'
    )
  })

  it('loads legacy snapshot records without pack fields cleanly', async () => {
    const repo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    const history = store.getState().priceBook.listPurchaseHistory()
    expect(history[0]).toMatchObject({
      id: 'rec-shampoo-1',
      unitAmount: 480,
      packCount: 1,
      formattedQuantity: '480ml',
    })
  })

  it('updates category location via updateItem and regroups PriceBook without losing brands or records', async () => {
    const repo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    const itemRes = await store.addItem({
      name: 'トイレットペーパー',
      location: null,
      base_unit_label: '100m',
      base_unit_value: 100,
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    })
    expect(itemRes.ok).toBe(true)
    if (!itemRes.ok) return

    const groupsBefore = store.getState().priceBook.listCategoryGroups()
    expect(groupsBefore.find((g) => g.location === 'その他')?.categories.some((c) => c.id === itemRes.data.id)).toBe(true)

    const updateRes = await store.updateItem(itemRes.data.id, {
      location: 'トイレ',
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    })
    expect(updateRes.ok).toBe(true)
    if (!updateRes.ok) return
    expect(updateRes.data.location).toBe('トイレ')

    const groupsAfter = store.getState().priceBook.listCategoryGroups()
    expect(groupsAfter.find((g) => g.location === 'トイレ')?.categories.some((c) => c.id === itemRes.data.id)).toBe(true)
    expect(groupsAfter.find((g) => g.location === 'その他')?.categories.some((c) => c.id === itemRes.data.id) ?? false).toBe(false)
  })

  it('preserves pack breakdown when updateRecord keeps content_amount unchanged and clears breakdown when content_amount changes', async () => {
    const repo = createInMemoryHouseholdRepository({
      'hh-a': {
        ...SEED_HOUSEHOLD_A,
        items: [
          ...(SEED_HOUSEHOLD_A.items ?? []),
          {
            id: 'item-tp',
            name: 'トイレットペーパー（ダブル）',
            location: 'トイレ',
            base_unit_label: '100m',
            base_unit_value: 100,
            pack_input_enabled: true,
            pack_unit_label: 'ロール',
          },
        ],
        brands: [
          ...(SEED_HOUSEHOLD_A.brands ?? []),
          { id: 'brand-nepia', item_id: 'item-tp', name: 'ネピア', package_type: null },
          { id: 'brand-elleair', item_id: 'item-tp', name: 'エリエール', package_type: null },
        ],
        records: [
          ...(SEED_HOUSEHOLD_A.records ?? []),
          {
            id: 'rec-tp-pack',
            brand_id: 'brand-nepia',
            store_id: 'store-cosmos',
            price_without_tax: 300,
            content_amount: 300,
            unit_amount: 25,
            pack_count: 12,
            unit_price: 100,
            purchase_date: '2026-12-20',
          },
        ],
      },
    })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    // 1. Edit price, store, date, brand without changing content_amount -> breakdown is preserved
    const ws1 = store.getState().priceBook.getPurchaseRecordEditWorkspace('rec-tp-pack')!
    const eval1 = store.getState().priceBook.evaluatePurchaseRecordEdit('rec-tp-pack', {
      ...ws1.initialDraft,
      brandId: 'brand-elleair',
      storeId: 'store-tsuruha',
      purchaseDate: '2026-12-25',
      priceWithoutTax: '270',
    })!
    expect(eval1.canSave).toBe(true)
    const update1 = await store.updateRecord('rec-tp-pack', eval1.patch!)
    expect(update1).toEqual({
      ok: true,
      data: {
        id: 'rec-tp-pack',
        brand_id: 'brand-elleair',
        store_id: 'store-tsuruha',
        price_without_tax: 270,
        content_amount: 300,
        unit_amount: 25,
        pack_count: 12,
        unit_price: 90,
        purchase_date: '2026-12-25',
      },
    })
    expect(repo.getStoredSnapshot('hh-a').records.find((r) => r.id === 'rec-tp-pack')).toEqual(
      update1.ok ? update1.data : undefined
    )
    expect(store.getState().priceBook.listPurchaseHistory()[0]).toMatchObject({
      id: 'rec-tp-pack',
      unitAmount: 25,
      packCount: 12,
      contentAmount: 300,
      formattedQuantity: '25m × 12ロール（計300m）',
      unitPrice: 90,
    })

    // 2. Edit content_amount -> breakdown is cleared cleanly and formattedQuantity reflects new total
    const ws2 = store.getState().priceBook.getPurchaseRecordEditWorkspace('rec-tp-pack')!
    const eval2 = store.getState().priceBook.evaluatePurchaseRecordEdit('rec-tp-pack', {
      ...ws2.initialDraft,
      contentAmount: '400',
    })!
    expect(eval2.canSave).toBe(true)
    const update2 = await store.updateRecord('rec-tp-pack', eval2.patch!)
    expect(update2).toEqual({
      ok: true,
      data: {
        id: 'rec-tp-pack',
        brand_id: 'brand-elleair',
        store_id: 'store-tsuruha',
        price_without_tax: 270,
        content_amount: 400,
        unit_price: 67.5,
        purchase_date: '2026-12-25',
      },
    })
    const storedAfter2 = repo.getStoredSnapshot('hh-a').records.find((r) => r.id === 'rec-tp-pack')!
    expect('unit_amount' in storedAfter2).toBe(false)
    expect('pack_count' in storedAfter2).toBe(false)
    expect(store.getState().priceBook.listPurchaseHistory()[0]).toMatchObject({
      id: 'rec-tp-pack',
      unitAmount: 400,
      packCount: 1,
      contentAmount: 400,
      formattedQuantity: '400m',
      unitPrice: 67.5,
    })
    const tpWs = store.getState().priceBook.getCategoryWorkspace('item-tp', {
      brandId: 'brand-elleair',
    })!
    expect(tpWs.benchmarks.latest?.formattedQuantity).toBe('400m')
  })
})

describe('HouseholdStore category icon support', () => {
  it('persists and normalizes icon_name on addItem and exposes it on PriceBook category summaries', async () => {
    const repo = createInMemoryHouseholdRepository({ 'hh-a': SEED_HOUSEHOLD_A })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    const withIcon = await store.addItem({
      name: '歯ブラシ',
      icon_name: 'Toothbrush',
      location: '洗面',
      base_unit_label: '1個',
      base_unit_value: 1,
    })
    expect(withIcon.ok).toBe(true)
    if (!withIcon.ok) return
    expect(withIcon.data.icon_name).toBe('Toothbrush')

    const withAlias = await store.addItem({
      name: '浴室洗剤',
      icon_name: '  Wand2 ',
      location: 'お風呂',
      base_unit_label: '100ml',
      base_unit_value: 100,
    })
    expect(withAlias.ok).toBe(true)
    if (!withAlias.ok) return
    expect(withAlias.data.icon_name).toBe('WandSparkles')

    const withBlank = await store.addItem({
      name: 'キッチン袋',
      icon_name: '   ',
      location: 'キッチン',
      base_unit_label: '1個',
      base_unit_value: 1,
    })
    expect(withBlank.ok).toBe(true)
    if (!withBlank.ok) return
    expect(withBlank.data.icon_name).toBeNull()

    const groups = store.getState().priceBook.listCategoryGroups()
    const findSummary = (id: string) =>
      groups.flatMap((g) => g.categories).find((c) => c.id === id)

    expect(findSummary(withIcon.data.id)?.iconName).toBe('Toothbrush')
    expect(findSummary(withAlias.data.id)?.iconName).toBe('WandSparkles')
    expect(findSummary(withBlank.data.id)?.iconName).toBeNull()
    expect(
      store.getState().priceBook.getCategoryWorkspace(withIcon.data.id)?.category.iconName
    ).toBe('Toothbrush')
  })

  it('updates icon_name, resets to null, and preserves existing/unknown icon_name when omitted on updateItem', async () => {
    const repo = createInMemoryHouseholdRepository({
      'hh-a': {
        ...SEED_HOUSEHOLD_A,
        items: [
          ...(SEED_HOUSEHOLD_A.items ?? []),
          {
            id: 'item-legacy-unknown',
            name: 'レガシーカテゴリ',
            icon_name: 'CustomLegacyIcon',
            location: 'その他',
            base_unit_label: '1個',
            base_unit_value: 1,
          },
        ],
      },
    })
    const store = createHouseholdStore(repo)
    await store.syncAuth(false, 'hh-a')

    // 1. Update icon_name to a canonical icon -> reflects in snapshot, repo, and PriceBook
    const setIconRes = await store.updateItem('item-detergent', {
      icon_name: 'Droplet',
      location: 'キッチン',
      pack_input_enabled: false,
      pack_unit_label: null,
    })
    expect(setIconRes.ok).toBe(true)
    if (!setIconRes.ok) return
    expect(setIconRes.data.icon_name).toBe('Droplet')
    expect(
      repo.getStoredSnapshot('hh-a').items.find((i) => i.id === 'item-detergent')?.icon_name
    ).toBe('Droplet')
    expect(
      store.getState().priceBook.getCategoryWorkspace('item-detergent')?.category.iconName
    ).toBe('Droplet')
    // Existing brands and records remain intact
    expect(store.getState().snapshot.brands.some((b) => b.id === 'brand-cucute')).toBe(true)
    expect(store.getState().snapshot.records.some((r) => r.id === 'rec-detergent-1')).toBe(true)

    // 2. Reset icon_name to null explicitly
    const resetRes = await store.updateItem('item-detergent', {
      icon_name: null,
      location: 'キッチン',
      pack_input_enabled: false,
      pack_unit_label: null,
    })
    expect(resetRes.ok).toBe(true)
    if (!resetRes.ok) return
    expect(resetRes.data.icon_name).toBeNull()
    expect(
      store
        .getState()
        .priceBook.listCategoryGroups()
        .flatMap((g) => g.categories)
        .find((c) => c.id === 'item-detergent')?.iconName
    ).toBeNull()

    // 3. Omit icon_name (undefined) when editing other fields -> preserves unknown legacy icon_name
    const preserveRes = await store.updateItem('item-legacy-unknown', {
      location: 'キッチン',
      pack_input_enabled: true,
      pack_unit_label: '個',
    })
    expect(preserveRes.ok).toBe(true)
    if (!preserveRes.ok) return
    expect(preserveRes.data.icon_name).toBe('CustomLegacyIcon')
    expect(preserveRes.data.location).toBe('キッチン')
    expect(
      repo.getStoredSnapshot('hh-a').items.find((i) => i.id === 'item-legacy-unknown')?.icon_name
    ).toBe('CustomLegacyIcon')

    // 4. Updating with legacy alias canonicalizes it
    const aliasUpdateRes = await store.updateItem('item-shampoo', {
      icon_name: 'Wand2',
      location: 'お風呂',
      pack_input_enabled: false,
      pack_unit_label: null,
    })
    expect(aliasUpdateRes.ok).toBe(true)
    if (!aliasUpdateRes.ok) return
    expect(aliasUpdateRes.data.icon_name).toBe('WandSparkles')
  })

  it('normalizes new item payloads and item settings patches consistently across repositories', () => {
    expect(
      normalizeNewItemPayload({
        name: '  食器洗剤  ',
        icon_name: '  Wand2 ',
        location: '   ',
        base_unit_label: ' 100ml ',
        base_unit_value: 100,
        pack_input_enabled: true,
        pack_unit_label: '  本  ',
      })
    ).toEqual({
      name: '食器洗剤',
      icon_name: 'WandSparkles',
      location: null,
      base_unit_label: '100ml',
      base_unit_value: 100,
      pack_input_enabled: true,
      pack_unit_label: '本',
    })

    const omitOptionalPatch: ItemSettingsPatch = {
      pack_input_enabled: false,
      pack_unit_label: '   ',
    }
    const normalizedOmit = normalizeItemSettingsPatch(omitOptionalPatch)
    expect(normalizedOmit).toEqual({
      pack_input_enabled: false,
      pack_unit_label: null,
    })
    expect('icon_name' in normalizedOmit).toBe(false)
    expect('location' in normalizedOmit).toBe(false)

    expect(
      normalizeItemSettingsPatch({
        icon_name: '  Droplet ',
        location: '  キッチン ',
        pack_input_enabled: true,
        pack_unit_label: ' ロール ',
      })
    ).toEqual({
      icon_name: 'Droplet',
      location: 'キッチン',
      pack_input_enabled: true,
      pack_unit_label: 'ロール',
    })
  })
})
