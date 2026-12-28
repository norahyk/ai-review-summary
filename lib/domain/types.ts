export const PACKAGE_TYPES = ['bottle', 'refill', 'box'] as const
export type PackageTypeValue = (typeof PACKAGE_TYPES)[number]
export type PackageType = PackageTypeValue | null

export function isPackageTypeValue(value: unknown): value is PackageTypeValue {
  return typeof value === 'string' && (PACKAGE_TYPES as readonly string[]).includes(value)
}

export const COMPARISON_METRICS = ['LATEST', 'AVG3', 'MIN1Y'] as const
export type ComparisonMetric = (typeof COMPARISON_METRICS)[number]

export const DEFAULT_COMPARISON_METRIC: ComparisonMetric = 'LATEST'

export const COMPARISON_METRIC_OPTIONS: readonly {
  readonly value: ComparisonMetric
  readonly label: string
}[] = [
  { value: 'LATEST', label: '最新の購入単価' },
  { value: 'AVG3', label: '直近3件の平均単価' },
  { value: 'MIN1Y', label: '過去1年の最安値' },
]

export function isComparisonMetric(value: unknown): value is ComparisonMetric {
  return typeof value === 'string' && (COMPARISON_METRICS as readonly string[]).includes(value)
}

export const ITEM_LOCATIONS = [
  'キッチン',
  '洗面',
  'ランドリー',
  'お風呂',
  'トイレ',
  'その他',
] as const
export type ItemLocation = (typeof ITEM_LOCATIONS)[number]

export type Item = {
  id: string
  name: string
  icon_name?: string | null
  location?: string | null
  base_unit_label: string
  base_unit_value: number
  pack_input_enabled?: boolean
  pack_unit_label?: string | null
}

export type ItemPackSettingsPatch = {
  readonly icon_name?: string | null
  readonly location?: string | null
  readonly pack_input_enabled: boolean
  readonly pack_unit_label: string | null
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
  unit_amount?: number
  pack_count?: number
  unit_price: number
  purchase_date: string
}

export type NewItemInput = Omit<Item, 'id'>
export type NewBrandInput = Omit<Brand, 'id'>
export type NewStoreInput = Omit<StoreDef, 'id'>
export type NewPurchaseRecordInput = Omit<PurchaseRecord, 'id'>
export type UpdatePurchaseRecordInput = Omit<PurchaseRecord, 'id'>

export type HouseholdSnapshot = {
  readonly items: readonly Item[]
  readonly brands: readonly Brand[]
  readonly stores: readonly StoreDef[]
  readonly records: readonly PurchaseRecord[]
}
