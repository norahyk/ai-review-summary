export function getFirebaseErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : ''
}

export function getAuthErrorMessage(error: unknown): string {
  const code = getFirebaseErrorCode(error)

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'メールアドレスまたはパスワードが正しくありません。'
    case 'auth/invalid-email':
      return 'メールアドレスの形式が正しくありません。'
    case 'auth/email-already-in-use':
      return 'このメールアドレスはすでに登録されています。'
    case 'auth/weak-password':
      return 'パスワードは6文字以上で入力してください。'
    case 'auth/popup-closed-by-user':
      return 'ログイン画面が閉じられました。もう一度お試しください。'
    case 'auth/popup-blocked':
      return 'ポップアップがブロックされました。ブラウザの設定を確認してください。'
    case 'auth/unauthorized-domain':
      return 'このドメインは Firebase の承認済みドメインに登録されていません。'
    case 'auth/too-many-requests':
      return '試行回数が多すぎます。しばらく時間をおいてから再試行してください。'
    case 'auth/network-request-failed':
      return 'ネットワークエラーが発生しました。接続状態を確認してください。'
    default:
      return '認証処理に失敗しました。もう一度お試しください。'
  }
}
