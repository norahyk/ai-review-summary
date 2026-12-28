import { normalizeCategoryIconName } from './category-icons'
import { createPriceBook, type PriceBook } from './price-book'
import type {
  Brand,
  HouseholdSnapshot,
  Item,
  ItemSettingsPatch,
  NewBrandInput,
  NewItemInput,
  NewPurchaseRecordInput,
  NewStoreInput,
  PurchaseRecord,
  StoreDef,
  UpdatePurchaseRecordInput,
} from './types'

export const PURCHASE_RECORD_NOT_FOUND_MESSAGE =
  'この購入記録はすでに別の端末などで削除されています。最新の情報に更新しました。'

export class PurchaseRecordNotFoundError extends Error {
  constructor(message = PURCHASE_RECORD_NOT_FOUND_MESSAGE) {
    super(message)
    this.name = 'PurchaseRecordNotFoundError'
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export interface HouseholdRepository {
  fetchSnapshot(householdId: string): Promise<HouseholdSnapshot>
  createItem(householdId: string, input: NewItemInput): Promise<Item>
  updateItem(householdId: string, itemId: string, patch: ItemSettingsPatch): Promise<Item>
  deleteItemCascade(householdId: string, itemId: string): Promise<void>
  createBrand(householdId: string, input: NewBrandInput): Promise<Brand>
  deleteBrandCascade(householdId: string, brandId: string): Promise<void>
  createStore(householdId: string, input: NewStoreInput): Promise<StoreDef>
  deleteStoreCascade(householdId: string, storeId: string): Promise<void>
  createRecord(householdId: string, input: NewPurchaseRecordInput): Promise<PurchaseRecord>
  updateRecord(
    householdId: string,
    recordId: string,
    input: UpdatePurchaseRecordInput
  ): Promise<PurchaseRecord>
  deleteRecord(householdId: string, recordId: string): Promise<void>
}

export type HouseholdMutationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string }

export type HouseholdCreateResult<T> = HouseholdMutationResult<T>

export type HouseholdDeleteResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string }

export type NormalizedNewItemPayload = {
  readonly name: string
  readonly icon_name: string | null
  readonly location: string | null
  readonly base_unit_label: string
  readonly base_unit_value: number
  readonly pack_input_enabled: boolean
  readonly pack_unit_label: string | null
}

export type NormalizedItemSettingsPatch = {
  readonly icon_name?: string | null
  readonly location?: string | null
  readonly pack_input_enabled: boolean
  readonly pack_unit_label: string | null
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function normalizeNewItemPayload(input: NewItemInput): NormalizedNewItemPayload {
  return {
    name: input.name.trim(),
    icon_name: normalizeCategoryIconName(input.icon_name),
    location: normalizeOptionalText(input.location),
    base_unit_label: input.base_unit_label.trim(),
    base_unit_value: Number(input.base_unit_value),
    pack_input_enabled: input.pack_input_enabled === true,
    pack_unit_label: normalizeOptionalText(input.pack_unit_label),
  }
}

export function normalizeItemSettingsPatch(
  patch: ItemSettingsPatch
): NormalizedItemSettingsPatch {
  return {
    ...(patch.icon_name !== undefined
      ? { icon_name: normalizeCategoryIconName(patch.icon_name) }
      : {}),
    ...(patch.location !== undefined
      ? { location: normalizeOptionalText(patch.location) }
      : {}),
    pack_input_enabled: patch.pack_input_enabled === true,
    pack_unit_label: normalizeOptionalText(patch.pack_unit_label),
  }
}

export type NormalizedPurchaseRecordPayload = Omit<PurchaseRecord, 'id'>

export function normalizePurchaseRecordPayload(
  input: NewPurchaseRecordInput | UpdatePurchaseRecordInput
): NormalizedPurchaseRecordPayload {
  const hasBreakdown = input.unit_amount !== undefined && input.pack_count !== undefined
  return {
    brand_id: input.brand_id,
    store_id: input.store_id,
    purchase_date: input.purchase_date,
    price_without_tax: Number(input.price_without_tax),
    content_amount: Number(input.content_amount),
    ...(hasBreakdown
      ? {
          unit_amount: Number(input.unit_amount),
          pack_count: Math.trunc(Number(input.pack_count)),
        }
      : {}),
    unit_price: Number(input.unit_price),
  }
}

export type HouseholdStoreState = {
  readonly householdId: string | null
  readonly loading: boolean
  readonly error: string | null
  readonly snapshot: HouseholdSnapshot
  readonly priceBook: PriceBook
}

export type HouseholdStoreOptions = {
  readonly initialLoading?: boolean
}

export interface HouseholdStore {
  getState(): HouseholdStoreState
  subscribe(listener: () => void): () => void
  syncAuth(authLoading: boolean, householdId: string | null): Promise<void>
  refetch(): Promise<void>
  addItem(input: NewItemInput): Promise<HouseholdCreateResult<Item>>
  updateItem(itemId: string, patch: ItemSettingsPatch): Promise<HouseholdMutationResult<Item>>
  deleteItem(itemId: string): Promise<HouseholdDeleteResult>
  addBrand(input: NewBrandInput): Promise<HouseholdCreateResult<Brand>>
  deleteBrand(brandId: string): Promise<HouseholdDeleteResult>
  addStore(input: NewStoreInput): Promise<HouseholdCreateResult<StoreDef>>
  deleteStore(storeId: string): Promise<HouseholdDeleteResult>
  addRecord(input: NewPurchaseRecordInput): Promise<HouseholdCreateResult<PurchaseRecord>>
  updateRecord(
    recordId: string,
    input: UpdatePurchaseRecordInput
  ): Promise<HouseholdMutationResult<PurchaseRecord>>
  deleteRecord(recordId: string): Promise<HouseholdDeleteResult>
}

const EMPTY_SNAPSHOT: HouseholdSnapshot = {
  items: [],
  brands: [],
  stores: [],
  records: [],
}

const EMPTY_PRICE_BOOK: PriceBook = createPriceBook(EMPTY_SNAPSHOT)

const NO_HOUSEHOLD_ERROR = '世帯情報が読み込まれていません。ログイン状態を確認してください。'
const HOUSEHOLD_SWITCHED_ERROR = '世帯が切り替わったため操作を反映できませんでした。'

function compareNameAsc(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name)
}

function comparePurchaseDateDesc(a: PurchaseRecord, b: PurchaseRecord): number {
  if (a.purchase_date === b.purchase_date) return 0
  return a.purchase_date > b.purchase_date ? -1 : 1
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

// --- Pure immutable snapshot transitions ---

function applyAddItem(snapshot: HouseholdSnapshot, item: Item): HouseholdSnapshot {
  return {
    ...snapshot,
    items: [...snapshot.items, item].sort(compareNameAsc),
  }
}

function applyUpdateItem(snapshot: HouseholdSnapshot, updated: Item): HouseholdSnapshot {
  return {
    ...snapshot,
    items: snapshot.items.map((item) => (item.id === updated.id ? updated : item)),
  }
}

function applyDeleteItemCascade(snapshot: HouseholdSnapshot, itemId: string): HouseholdSnapshot {
  const removedBrandIds = new Set(
    snapshot.brands.filter((b) => b.item_id === itemId).map((b) => b.id)
  )
  return {
    ...snapshot,
    items: snapshot.items.filter((i) => i.id !== itemId),
    brands: snapshot.brands.filter((b) => b.item_id !== itemId),
    records: snapshot.records.filter((r) => !removedBrandIds.has(r.brand_id)),
  }
}

function applyAddBrand(snapshot: HouseholdSnapshot, brand: Brand): HouseholdSnapshot {
  return {
    ...snapshot,
    brands: [...snapshot.brands, brand].sort(compareNameAsc),
  }
}

function applyDeleteBrandCascade(snapshot: HouseholdSnapshot, brandId: string): HouseholdSnapshot {
  return {
    ...snapshot,
    brands: snapshot.brands.filter((b) => b.id !== brandId),
    records: snapshot.records.filter((r) => r.brand_id !== brandId),
  }
}

function applyAddStore(snapshot: HouseholdSnapshot, store: StoreDef): HouseholdSnapshot {
  return {
    ...snapshot,
    stores: [...snapshot.stores, store].sort(compareNameAsc),
  }
}

function applyDeleteStoreCascade(snapshot: HouseholdSnapshot, storeId: string): HouseholdSnapshot {
  return {
    ...snapshot,
    stores: snapshot.stores.filter((s) => s.id !== storeId),
    records: snapshot.records.filter((r) => r.store_id !== storeId),
  }
}

function applyAddRecord(snapshot: HouseholdSnapshot, record: PurchaseRecord): HouseholdSnapshot {
  return {
    ...snapshot,
    records: [record, ...snapshot.records].sort(comparePurchaseDateDesc),
  }
}

function applyUpdateRecord(
  snapshot: HouseholdSnapshot,
  record: PurchaseRecord
): HouseholdSnapshot {
  return {
    ...snapshot,
    records: snapshot.records
      .map((r) => (r.id === record.id ? record : r))
      .sort(comparePurchaseDateDesc),
  }
}

function applyDeleteRecord(snapshot: HouseholdSnapshot, recordId: string): HouseholdSnapshot {
  return {
    ...snapshot,
    records: snapshot.records.filter((r) => r.id !== recordId),
  }
}

function normalizeFetchedSnapshot(raw: HouseholdSnapshot): HouseholdSnapshot {
  return {
    items: [...raw.items].sort(compareNameAsc),
    brands: [...raw.brands].sort(compareNameAsc),
    stores: [...raw.stores].sort(compareNameAsc),
    records: [...raw.records].sort(comparePurchaseDateDesc),
  }
}

export function createHouseholdStore(
  repository: HouseholdRepository,
  options?: HouseholdStoreOptions
): HouseholdStore {
  const listeners = new Set<() => void>()

  let state: HouseholdStoreState = {
    householdId: null,
    loading: options?.initialLoading ?? false,
    error: null,
    snapshot: EMPTY_SNAPSHOT,
    priceBook: EMPTY_PRICE_BOOK,
  }

  let sessionVersion = 0
  let loadVersion = 0
  let authSyncedOnce = false

  const emit = () => {
    for (const listener of listeners) {
      listener()
    }
  }

  const updateState = (next: HouseholdStoreState) => {
    state = next
    emit()
  }

  const applySnapshotTransition = (
    transition: (current: HouseholdSnapshot) => HouseholdSnapshot
  ) => {
    const nextSnapshot = transition(state.snapshot)
    updateState({
      ...state,
      snapshot: nextSnapshot,
      priceBook: createPriceBook(nextSnapshot),
    })
  }

  const loadHousehold = async (householdId: string) => {
    const seq = ++loadVersion
    const capturedSession = sessionVersion

    updateState({
      householdId,
      loading: true,
      error: null,
      snapshot: state.householdId === householdId ? state.snapshot : EMPTY_SNAPSHOT,
      priceBook: state.householdId === householdId ? state.priceBook : EMPTY_PRICE_BOOK,
    })

    try {
      const fetched = await repository.fetchSnapshot(householdId)
      if (loadVersion !== seq || sessionVersion !== capturedSession) {
        return
      }
      const normalized = normalizeFetchedSnapshot(fetched)
      updateState({
        householdId,
        loading: false,
        error: null,
        snapshot: normalized,
        priceBook: createPriceBook(normalized),
      })
    } catch (error) {
      if (loadVersion !== seq || sessionVersion !== capturedSession) {
        return
      }
      updateState({
        householdId,
        loading: false,
        error: extractErrorMessage(
          error,
          '世帯データの読み込みに失敗しました。通信状況を確認して再試行してください。'
        ),
        snapshot: EMPTY_SNAPSHOT,
        priceBook: EMPTY_PRICE_BOOK,
      })
    }
  }

  const runMutation = async <T>(
    fallbackError: string,
    persist: (householdId: string) => Promise<T>,
    apply: (snapshot: HouseholdSnapshot, mutated: T) => HouseholdSnapshot,
    mutationOptions?: {
      readonly onError?: (
        error: unknown,
        targetHouseholdId: string
      ) => Promise<HouseholdMutationResult<T> | null>
    }
  ): Promise<HouseholdMutationResult<T>> => {
    const targetHouseholdId = state.householdId
    if (!targetHouseholdId) {
      return { ok: false, error: NO_HOUSEHOLD_ERROR }
    }
    const capturedSession = sessionVersion

    try {
      const mutated = await persist(targetHouseholdId)
      if (sessionVersion !== capturedSession) {
        return { ok: false, error: HOUSEHOLD_SWITCHED_ERROR }
      }
      applySnapshotTransition((current) => apply(current, mutated))
      return { ok: true, data: mutated }
    } catch (error) {
      if (sessionVersion !== capturedSession) {
        return { ok: false, error: HOUSEHOLD_SWITCHED_ERROR }
      }
      if (mutationOptions?.onError) {
        const handled = await mutationOptions.onError(error, targetHouseholdId)
        if (sessionVersion !== capturedSession) {
          return { ok: false, error: HOUSEHOLD_SWITCHED_ERROR }
        }
        if (handled) {
          return handled
        }
      }
      return { ok: false, error: extractErrorMessage(error, fallbackError) }
    }
  }

  const runDelete = async (
    fallbackError: string,
    persist: (householdId: string) => Promise<void>,
    apply: (snapshot: HouseholdSnapshot) => HouseholdSnapshot
  ): Promise<HouseholdDeleteResult> => {
    const targetHouseholdId = state.householdId
    if (!targetHouseholdId) {
      return { ok: false, error: NO_HOUSEHOLD_ERROR }
    }
    const capturedSession = sessionVersion

    try {
      await persist(targetHouseholdId)
      if (sessionVersion !== capturedSession) {
        return { ok: false, error: HOUSEHOLD_SWITCHED_ERROR }
      }
      applySnapshotTransition(apply)
      return { ok: true }
    } catch (error) {
      if (sessionVersion !== capturedSession) {
        return { ok: false, error: HOUSEHOLD_SWITCHED_ERROR }
      }
      return { ok: false, error: extractErrorMessage(error, fallbackError) }
    }
  }

  return {
    getState() {
      return state
    },

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    async syncAuth(authLoading: boolean, householdId: string | null) {
      if (authLoading) {
        if (!state.loading) {
          updateState({ ...state, loading: true })
        }
        return
      }

      if (!householdId) {
        const shouldReset =
          state.householdId !== null ||
          state.loading ||
          state.error !== null ||
          state.snapshot !== EMPTY_SNAPSHOT
        if (shouldReset) {
          sessionVersion += 1
          loadVersion += 1
          updateState({
            householdId: null,
            loading: false,
            error: null,
            snapshot: EMPTY_SNAPSHOT,
            priceBook: EMPTY_PRICE_BOOK,
          })
        }
        authSyncedOnce = true
        return
      }

      if (authSyncedOnce && state.householdId === householdId) {
        return
      }

      authSyncedOnce = true
      sessionVersion += 1
      await loadHousehold(householdId)
    },

    async refetch() {
      if (!state.householdId) return
      await loadHousehold(state.householdId)
    },

    addItem(input: NewItemInput) {
      return runMutation(
        'カテゴリの追加に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.createItem(hid, input),
        applyAddItem
      )
    },

    updateItem(itemId: string, patch: ItemSettingsPatch) {
      return runMutation(
        'カテゴリの更新に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.updateItem(hid, itemId, patch),
        applyUpdateItem
      )
    },

    deleteItem(itemId: string) {
      return runDelete(
        'カテゴリの削除に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.deleteItemCascade(hid, itemId),
        (snapshot) => applyDeleteItemCascade(snapshot, itemId)
      )
    },

    addBrand(input: NewBrandInput) {
      return runMutation(
        'ブランドの追加に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.createBrand(hid, input),
        applyAddBrand
      )
    },

    deleteBrand(brandId: string) {
      return runDelete(
        'ブランドの削除に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.deleteBrandCascade(hid, brandId),
        (snapshot) => applyDeleteBrandCascade(snapshot, brandId)
      )
    },

    addStore(input: NewStoreInput) {
      return runMutation(
        '店舗の追加に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.createStore(hid, input),
        applyAddStore
      )
    },

    deleteStore(storeId: string) {
      return runDelete(
        '店舗の削除に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.deleteStoreCascade(hid, storeId),
        (snapshot) => applyDeleteStoreCascade(snapshot, storeId)
      )
    },

    addRecord(input: NewPurchaseRecordInput) {
      return runMutation(
        '購入記録の保存に失敗しました。通信状況や入力内容を確認して再度お試しください。',
        (hid) => repository.createRecord(hid, input),
        applyAddRecord
      )
    },

    updateRecord(recordId: string, input: UpdatePurchaseRecordInput) {
      return runMutation(
        '購入記録の更新に失敗しました。通信状況や入力内容を確認して再度お試しください。',
        (hid) => repository.updateRecord(hid, recordId, input),
        applyUpdateRecord,
        {
          onError: async (error, targetHouseholdId) => {
            if (error instanceof PurchaseRecordNotFoundError) {
              await loadHousehold(targetHouseholdId)
              return {
                ok: false,
                error: extractErrorMessage(error, PURCHASE_RECORD_NOT_FOUND_MESSAGE),
              }
            }
            return null
          },
        }
      )
    },

    deleteRecord(recordId: string) {
      return runDelete(
        '購入記録の削除に失敗しました。通信状況を確認して再度お試しください。',
        (hid) => repository.deleteRecord(hid, recordId),
        (snapshot) => applyDeleteRecord(snapshot, recordId)
      )
    },
  }
}

export type InMemoryHouseholdRepository = HouseholdRepository & {
  getStoredSnapshot(householdId: string): HouseholdSnapshot
}

export function createInMemoryHouseholdRepository(
  initialByHousehold: Record<string, Partial<HouseholdSnapshot>> = {}
): InMemoryHouseholdRepository {
  const households = new Map<string, HouseholdSnapshot>()
  let nextId = 1

  for (const [householdId, partial] of Object.entries(initialByHousehold)) {
    households.set(householdId, {
      items: (partial.items ?? []).map((i) => ({ ...i })),
      brands: (partial.brands ?? []).map((b) => ({ ...b })),
      stores: (partial.stores ?? []).map((s) => ({ ...s })),
      records: (partial.records ?? []).map((r) => ({ ...r })),
    })
  }

  const getOrCreate = (householdId: string): HouseholdSnapshot => {
    const existing = households.get(householdId)
    if (existing) return existing
    const empty: HouseholdSnapshot = { items: [], brands: [], stores: [], records: [] }
    households.set(householdId, empty)
    return empty
  }

  const cloneSnapshot = (snapshot: HouseholdSnapshot): HouseholdSnapshot => ({
    items: snapshot.items.map((i) => ({ ...i })),
    brands: snapshot.brands.map((b) => ({ ...b })),
    stores: snapshot.stores.map((s) => ({ ...s })),
    records: snapshot.records.map((r) => ({ ...r })),
  })

  return {
    getStoredSnapshot(householdId: string) {
      return cloneSnapshot(getOrCreate(householdId))
    },

    async fetchSnapshot(householdId: string) {
      return cloneSnapshot(getOrCreate(householdId))
    },

    async createItem(householdId: string, input: NewItemInput) {
      const created: Item = {
        id: `item-${nextId++}`,
        ...normalizeNewItemPayload(input),
      }
      households.set(householdId, applyAddItem(getOrCreate(householdId), created))
      return { ...created }
    },

    async updateItem(householdId: string, itemId: string, patch: ItemSettingsPatch) {
      const snapshot = getOrCreate(householdId)
      const existing = snapshot.items.find((item) => item.id === itemId)
      if (!existing) {
        throw new Error('更新対象のカテゴリが見つかりません。')
      }
      const updated: Item = {
        ...existing,
        ...normalizeItemSettingsPatch(patch),
      }
      households.set(householdId, applyUpdateItem(snapshot, updated))
      return { ...updated }
    },

    async deleteItemCascade(householdId: string, itemId: string) {
      households.set(householdId, applyDeleteItemCascade(getOrCreate(householdId), itemId))
    },

    async createBrand(householdId: string, input: NewBrandInput) {
      const created: Brand = {
        id: `brand-${nextId++}`,
        item_id: input.item_id,
        name: input.name.trim(),
        package_type: input.package_type ?? null,
      }
      households.set(householdId, applyAddBrand(getOrCreate(householdId), created))
      return { ...created }
    },

    async deleteBrandCascade(householdId: string, brandId: string) {
      households.set(householdId, applyDeleteBrandCascade(getOrCreate(householdId), brandId))
    },

    async createStore(householdId: string, input: NewStoreInput) {
      const created: StoreDef = {
        id: `store-${nextId++}`,
        name: input.name.trim(),
      }
      households.set(householdId, applyAddStore(getOrCreate(householdId), created))
      return { ...created }
    },

    async deleteStoreCascade(householdId: string, storeId: string) {
      households.set(householdId, applyDeleteStoreCascade(getOrCreate(householdId), storeId))
    },

    async createRecord(householdId: string, input: NewPurchaseRecordInput) {
      const created: PurchaseRecord = {
        id: `record-${nextId++}`,
        ...normalizePurchaseRecordPayload(input),
      }
      households.set(householdId, applyAddRecord(getOrCreate(householdId), created))
      return { ...created }
    },

    async updateRecord(
      householdId: string,
      recordId: string,
      input: UpdatePurchaseRecordInput
    ) {
      const current = getOrCreate(householdId)
      if (!current.records.some((r) => r.id === recordId)) {
        throw new PurchaseRecordNotFoundError()
      }
      const updated: PurchaseRecord = {
        id: recordId,
        ...normalizePurchaseRecordPayload(input),
      }
      households.set(householdId, applyUpdateRecord(current, updated))
      return { ...updated }
    },

    async deleteRecord(householdId: string, recordId: string) {
      households.set(householdId, applyDeleteRecord(getOrCreate(householdId), recordId))
    },
  }
}
