import {
  DEFAULT_COMPARISON_METRIC,
  isComparisonMetric,
  type ComparisonMetric,
} from './types'

export type SessionUser = {
  readonly uid: string
  readonly email: string | null
  readonly displayName: string | null
}

export type UserProfile = {
  readonly email: string
  readonly full_name: string | null
  readonly username: string | null
  readonly website: string | null
  readonly household_id: string
  readonly primary_comparison_metric: ComparisonMetric
}

export type ProfileUpdateInput = Partial<{
  readonly full_name: string | null
  readonly username: string | null
  readonly website: string | null
  readonly household_id: string
  readonly primary_comparison_metric: ComparisonMetric
}>

export type ValidatedProfilePatch = {
  readonly patch: Partial<Omit<UserProfile, 'email'>>
  readonly nextProfile: UserProfile
  readonly householdChanged: boolean
}

export type SessionActionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string }

export type SaveProfileResult =
  | { readonly ok: true; readonly data: UserProfile }
  | { readonly ok: false; readonly error: string }

export type SessionState = {
  readonly user: SessionUser | null
  readonly profile: UserProfile | null
  readonly householdId: string | null
  readonly loading: boolean
  readonly profileError: string | null
  readonly configured: boolean
}

export interface SessionGateway {
  readonly configured: boolean
  subscribeAuthState(listener: (user: SessionUser | null) => void): () => void
  ensureProfile(user: SessionUser): Promise<UserProfile>
  updateProfile(uid: string, validated: ValidatedProfilePatch): Promise<void>
  signInWithGoogle(): Promise<void>
  signInWithEmail(email: string, password: string): Promise<void>
  signUpWithEmail(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

export interface SessionStore {
  getState(): SessionState
  subscribe(listener: () => void): () => void
  start(): () => void
  signInWithGoogle(): Promise<SessionActionResult>
  signInWithEmail(email: string, password: string): Promise<SessionActionResult>
  signUpWithEmail(email: string, password: string): Promise<SessionActionResult>
  signOutUser(): Promise<SessionActionResult>
  retryProfile(): Promise<void>
  saveProfile(input: ProfileUpdateInput): Promise<SaveProfileResult>
}

const DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/
const PROFILE_INIT_FALLBACK_ERROR =
  'プロフィール情報の読み込みに失敗しました。通信環境や設定を確認して再試行してください。'

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

type PrepareProfileUpdateResult =
  | { readonly ok: true; readonly value: ValidatedProfilePatch }
  | { readonly ok: false; readonly error: string }

function prepareProfileUpdate(
  currentProfile: UserProfile,
  input: ProfileUpdateInput
): PrepareProfileUpdateResult {
  const patch: {
    full_name?: string | null
    username?: string | null
    website?: string | null
    household_id?: string
    primary_comparison_metric?: ComparisonMetric
  } = {}
  const nextProfile: {
    email: string
    full_name: string | null
    username: string | null
    website: string | null
    household_id: string
    primary_comparison_metric: ComparisonMetric
  } = { ...currentProfile }

  if (input.full_name !== undefined) {
    const val = input.full_name?.trim() || null
    if (val && val.length > 100) {
      return { ok: false, error: 'お名前は100文字以内で入力してください。' }
    }
    patch.full_name = val
    nextProfile.full_name = val
  }

  if (input.username !== undefined) {
    const val = input.username?.trim() || null
    if (val && val.length > 50) {
      return { ok: false, error: 'ユーザー名は50文字以内で入力してください。' }
    }
    patch.username = val
    nextProfile.username = val
  }

  if (input.website !== undefined) {
    const val = input.website?.trim() || null
    if (val && val.length > 300) {
      return { ok: false, error: 'WebサイトURLは300文字以内で入力してください。' }
    }
    patch.website = val
    nextProfile.website = val
  }

  let householdChanged = false
  if (input.household_id !== undefined) {
    const trimmedHouseholdId = input.household_id.trim()
    if (!trimmedHouseholdId) {
      return { ok: false, error: '招待コード（世帯ID）を入力してください。' }
    }
    if (!DOC_ID_REGEX.test(trimmedHouseholdId)) {
      return { ok: false, error: '招待コード（世帯ID）の形式が正しくありません。' }
    }
    householdChanged = trimmedHouseholdId !== currentProfile.household_id
    patch.household_id = trimmedHouseholdId
    nextProfile.household_id = trimmedHouseholdId
  }

  if (input.primary_comparison_metric !== undefined) {
    if (!isComparisonMetric(input.primary_comparison_metric)) {
      return { ok: false, error: '比較指標の指定が正しくありません。' }
    }
    patch.primary_comparison_metric = input.primary_comparison_metric
    nextProfile.primary_comparison_metric = input.primary_comparison_metric
  }

  return {
    ok: true,
    value: {
      patch,
      nextProfile,
      householdChanged,
    },
  }
}

export function createSessionStore(gateway: SessionGateway): SessionStore {
  const listeners = new Set<() => void>()
  let requestSeq = 0

  let state: SessionState = {
    user: null,
    profile: null,
    householdId: null,
    loading: gateway.configured,
    profileError: null,
    configured: gateway.configured,
  }

  const emit = () => {
    for (const listener of listeners) {
      listener()
    }
  }

  const updateState = (next: SessionState) => {
    state = next
    emit()
  }

  const loadProfileForUser = async (user: SessionUser, seq: number) => {
    try {
      const ensured = await gateway.ensureProfile(user)
      if (requestSeq !== seq) return
      updateState({
        ...state,
        user,
        profile: ensured,
        householdId: ensured.household_id,
        profileError: null,
        loading: false,
      })
    } catch (error) {
      if (requestSeq !== seq) return
      updateState({
        ...state,
        user,
        profile: null,
        householdId: null,
        profileError: extractErrorMessage(error, PROFILE_INIT_FALLBACK_ERROR),
        loading: false,
      })
    }
  }

  const runAuthAction = async (
    fallbackError: string,
    action: () => Promise<void>
  ): Promise<SessionActionResult> => {
    if (!gateway.configured) {
      return { ok: false, error: '認証機能が設定されていません。環境変数を確認してください。' }
    }
    try {
      await action()
      return { ok: true }
    } catch (error) {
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

    start() {
      if (!gateway.configured) {
        return () => {}
      }

      const unsubscribe = gateway.subscribeAuthState((user) => {
        const seq = ++requestSeq
        if (user) {
          updateState({
            ...state,
            user,
            profile: null,
            householdId: null,
            profileError: null,
            loading: true,
          })
          void loadProfileForUser(user, seq)
        } else {
          updateState({
            ...state,
            user: null,
            profile: null,
            householdId: null,
            profileError: null,
            loading: false,
          })
        }
      })

      return () => {
        requestSeq += 1
        unsubscribe()
      }
    },

    signInWithGoogle() {
      return runAuthAction('ログインに失敗しました。もう一度お試しください。', () =>
        gateway.signInWithGoogle()
      )
    },

    async signInWithEmail(email: string, password: string) {
      const trimmedEmail = email.trim()
      if (!trimmedEmail || !password) {
        return { ok: false, error: 'メールアドレスとパスワードを入力してください。' }
      }
      return runAuthAction('ログインに失敗しました。もう一度お試しください。', () =>
        gateway.signInWithEmail(trimmedEmail, password)
      )
    },

    async signUpWithEmail(email: string, password: string) {
      const trimmedEmail = email.trim()
      if (!trimmedEmail || !password) {
        return { ok: false, error: 'メールアドレスとパスワードを入力してください。' }
      }
      return runAuthAction('新規登録に失敗しました。もう一度お試しください。', () =>
        gateway.signUpWithEmail(trimmedEmail, password)
      )
    },

    async signOutUser() {
      if (!gateway.configured) {
        return { ok: true }
      }
      const seq = ++requestSeq
      try {
        await gateway.signOut()
        if (requestSeq === seq) {
          updateState({
            ...state,
            user: null,
            profile: null,
            householdId: null,
            profileError: null,
            loading: false,
          })
        }
        return { ok: true }
      } catch (error) {
        return {
          ok: false,
          error: extractErrorMessage(error, 'ログアウトに失敗しました。もう一度お試しください。'),
        }
      }
    },

    async retryProfile() {
      const currentUser = state.user
      if (!currentUser) return
      const seq = ++requestSeq
      updateState({
        ...state,
        profileError: null,
        loading: true,
      })
      await loadProfileForUser(currentUser, seq)
    },

    async saveProfile(input: ProfileUpdateInput) {
      const currentUser = state.user
      const currentProfile = state.profile
      if (!currentUser || !currentProfile) {
        return { ok: false, error: 'プロフィールを更新するにはログインが必要です。' }
      }

      const prepared = prepareProfileUpdate(currentProfile, input)
      if (!prepared.ok) {
        return prepared
      }

      const capturedSeq = requestSeq
      try {
        await gateway.updateProfile(currentUser.uid, prepared.value)
        if (requestSeq !== capturedSeq) {
          return {
            ok: false,
            error: '認証状態が切り替わったためプロフィールの更新を反映できませんでした。',
          }
        }
        updateState({
          ...state,
          profile: prepared.value.nextProfile,
          householdId: prepared.value.nextProfile.household_id,
        })
        return { ok: true, data: prepared.value.nextProfile }
      } catch (error) {
        return {
          ok: false,
          error: extractErrorMessage(error, 'プロフィールの更新に失敗しました。'),
        }
      }
    },
  }
}

export type InMemorySessionSeed = {
  readonly configured?: boolean
  readonly initialUser?: SessionUser | null
  readonly households?: readonly string[]
  readonly profiles?: Record<string, UserProfile>
  readonly googleUser?: SessionUser
}

export type InMemorySessionGateway = SessionGateway & {
  emitAuthState(user: SessionUser | null): void
  getStoredProfile(uid: string): UserProfile | null
}

export function createInMemorySessionGateway(
  seed: InMemorySessionSeed = {}
): InMemorySessionGateway {
  const configured = seed.configured ?? true
  const listeners = new Set<(user: SessionUser | null) => void>()
  const households = new Set<string>(seed.households ?? [])
  const profiles = new Map<string, UserProfile>()
  let currentUser: SessionUser | null = seed.initialUser ?? null
  let nextHouseholdSeq = 1
  let nextUserSeq = 1

  for (const [uid, profile] of Object.entries(seed.profiles ?? {})) {
    profiles.set(uid, { ...profile })
    households.add(profile.household_id)
  }

  const notify = (user: SessionUser | null) => {
    currentUser = user
    for (const listener of listeners) {
      listener(user)
    }
  }

  return {
    configured,

    emitAuthState(user: SessionUser | null) {
      notify(user)
    },

    getStoredProfile(uid: string) {
      const stored = profiles.get(uid)
      return stored ? { ...stored } : null
    },

    subscribeAuthState(listener: (user: SessionUser | null) => void) {
      listeners.add(listener)
      listener(currentUser)
      return () => {
        listeners.delete(listener)
      }
    },

    async ensureProfile(user: SessionUser) {
      const existing = profiles.get(user.uid)
      if (existing && existing.household_id) {
        return { ...existing }
      }

      const householdId = `hh-${nextHouseholdSeq++}`
      households.add(householdId)
      const created: UserProfile = {
        email: user.email ?? '',
        full_name: user.displayName?.trim().slice(0, 100) || null,
        username: null,
        website: null,
        household_id: householdId,
        primary_comparison_metric: DEFAULT_COMPARISON_METRIC,
      }
      profiles.set(user.uid, created)
      return { ...created }
    },

    async updateProfile(uid: string, validated: ValidatedProfilePatch) {
      if (validated.householdChanged && !households.has(validated.nextProfile.household_id)) {
        throw new Error('指定された招待コード（世帯ID）が見つかりません。コードを確認してください。')
      }
      profiles.set(uid, { ...validated.nextProfile })
    },

    async signInWithGoogle() {
      const user = seed.googleUser ?? {
        uid: 'google-user-1',
        email: 'google@example.com',
        displayName: 'Google User',
      }
      notify(user)
    },

    async signInWithEmail(email: string, password: string) {
      if (password.length < 6) {
        throw new Error('メールアドレスまたはパスワードが正しくありません。')
      }
      notify({
        uid: `email-user-${email}`,
        email,
        displayName: null,
      })
    },

    async signUpWithEmail(email: string, password: string) {
      if (password.length < 6) {
        throw new Error('パスワードは6文字以上で入力してください。')
      }
      notify({
        uid: `new-user-${nextUserSeq++}`,
        email,
        displayName: null,
      })
    },

    async signOut() {
      notify(null)
    },
  }
}
