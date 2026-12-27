import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase/client'
import {
  translateAuthError,
  translateFirestoreError,
  translateProfileUpdateError,
} from '@/lib/firebase/firebase-errors'
import {
  DEFAULT_COMPARISON_METRIC,
  isComparisonMetric,
  type SessionGateway,
  type SessionUser,
  type UserProfile,
  type ValidatedProfilePatch,
} from '@/lib/domain'

function toSessionUser(firebaseUser: FirebaseUser | null): SessionUser | null {
  if (!firebaseUser) return null
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
  }
}

async function fetchUserProfile(db: Firestore, uid: string): Promise<UserProfile | null> {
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
    primary_comparison_metric: isComparisonMetric(data.primary_comparison_metric)
      ? data.primary_comparison_metric
      : DEFAULT_COMPARISON_METRIC,
  }
}

export type FirebaseSessionGatewayDeps = {
  readonly configured?: boolean
  readonly getAuth?: () => Auth
  readonly getDb?: () => Firestore
}

export function createFirebaseSessionGateway(
  deps?: FirebaseSessionGatewayDeps
): SessionGateway {
  const configured = deps?.configured ?? isFirebaseConfigured()
  const resolveAuth = deps?.getAuth ?? getFirebaseAuth
  const resolveDb = deps?.getDb ?? getFirebaseDb

  return {
    configured,

    subscribeAuthState(listener: (user: SessionUser | null) => void) {
      const auth = resolveAuth()
      return onAuthStateChanged(auth, (firebaseUser) => {
        listener(toSessionUser(firebaseUser))
      })
    },

    async ensureProfile(user: SessionUser): Promise<UserProfile> {
      try {
        const db = resolveDb()
        const existing = await fetchUserProfile(db, user.uid)
        if (existing && existing.household_id) {
          return existing
        }

        const householdRef = doc(collection(db, 'households'))
        const userRef = doc(db, 'users', user.uid)
        const sanitizedDisplayName = user.displayName?.trim().slice(0, 100) || null

        const initialProfile: UserProfile = {
          email: user.email ?? '',
          full_name: sanitizedDisplayName,
          username: null,
          website: null,
          household_id: householdRef.id,
          primary_comparison_metric: DEFAULT_COMPARISON_METRIC,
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
      } catch (error) {
        console.error('Failed to initialize user profile:', error)
        throw translateFirestoreError(error, 'プロフィール情報の読み込み')
      }
    },

    async updateProfile(uid: string, validated: ValidatedProfilePatch): Promise<void> {
      try {
        const db = resolveDb()
        const userRef = doc(db, 'users', uid)
        await updateDoc(userRef, {
          ...validated.patch,
          updated_at: serverTimestamp(),
        })
      } catch (error) {
        console.error('Failed to update user profile:', error)
        throw translateProfileUpdateError(error, validated.householdChanged)
      }
    },

    async signInWithGoogle(): Promise<void> {
      try {
        const auth = resolveAuth()
        const provider = new GoogleAuthProvider()
        await signInWithPopup(auth, provider)
      } catch (error) {
        throw translateAuthError(error)
      }
    },

    async signInWithEmail(email: string, password: string): Promise<void> {
      try {
        const auth = resolveAuth()
        await signInWithEmailAndPassword(auth, email, password)
      } catch (error) {
        throw translateAuthError(error)
      }
    },

    async signUpWithEmail(email: string, password: string): Promise<void> {
      try {
        const auth = resolveAuth()
        await createUserWithEmailAndPassword(auth, email, password)
      } catch (error) {
        throw translateAuthError(error)
      }
    },

    async signOut(): Promise<void> {
      try {
        const auth = resolveAuth()
        await signOut(auth)
      } catch (error) {
        throw translateAuthError(error)
      }
    },
  }
}
