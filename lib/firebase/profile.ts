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

export type ComparisonMetric = 'LATEST' | 'AVG3' | 'MIN1Y'

export type UserProfile = {
  email: string
  full_name: string | null
  username: string | null
  website: string | null
  household_id: string
  primary_comparison_metric: ComparisonMetric
}

export type ProfileUpdateInput = {
  full_name: string | null
  username: string | null
  website: string | null
  household_id: string
  primary_comparison_metric?: ComparisonMetric
}

const VALID_METRICS: ComparisonMetric[] = ['LATEST', 'AVG3', 'MIN1Y']

function normalizeMetric(value: unknown): ComparisonMetric {
  if (typeof value === 'string' && VALID_METRICS.includes(value as ComparisonMetric)) {
    return value as ComparisonMetric
  }
  return 'LATEST'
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

  const initialProfile: UserProfile = {
    email: user.email || '',
    full_name: user.displayName || null,
    username: null,
    website: null,
    household_id: householdRef.id,
    primary_comparison_metric: 'LATEST',
  }

  const batch = writeBatch(db)
  batch.set(householdRef, {
    name: user.displayName || 'My Household',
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
  const trimmedHouseholdId = input.household_id.trim()
  if (!trimmedHouseholdId) {
    throw new Error('招待コード（共有グループID）を入力してください。')
  }

  const nextProfile: UserProfile = {
    email: currentProfile.email,
    full_name: input.full_name?.trim() || null,
    username: input.username?.trim() || null,
    website: input.website?.trim() || null,
    household_id: trimmedHouseholdId,
    primary_comparison_metric: input.primary_comparison_metric ?? currentProfile.primary_comparison_metric,
  }

  const userRef = doc(db, 'users', uid)
  try {
    await updateDoc(userRef, {
      full_name: nextProfile.full_name,
      username: nextProfile.username,
      website: nextProfile.website,
      household_id: nextProfile.household_id,
      primary_comparison_metric: nextProfile.primary_comparison_metric,
      updated_at: serverTimestamp(),
    })
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : ''
    if (code === 'permission-denied' && trimmedHouseholdId !== currentProfile.household_id) {
      throw new Error('指定された招待コード（共有グループID）が見つかりません。コードを確認してください。')
    }
    throw error
  }

  return nextProfile
}
