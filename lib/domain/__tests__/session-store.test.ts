import { describe, expect, it } from 'bun:test'
import {
  createInMemorySessionGateway,
  createSessionStore,
  type SessionGateway,
  type UserProfile,
} from '../index'

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
}

describe('SessionStore lifecycle & auth actions', () => {
  it('handles unconfigured mode without subscribing or loading', async () => {
    const gateway = createInMemorySessionGateway({ configured: false })
    const store = createSessionStore(gateway)

    expect(store.getState()).toMatchObject({
      configured: false,
      loading: false,
      user: null,
      profile: null,
      householdId: null,
    })

    const stop = store.start()
    const loginRes = await store.signInWithGoogle()
    expect(loginRes.ok).toBe(false)
    stop()
  })

  it('provisions a household profile on first sign-in and clears state on sign-out', async () => {
    const gateway = createInMemorySessionGateway()
    const store = createSessionStore(gateway)
    const stop = store.start()

    expect(store.getState().loading).toBe(false)
    expect(store.getState().user).toBeNull()

    const googleRes = await store.signInWithGoogle()
    expect(googleRes).toEqual({ ok: true })
    await flushMicrotasks()

    const state = store.getState()
    expect(state.loading).toBe(false)
    expect(state.profileError).toBeNull()
    expect(state.user).toEqual({
      uid: 'google-user-1',
      email: 'google@example.com',
      displayName: 'Google User',
    })
    expect(state.profile).toMatchObject({
      email: 'google@example.com',
      full_name: 'Google User',
      primary_comparison_metric: 'LATEST',
    })
    expect(state.householdId).toBe(state.profile?.household_id ?? null)

    const signOutRes = await store.signOutUser()
    expect(signOutRes).toEqual({ ok: true })
    expect(store.getState()).toMatchObject({
      user: null,
      profile: null,
      householdId: null,
      loading: false,
      profileError: null,
    })

    stop()
  })

  it('validates empty email/password locally and surfaces gateway auth errors cleanly', async () => {
    const gateway = createInMemorySessionGateway()
    const store = createSessionStore(gateway)
    const stop = store.start()

    expect(await store.signInWithEmail('   ', 'secret123')).toEqual({
      ok: false,
      error: 'メールアドレスとパスワードを入力してください。',
    })
    expect(await store.signUpWithEmail('user@example.com', '')).toEqual({
      ok: false,
      error: 'メールアドレスとパスワードを入力してください。',
    })

    // Gateway rejects short password with translated message
    expect(await store.signUpWithEmail('user@example.com', '123')).toEqual({
      ok: false,
      error: 'パスワードは6文字以上で入力してください。',
    })

    // Valid sign-in succeeds and trims email
    expect(await store.signInWithEmail('  alice@example.com  ', 'password123')).toEqual({
      ok: true,
    })
    await flushMicrotasks()
    expect(store.getState().user?.email).toBe('alice@example.com')

    stop()
  })

  it('surfaces profile initialization errors and recovers on retryProfile', async () => {
    const base = createInMemorySessionGateway({
      initialUser: { uid: 'u-1', email: 'u1@example.com', displayName: 'U1' },
    })
    let shouldFail = true
    const gateway: SessionGateway = {
      ...base,
      async ensureProfile(user) {
        if (shouldFail) {
          throw new Error('通信エラーによりプロフィール情報の読み込みに失敗しました。')
        }
        return base.ensureProfile(user)
      },
    }

    const store = createSessionStore(gateway)
    const stop = store.start()
    await flushMicrotasks()

    expect(store.getState().loading).toBe(false)
    expect(store.getState().profile).toBeNull()
    expect(store.getState().profileError).toBe(
      '通信エラーによりプロフィール情報の読み込みに失敗しました。'
    )

    shouldFail = false
    await store.retryProfile()
    expect(store.getState().loading).toBe(false)
    expect(store.getState().profileError).toBeNull()
    expect(store.getState().profile?.email).toBe('u1@example.com')

    stop()
  })

  it('ignores stale ensureProfile responses when user signs out or switches accounts mid-flight', async () => {
    const deferredProfileA = createDeferred<UserProfile>()
    const base = createInMemorySessionGateway()
    const gateway: SessionGateway = {
      ...base,
      ensureProfile(user) {
        if (user.uid === 'u-a') {
          return deferredProfileA.promise
        }
        return base.ensureProfile(user)
      },
    }

    const store = createSessionStore(gateway)
    const stop = store.start()

    base.emitAuthState({ uid: 'u-a', email: 'a@example.com', displayName: 'A' })
    expect(store.getState().loading).toBe(true)

    // Switch to u-b before u-a resolves
    base.emitAuthState({ uid: 'u-b', email: 'b@example.com', displayName: 'B' })
    await flushMicrotasks()
    expect(store.getState().user?.uid).toBe('u-b')
    expect(store.getState().profile?.email).toBe('b@example.com')

    // Late resolution of u-a must NOT overwrite u-b
    deferredProfileA.resolve({
      email: 'a@example.com',
      full_name: 'A',
      username: null,
      website: null,
      household_id: 'hh-a',
      primary_comparison_metric: 'LATEST',
    })
    await flushMicrotasks()
    expect(store.getState().user?.uid).toBe('u-b')
    expect(store.getState().profile?.email).toBe('b@example.com')

    stop()
  })
})

describe('SessionStore.saveProfile validation & household switching', () => {
  it('validates field bounds, normalizes blanks, switches household, and rejects unknown household IDs', async () => {
    const gateway = createInMemorySessionGateway({
      initialUser: { uid: 'u-1', email: 'u1@example.com', displayName: '太郎' },
      households: ['hh-partner-123'],
    })
    const store = createSessionStore(gateway)
    const stop = store.start()
    await flushMicrotasks()

    // Field validation failures do not mutate profile
    expect(await store.saveProfile({ full_name: 'a'.repeat(101) })).toEqual({
      ok: false,
      error: 'お名前は100文字以内で入力してください。',
    })
    expect(await store.saveProfile({ username: 'u'.repeat(51) })).toEqual({
      ok: false,
      error: 'ユーザー名は50文字以内で入力してください。',
    })
    expect(await store.saveProfile({ website: 'w'.repeat(301) })).toEqual({
      ok: false,
      error: 'WebサイトURLは300文字以内で入力してください。',
    })
    expect(await store.saveProfile({ household_id: '   ' })).toEqual({
      ok: false,
      error: '招待コード（世帯ID）を入力してください。',
    })
    expect(await store.saveProfile({ household_id: 'invalid/slash' })).toEqual({
      ok: false,
      error: '招待コード（世帯ID）の形式が正しくありません。',
    })

    // Nonexistent household rejected by gateway
    expect(await store.saveProfile({ household_id: 'hh-unknown' })).toEqual({
      ok: false,
      error: '指定された招待コード（世帯ID）が見つかりません。コードを確認してください。',
    })

    // Valid update trims strings, converts whitespace-only to null, and switches household_id
    const okRes = await store.saveProfile({
      full_name: '  山田 太郎  ',
      username: '   ',
      website: ' https://example.com ',
      household_id: ' hh-partner-123 ',
      primary_comparison_metric: 'MIN1Y',
    })
    expect(okRes.ok).toBe(true)
    if (okRes.ok) {
      expect(okRes.data).toMatchObject({
        full_name: '山田 太郎',
        username: null,
        website: 'https://example.com',
        household_id: 'hh-partner-123',
        primary_comparison_metric: 'MIN1Y',
      })
    }
    expect(store.getState().householdId).toBe('hh-partner-123')
    expect(gateway.getStoredProfile('u-1')?.household_id).toBe('hh-partner-123')

    stop()
  })

  it('rejects saveProfile when unauthenticated or when signed out mid-flight', async () => {
    const deferredUpdate = createDeferred<void>()
    const base = createInMemorySessionGateway({
      initialUser: { uid: 'u-1', email: 'u1@example.com', displayName: 'U1' },
    })
    const gateway: SessionGateway = {
      ...base,
      async updateProfile() {
        await deferredUpdate.promise
      },
    }

    const store = createSessionStore(gateway)
    expect(await store.saveProfile({ full_name: 'Test' })).toEqual({
      ok: false,
      error: 'プロフィールを更新するにはログインが必要です。',
    })

    const stop = store.start()
    await flushMicrotasks()

    const savePromise = store.saveProfile({ full_name: 'Updated' })
    await store.signOutUser()
    deferredUpdate.resolve()

    const saveRes = await savePromise
    expect(saveRes.ok).toBe(false)
    expect(store.getState().profile).toBeNull()

    stop()
  })
})
