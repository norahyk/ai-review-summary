'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, LogIn, Mail, Lock, UserPlus } from 'lucide-react'
import { useAuth } from '@/app/providers/auth-provider'
import { getAuthErrorMessage } from '@/lib/firebase/auth-errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function LoginPage() {
  const router = useRouter()
  const { user, loading, configured, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState<'google' | 'login' | 'signup' | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && user) {
      router.replace('/')
    }
  }, [loading, user, router])

  const handleGoogleSignIn = async () => {
    setErrorMessage(null)
    setSubmitting('google')
    try {
      await signInWithGoogle()
      router.replace('/')
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setSubmitting(null)
    }
  }

  const handleEmailAuth = async (mode: 'login' | 'signup') => {
    if (!email.trim() || !password) {
      setErrorMessage('メールアドレスとパスワードを入力してください。')
      return
    }
    setErrorMessage(null)
    setSubmitting(mode)
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password)
      } else {
        await signUpWithEmail(email.trim(), password)
      }
      router.replace('/')
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setSubmitting(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50/70 p-4">
      <Card className="w-full max-w-sm shadow-sm">
        <CardHeader className="text-center space-y-1">
          <CardTitle className="text-xl font-bold">ログイン</CardTitle>
          <CardDescription>
            Google アカウントまたはメールアドレスでログインしてください
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!configured && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              Firebase の環境変数（<code>NEXT_PUBLIC_FIREBASE_*</code>）が未設定です。
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="button"
            variant="default"
            size="lg"
            className="w-full font-bold"
            disabled={!configured || submitting !== null}
            onClick={handleGoogleSignIn}
          >
            {submitting === 'google' ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" aria-hidden="true">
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
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">またはメールでログイン</span>
            </div>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              handleEmailAuth('login')
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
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
              <label htmlFor="password" className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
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
                disabled={!configured || submitting !== null}
              >
                {submitting === 'login' ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4 mr-1.5" />
                )}
                ログイン
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!configured || submitting !== null}
                onClick={() => handleEmailAuth('signup')}
              >
                {submitting === 'signup' ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4 mr-1.5" />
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
