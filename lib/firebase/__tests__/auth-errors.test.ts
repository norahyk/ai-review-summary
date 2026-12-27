import { describe, expect, it } from 'bun:test'
import { getAuthErrorMessage } from '../auth-errors'

describe('getAuthErrorMessage', () => {
  it('maps invalid credential errors to Japanese message', () => {
    expect(getAuthErrorMessage({ code: 'auth/invalid-credential' })).toBe(
      'メールアドレスまたはパスワードが正しくありません。'
    )
    expect(getAuthErrorMessage({ code: 'auth/wrong-password' })).toBe(
      'メールアドレスまたはパスワードが正しくありません。'
    )
  })

  it('maps duplicate email and weak password errors', () => {
    expect(getAuthErrorMessage({ code: 'auth/email-already-in-use' })).toBe(
      'このメールアドレスはすでに登録されています。'
    )
    expect(getAuthErrorMessage({ code: 'auth/weak-password' })).toBe(
      'パスワードは6文字以上で入力してください。'
    )
  })

  it('maps Google popup and domain errors', () => {
    expect(getAuthErrorMessage({ code: 'auth/popup-closed-by-user' })).toBe(
      'ログイン画面が閉じられました。もう一度お試しください。'
    )
    expect(getAuthErrorMessage({ code: 'auth/unauthorized-domain' })).toBe(
      'このドメインは Firebase の承認済みドメインに登録されていません。'
    )
  })

  it('returns fallback message for unknown or non-object errors', () => {
    expect(getAuthErrorMessage({ code: 'auth/something-new' })).toBe(
      '認証処理に失敗しました。もう一度お試しください。'
    )
    expect(getAuthErrorMessage(null)).toBe('認証処理に失敗しました。もう一度お試しください。')
    expect(getAuthErrorMessage('unexpected')).toBe('認証処理に失敗しました。もう一度お試しください。')
  })
})
