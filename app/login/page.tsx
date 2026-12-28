'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Lock, LogIn, Mail, ScanLine, UserPlus } from 'lucide-react'
import { useAuth } from '@/app/providers/auth-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function LoginPage() {
  const router = useRouter()
  const {
    user,
    profile,
    loading,
    configured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState<'google' | 'login' | 'signup' | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && user && profile) {
      router.replace('/')
    }
  }, [loading, user, profile, router])

  const handleGoogleSignIn = async () => {
    setErrorMessage(null)
    setSubmitting('google')
    const result = await signInWithGoogle()
    setSubmitting(null)
    if (!result.ok) {
      setErrorMessage(result.error)
    }
  }

  const handleEmailAuth = async (mode: 'login' | 'signup') => {
    setErrorMessage(null)
    setSubmitting(mode)
    const result =
      mode === 'login'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password)
    setSubmitting(null)
    if (!result.ok) {
      setErrorMessage(result.error)
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-background"
      >
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">読み込み中</span>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_2px_6px_rgba(28,25,23,0.12)]">
          <ScanLine className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          買い時チェッカー
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          日用品の買い時を相場から判断
        </p>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-base font-semibold text-foreground">ログイン</CardTitle>
          <CardDescription className="text-xs">
            Google アカウントまたはメールアドレスでログインしてください
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!configured && (
            <div
              role="status"
              className="rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-warning-foreground"
            >
              Firebase の環境変数（<code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code>）が未設定です。
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-negative-border bg-negative-soft px-3.5 py-2.5 text-sm text-negative-foreground"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-negative" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="button"
            variant="default"
            size="lg"
            className="w-full font-semibold"
            disabled={!configured || submitting !== null}
            onClick={handleGoogleSignIn}
          >
            {submitting === 'google' ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.5-1.76 4.4-5.27 4.4-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.2 14.69 3.3 12.17 3.3 7.1 3.3 3 7.42 3 12.57s4.1 9.27 9.17 9.27c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.06-.14-1.79z"
                />
              </svg>
            )}
            Google でログイン
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border/80" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card px-2.5 text-muted-foreground">またはメールでログイン</span>
            </div>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void handleEmailAuth('login')
            }}
          >
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                メールアドレス
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <Lock className="size-3.5" aria-hidden="true" />
                パスワード
              </label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="6文字以上"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                disabled={!configured || submitting !== null}
              >
                {submitting === 'login' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="size-4" aria-hidden="true" />
                )}
                ログイン
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!configured || submitting !== null}
                onClick={() => void handleEmailAuth('signup')}
              >
                {submitting === 'signup' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <UserPlus className="size-4" aria-hidden="true" />
                )}
                新規登録
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
