import type { User } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { getFirebaseErrorCode } from '@/lib/firebase/auth-errors'

export type ComparisonMetric = 'LATEST' | 'AVG3' | 'MIN1Y'

export type UserProfile = {
  email: string
  full_name: string | null
  username: string | null
  website: string | null
  household_id: string
  primary_comparison_metric: ComparisonMetric
}

export type ProfileUpdateInput = Partial<{
  full_name: string | null
  username: string | null
  website: string | null
  household_id: string
  primary_comparison_metric: ComparisonMetric
}>

const VALID_METRICS: readonly ComparisonMetric[] = ['LATEST', 'AVG3', 'MIN1Y']
const DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/

export function isComparisonMetric(value: unknown): value is ComparisonMetric {
  return typeof value === 'string' && VALID_METRICS.includes(value as ComparisonMetric)
}

function normalizeMetric(value: unknown): ComparisonMetric {
  return isComparisonMetric(value) ? value : 'LATEST'
}

export async function fetchUserProfile(db: Firestore, uid: string): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid)
  const snap = await getDoc(userRef)
  if (!snap.exists()) {
    return null
  }
  const data = snap.data()
  return {
    email: typeof data.email === 'string' ? data.email : '',
    full_name: typeof data.full_name === 'string' ? data.full_name : null,
    username: typeof data.username === 'string' ? data.username : null,
    website: typeof data.website === 'string' ? data.website : null,
    household_id: typeof data.household_id === 'string' ? data.household_id : '',
    primary_comparison_metric: normalizeMetric(data.primary_comparison_metric),
  }
}

export async function ensureUserProfile(db: Firestore, user: User): Promise<UserProfile> {
  const existing = await fetchUserProfile(db, user.uid)
  if (existing && existing.household_id) {
    return existing
  }

  const householdRef = doc(collection(db, 'households'))
  const userRef = doc(db, 'users', user.uid)
  const sanitizedDisplayName = user.displayName?.trim().slice(0, 100) || null

  const initialProfile: UserProfile = {
    email: user.email || '',
    full_name: sanitizedDisplayName,
    username: null,
    website: null,
    household_id: householdRef.id,
    primary_comparison_metric: 'LATEST',
  }

  const batch = writeBatch(db)
  batch.set(householdRef, {
    name: sanitizedDisplayName || 'My Household',
    created_by: user.uid,
    created_at: serverTimestamp(),
  })
  batch.set(userRef, {
    ...initialProfile,
    updated_at: serverTimestamp(),
  })
  await batch.commit()

  return initialProfile
}

export async function updateUserProfile(
  db: Firestore,
  uid: string,
  currentProfile: UserProfile,
  input: ProfileUpdateInput
): Promise<UserProfile> {
  const patch: Record<string, unknown> = {
    updated_at: serverTimestamp(),
  }
  const nextProfile: UserProfile = { ...currentProfile }

  if (input.full_name !== undefined) {
    const val = input.full_name?.trim() || null
    if (val && val.length > 100) {
      throw new Error('お名前は100文字以内で入力してください。')
    }
    patch.full_name = val
    nextProfile.full_name = val
  }

  if (input.username !== undefined) {
    const val = input.username?.trim() || null
    if (val && val.length > 50) {
      throw new Error('ユーザー名は50文字以内で入力してください。')
    }
    patch.username = val
    nextProfile.username = val
  }

  if (input.website !== undefined) {
    const val = input.website?.trim() || null
    if (val && val.length > 300) {
      throw new Error('WebサイトURLは300文字以内で入力してください。')
    }
    patch.website = val
    nextProfile.website = val
  }

  let householdChanged = false
  if (input.household_id !== undefined) {
    const trimmedHouseholdId = input.household_id.trim()
    if (!trimmedHouseholdId) {
      throw new Error('招待コード（共有グループID）を入力してください。')
    }
    if (!DOC_ID_REGEX.test(trimmedHouseholdId)) {
      throw new Error('招待コード（共有グループID）の形式が正しくありません。')
    }
    householdChanged = trimmedHouseholdId !== currentProfile.household_id
    patch.household_id = trimmedHouseholdId
    nextProfile.household_id = trimmedHouseholdId
  }

  if (input.primary_comparison_metric !== undefined) {
    if (!isComparisonMetric(input.primary_comparison_metric)) {
      throw new Error('比較指標の指定が正しくありません。')
    }
    patch.primary_comparison_metric = input.primary_comparison_metric
    nextProfile.primary_comparison_metric = input.primary_comparison_metric
  }

  const userRef = doc(db, 'users', uid)
  try {
    await updateDoc(userRef, patch)
  } catch (error) {
    const code = getFirebaseErrorCode(error)
    if (code === 'permission-denied') {
      if (householdChanged) {
        throw new Error('指定された招待コード（共有グループID）が見つかりません。コードを確認してください。')
      }
      throw new Error('プロフィールの更新権限がないか、入力内容が制限を超えています。')
    }
    throw error
  }

  return nextProfile
}
