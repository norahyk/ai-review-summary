'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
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
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react'
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase/client'
import {
  ensureUserProfile,
  updateUserProfile,
  type ProfileUpdateInput,
  type UserProfile,
} from '@/lib/firebase/profile'
import { Button } from '@/components/ui/button'

type AuthContextValue = {
  user: User | null
  profile: UserProfile | null
  householdId: string | null
  loading: boolean
  profileError: string | null
  configured: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (email: string, password: string) => Promise<void>
  signOutUser: () => Promise<void>
  retryProfile: () => Promise<void>
  saveProfile: (input: ProfileUpdateInput) => Promise<UserProfile>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseConfigured()
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(configured)
  const [profileError, setProfileError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const loadProfileForUser = useCallback(async (firebaseUser: User, seq: number) => {
    const db = getFirebaseDb()
    try {
      const ensured = await ensureUserProfile(db, firebaseUser)
      if (requestSeqRef.current !== seq) return
      setProfile(ensured)
      setProfileError(null)
    } catch (error) {
      if (requestSeqRef.current !== seq) return
      console.error('Failed to initialize user profile:', error)
      setProfile(null)
      setProfileError('プロフィール情報の読み込みに失敗しました。通信環境や Firebase 設定を確認して再試行してください。')
    } finally {
      if (requestSeqRef.current === seq) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!configured) {
      return
    }

    const auth = getFirebaseAuth()
    const seqRef = requestSeqRef

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const seq = ++seqRef.current
      setUser(firebaseUser)
      setProfileError(null)

      if (firebaseUser) {
        setLoading(true)
        setProfile(null)
        void loadProfileForUser(firebaseUser, seq)
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => {
      seqRef.current++
      unsubscribe()
    }
  }, [configured, loadProfileForUser])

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
    requestSeqRef.current++
    const auth = getFirebaseAuth()
    await signOut(auth)
    setUser(null)
    setProfile(null)
    setProfileError(null)
    setLoading(false)
  }, [])

  const retryProfile = useCallback(async () => {
    if (!user) return
    const seq = ++requestSeqRef.current
    setLoading(true)
    setProfileError(null)
    await loadProfileForUser(user, seq)
  }, [user, loadProfileForUser])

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
        profileError,
        configured,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signOutUser,
        retryProfile,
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
  const { user, profile, loading, profileError, configured, retryProfile, signOutUser } = useAuth()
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

  if (profileError || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-sm w-full space-y-4 text-center">
          <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
          <p className="text-sm font-medium text-foreground">
            {profileError || 'アカウントの初期化に失敗しました。'}
          </p>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={() => void retryProfile()} className="w-full">
              <RefreshCw className="w-4 h-4 mr-2" />
              再試行する
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await signOutUser()
                router.replace('/login')
              }}
              className="w-full"
            >
              <LogOut className="w-4 h-4 mr-2" />
              ログアウト
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
