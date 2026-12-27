import { describe, expect, it } from 'bun:test'
import {
  translateAuthError,
  translateFirestoreError,
  translateProfileUpdateError,
} from '../firebase-errors'

describe('firebase error translation', () => {
  it('translates Firebase Auth errors to Japanese messages', () => {
    expect(translateAuthError({ code: 'auth/invalid-credential' }).message).toBe(
      'メールアドレスまたはパスワードが正しくありません。'
    )
    expect(translateAuthError({ code: 'auth/wrong-password' }).message).toBe(
      'メールアドレスまたはパスワードが正しくありません。'
    )
    expect(translateAuthError({ code: 'auth/email-already-in-use' }).message).toBe(
      'このメールアドレスはすでに登録されています。'
    )
    expect(translateAuthError({ code: 'auth/weak-password' }).message).toBe(
      'パスワードは6文字以上で入力してください。'
    )
    expect(translateAuthError({ code: 'auth/popup-closed-by-user' }).message).toBe(
      'ログイン画面が閉じられました。もう一度お試しください。'
    )
    expect(translateAuthError({ code: 'auth/unauthorized-domain' }).message).toBe(
      'このドメインは Firebase の承認済みドメインに登録されていません。'
    )
    expect(translateAuthError(null).message).toBe(
      '認証処理に失敗しました。もう一度お試しください。'
    )
  })

  it('translates Firestore and profile-update errors with 世帯 terminology', () => {
    expect(translateFirestoreError({ code: 'permission-denied' }, 'カテゴリの追加').message).toBe(
      'カテゴリの追加に失敗しました。アクセス権限がないか、入力内容が制限を超えています。'
    )
    expect(translateFirestoreError({ code: 'unavailable' }, '世帯データの読み込み').message).toBe(
      '通信エラーにより世帯データの読み込みに失敗しました。接続状態を確認して再試行してください。'
    )
    expect(translateFirestoreError({ code: 'not-found' }, '購入記録の更新').message).toBe(
      '対象のデータが見つからないため購入記録の更新に失敗しました。最新の情報に更新してください。'
    )
    expect(translateProfileUpdateError({ code: 'permission-denied' }, true).message).toBe(
      '指定された招待コード（世帯ID）が見つかりません。コードを確認してください。'
    )
    expect(translateProfileUpdateError({ code: 'permission-denied' }, false).message).toBe(
      'プロフィールの更新権限がないか、入力内容が制限を超えています。'
    )
  })
})
