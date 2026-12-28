import type {
  Brand,
  ComparisonMetric,
  Item,
  PurchaseRecord,
  StoreDef,
} from '../../lib/domain/types'

export const E2E_PROJECT_ID = 'demo-kaidoki-checker'

const AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9199'
const FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8180'
const EMULATOR_API_KEY = 'demo-api-key'
const DEFAULT_CREATED_AT = '2026-01-15T10:00:00.000Z'

const ADMIN_AUTH_HEADERS = {
  Authorization: 'Bearer owner',
} as const

export type FirestoreTimestampMarker = {
  readonly __timestamp: string
}

export function firestoreTimestamp(isoString: string): FirestoreTimestampMarker {
  return { __timestamp: isoString }
}

export type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { mapValue: { fields: Record<string, FirestoreValue> } }
  | { arrayValue: { values?: FirestoreValue[] } }

export type FirestoreDocument = {
  readonly name: string
  readonly fields?: Record<string, FirestoreValue>
  readonly createTime?: string
  readonly updateTime?: string
}

export type SeedItem = Readonly<Item>
export type SeedBrand = Readonly<Brand>
export type SeedStore = Readonly<StoreDef>
export type SeedPurchaseRecord = Readonly<PurchaseRecord> & {
  readonly created_at?: string
}

export type SeedHouseholdOptions = {
  readonly projectId?: string
  readonly householdId: string
  readonly householdName?: string
  readonly user: {
    readonly uid: string
    readonly email: string
    readonly primary_comparison_metric?: ComparisonMetric
  }
  readonly items: readonly SeedItem[]
  readonly brands: readonly SeedBrand[]
  readonly stores: readonly SeedStore[]
  readonly records: readonly SeedPurchaseRecord[]
}

function isTimestampMarker(value: unknown): value is FirestoreTimestampMarker {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__timestamp' in value &&
    typeof (value as { __timestamp: unknown }).__timestamp === 'string'
  )
}

function toFirestoreValue(value: unknown): FirestoreValue {
  if (value === null) {
    return { nullValue: null }
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() }
  }
  if (isTimestampMarker(value)) {
    return { timestampValue: value.__timestamp }
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value }
  }
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value }
  }
  if (typeof value === 'string') {
    return { stringValue: value }
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => toFirestoreValue(item)),
      },
    }
  }
  if (typeof value === 'object') {
    return {
      mapValue: {
        fields: toFirestoreFields(value as Record<string, unknown>),
      },
    }
  }
  throw new Error(`Unsupported Firestore value type: ${typeof value}`)
}

function toFirestoreFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    fields[key] = toFirestoreValue(value)
  }
  return fields
}

function firestoreDocUrl(projectId: string, docPath: string): string {
  const normalizedPath = docPath.replace(/^\/+/, '')
  return `http://${FIRESTORE_EMULATOR_HOST}/v1/projects/${projectId}/databases/(default)/documents/${normalizedPath}`
}

async function assertOkResponse(res: Response, context: string): Promise<void> {
  if (res.ok) return
  const body = await res.text().catch(() => '')
  throw new Error(`${context} failed (${res.status} ${res.statusText}): ${body}`)
}

export async function clearEmulators(projectId: string = E2E_PROJECT_ID): Promise<void> {
  const [authRes, firestoreRes] = await Promise.all([
    fetch(`http://${AUTH_EMULATOR_HOST}/emulator/v1/projects/${projectId}/accounts`, {
      method: 'DELETE',
    }),
    fetch(
      `http://${FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
      { method: 'DELETE' }
    ),
  ])

  await Promise.all([
    assertOkResponse(authRes, 'Clear Auth Emulator'),
    assertOkResponse(firestoreRes, 'Clear Firestore Emulator'),
  ])
}

export async function createEmulatorUser(params: {
  readonly email: string
  readonly password: string
}): Promise<{ readonly localId: string; readonly email: string }> {
  const res = await fetch(
    `http://${AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${EMULATOR_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email,
        password: params.password,
        returnSecureToken: true,
      }),
    }
  )

  await assertOkResponse(res, 'Create Auth Emulator user')
  const json = (await res.json()) as { localId: string; email: string }
  return { localId: json.localId, email: json.email }
}

export async function setDocument(
  projectId: string,
  docPath: string,
  data: Record<string, unknown>
): Promise<FirestoreDocument> {
  const res = await fetch(firestoreDocUrl(projectId, docPath), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...ADMIN_AUTH_HEADERS,
    },
    body: JSON.stringify({
      fields: toFirestoreFields(data),
    }),
  })

  await assertOkResponse(res, `Set Firestore document ${docPath}`)
  return (await res.json()) as FirestoreDocument
}

export async function getDocument(
  projectId: string,
  docPath: string
): Promise<FirestoreDocument | null> {
  const res = await fetch(firestoreDocUrl(projectId, docPath), {
    method: 'GET',
    headers: ADMIN_AUTH_HEADERS,
  })

  if (res.status === 404) {
    return null
  }
  await assertOkResponse(res, `Get Firestore document ${docPath}`)
  return (await res.json()) as FirestoreDocument
}

export async function listDocuments(
  projectId: string,
  collectionPath: string
): Promise<FirestoreDocument[]> {
  const res = await fetch(firestoreDocUrl(projectId, collectionPath), {
    method: 'GET',
    headers: ADMIN_AUTH_HEADERS,
  })

  if (res.status === 404) {
    return []
  }
  await assertOkResponse(res, `List Firestore documents ${collectionPath}`)
  const json = (await res.json()) as { documents?: FirestoreDocument[] }
  return json.documents ?? []
}

export async function deleteDocument(projectId: string, docPath: string): Promise<void> {
  const res = await fetch(firestoreDocUrl(projectId, docPath), {
    method: 'DELETE',
    headers: ADMIN_AUTH_HEADERS,
  })

  if (res.status === 404) {
    return
  }
  await assertOkResponse(res, `Delete Firestore document ${docPath}`)
}

export function readNumberField(
  doc: FirestoreDocument | null,
  fieldName: string
): number | undefined {
  const field = doc?.fields?.[fieldName]
  if (!field) return undefined
  if ('integerValue' in field) return Number(field.integerValue)
  if ('doubleValue' in field) return field.doubleValue
  return undefined
}

export function readStringField(
  doc: FirestoreDocument | null,
  fieldName: string
): string | undefined {
  const field = doc?.fields?.[fieldName]
  if (!field || !('stringValue' in field)) return undefined
  return field.stringValue
}

export function isNullField(
  doc: FirestoreDocument | null,
  fieldName: string
): boolean {
  const field = doc?.fields?.[fieldName]
  return Boolean(field && 'nullValue' in field)
}

export function readTimestampField(
  doc: FirestoreDocument | null,
  fieldName: string
): string | undefined {
  const field = doc?.fields?.[fieldName]
  if (!field || !('timestampValue' in field)) return undefined
  return field.timestampValue
}

export async function seedHousehold(options: SeedHouseholdOptions): Promise<void> {
  const projectId = options.projectId ?? E2E_PROJECT_ID
  const { householdId, user } = options
  const nowIso = new Date().toISOString()

  await setDocument(projectId, `households/${householdId}`, {
    name: options.householdName ?? 'E2E Test Household',
    created_by: user.uid,
    created_at: firestoreTimestamp(nowIso),
  })

  await setDocument(projectId, `users/${user.uid}`, {
    email: user.email,
    full_name: null,
    username: null,
    website: null,
    household_id: householdId,
    primary_comparison_metric: user.primary_comparison_metric ?? 'LATEST',
    updated_at: firestoreTimestamp(nowIso),
  })

  const writes: Promise<FirestoreDocument>[] = []

  for (const item of options.items) {
    writes.push(
      setDocument(projectId, `households/${householdId}/items/${item.id}`, {
        name: item.name,
        icon_name: item.icon_name ?? null,
        location: item.location ?? null,
        base_unit_label: item.base_unit_label,
        base_unit_value: item.base_unit_value,
        pack_input_enabled: item.pack_input_enabled ?? false,
        pack_unit_label: item.pack_unit_label ?? null,
      })
    )
  }

  for (const brand of options.brands) {
    writes.push(
      setDocument(projectId, `households/${householdId}/brands/${brand.id}`, {
        item_id: brand.item_id,
        name: brand.name,
        package_type: brand.package_type ?? null,
      })
    )
  }

  for (const store of options.stores) {
    writes.push(
      setDocument(projectId, `households/${householdId}/stores/${store.id}`, {
        name: store.name,
      })
    )
  }

  for (const record of options.records) {
    const payload: Record<string, unknown> = {
      brand_id: record.brand_id,
      store_id: record.store_id,
      purchase_date: record.purchase_date,
      price_without_tax: record.price_without_tax,
      content_amount: record.content_amount,
      unit_price: record.unit_price,
      created_at: firestoreTimestamp(record.created_at ?? DEFAULT_CREATED_AT),
    }
    if (record.unit_amount !== undefined && record.pack_count !== undefined) {
      payload.unit_amount = record.unit_amount
      payload.pack_count = Math.trunc(record.pack_count)
    }
    writes.push(
      setDocument(
        projectId,
        `households/${householdId}/purchase_records/${record.id}`,
        payload
      )
    )
  }

  await Promise.all(writes)
}
