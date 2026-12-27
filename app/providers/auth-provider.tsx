'use client'

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createFirebaseSessionGateway } from '@/lib/firebase/session-gateway'
import {
  createSessionStore,
  type ProfileUpdateInput,
  type SaveProfileResult,
  type SessionActionResult,
  type SessionUser,
  type UserProfile,
} from '@/lib/domain'

export type AuthContextValue = {
  user: SessionUser | null
  profile: UserProfile | null
  householdId: string | null
  loading: boolean
  profileError: string | null
  configured: boolean
  signInWithGoogle: () => Promise<SessionActionResult>
  signInWithEmail: (email: string, password: string) => Promise<SessionActionResult>
  signUpWithEmail: (email: string, password: string) => Promise<SessionActionResult>
  signOutUser: () => Promise<SessionActionResult>
  retryProfile: () => Promise<void>
  saveProfile: (input: ProfileUpdateInput) => Promise<SaveProfileResult>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => createSessionStore(createFirebaseSessionGateway()))
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)

  useEffect(() => store.start(), [store])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      profile: state.profile,
      householdId: state.householdId,
      loading: state.loading,
      profileError: state.profileError,
      configured: state.configured,
      signInWithGoogle: store.signInWithGoogle,
      signInWithEmail: store.signInWithEmail,
      signUpWithEmail: store.signUpWithEmail,
      signOutUser: store.signOutUser,
      retryProfile: store.retryProfile,
      saveProfile: store.saveProfile,
    }),
    [state, store]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
