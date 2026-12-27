export function getFirebaseErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : ''
}

export function translateAuthError(error: unknown): Error {
  const code = getFirebaseErrorCode(error)

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('メールアドレスまたはパスワードが正しくありません。')
    case 'auth/invalid-email':
      return new Error('メールアドレスの形式が正しくありません。')
    case 'auth/email-already-in-use':
      return new Error('このメールアドレスはすでに登録されています。')
    case 'auth/weak-password':
      return new Error('パスワードは6文字以上で入力してください。')
    case 'auth/popup-closed-by-user':
      return new Error('ログイン画面が閉じられました。もう一度お試しください。')
    case 'auth/popup-blocked':
      return new Error('ポップアップがブロックされました。ブラウザの設定を確認してください。')
    case 'auth/unauthorized-domain':
      return new Error('このドメインは Firebase の承認済みドメインに登録されていません。')
    case 'auth/too-many-requests':
      return new Error('試行回数が多すぎます。しばらく時間をおいてから再試行してください。')
    case 'auth/network-request-failed':
      return new Error('ネットワークエラーが発生しました。接続状態を確認してください。')
    default:
      return new Error('認証処理に失敗しました。もう一度お試しください。')
  }
}

export function translateFirestoreError(error: unknown, actionLabel: string): Error {
  const code = getFirebaseErrorCode(error)
  switch (code) {
    case 'permission-denied':
      return new Error(`${actionLabel}に失敗しました。アクセス権限がないか、入力内容が制限を超えています。`)
    case 'unauthenticated':
      return new Error('ログイン状態が確認できません。再ログインしてお試しください。')
    case 'unavailable':
    case 'deadline-exceeded':
      return new Error(`通信エラーにより${actionLabel}に失敗しました。接続状態を確認して再試行してください。`)
    case 'not-found':
      return new Error(`対象のデータが見つからないため${actionLabel}に失敗しました。最新の情報に更新してください。`)
    default:
      return new Error(`${actionLabel}に失敗しました。通信状況を確認して再度お試しください。`)
  }
}

export function translateProfileUpdateError(error: unknown, householdChanged: boolean): Error {
  const code = getFirebaseErrorCode(error)
  if (code === 'permission-denied') {
    if (householdChanged) {
      return new Error('指定された招待コード（世帯ID）が見つかりません。コードを確認してください。')
    }
    return new Error('プロフィールの更新権限がないか、入力内容が制限を超えています。')
  }
  return translateFirestoreError(error, 'プロフィールの更新')
}
