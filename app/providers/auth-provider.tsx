'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth'
import { Loader2 } from 'lucide-react'
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase/client'
import {
  ensureUserProfile,
  fetchUserProfile,
  updateUserProfile,
  type ProfileUpdateInput,
  type UserProfile,
} from '@/lib/firebase/profile'

type AuthContextValue = {
  user: User | null
  profile: UserProfile | null
  householdId: string | null
  loading: boolean
  configured: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (email: string, password: string) => Promise<void>
  signOutUser: () => Promise<void>
  refreshProfile: () => Promise<void>
  saveProfile: (input: ProfileUpdateInput) => Promise<UserProfile>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseConfigured()
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(configured)

  useEffect(() => {
    if (!configured) {
      return
    }

    const auth = getFirebaseAuth()
    const db = getFirebaseDb()

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        setUser(firebaseUser)
        if (firebaseUser) {
          const ensured = await ensureUserProfile(db, firebaseUser)
          setProfile(ensured)
        } else {
          setProfile(null)
        }
      } catch (error) {
        console.error('Failed to initialize user profile:', error)
        setProfile(null)
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [configured])

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth()
    const provider = new GoogleAuthProvider()
    await signInWithPopup(auth, provider)
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth()
    await signInWithEmailAndPassword(auth, email, password)
  }, [])

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth()
    await createUserWithEmailAndPassword(auth, email, password)
  }, [])

  const signOutUser = useCallback(async () => {
    const auth = getFirebaseAuth()
    await signOut(auth)
    setProfile(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    const db = getFirebaseDb()
    const latest = await fetchUserProfile(db, user.uid)
    if (latest) {
      setProfile(latest)
    }
  }, [user])

  const saveProfile = useCallback(
    async (input: ProfileUpdateInput) => {
      if (!user || !profile) {
        throw new Error('プロフィールを更新するにはログインが必要です。')
      }
      const db = getFirebaseDb()
      const updated = await updateUserProfile(db, user.uid, profile, input)
      setProfile(updated)
      return updated
    },
    [user, profile]
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        householdId: profile?.household_id ?? null,
        loading,
        configured,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signOutUser,
        refreshProfile,
        saveProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, configured } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && configured && !user) {
      router.replace('/login')
    }
  }, [loading, configured, user, router])

  if (!configured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-2">
          <h1 className="text-lg font-bold">Firebase が未設定です</h1>
          <p className="text-sm text-muted-foreground">
            <code>.env.local</code> に <code>NEXT_PUBLIC_FIREBASE_*</code> 環境変数を設定してください。
          </p>
        </div>
      </div>
    )
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return <>{children}</>
}
