'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, AlertTriangle, Loader2, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '@/app/providers/auth-provider'
import { Button } from '@/components/ui/button'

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
      <div className="min-h-screen flex items-center justify-center bg-background p-6 text-center">
        <div className="w-full max-w-md rounded-2xl bg-card p-6 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)] space-y-3">
          <span className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-warning-soft text-warning-foreground ring-1 ring-warning-border">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <h1 className="text-base font-semibold tracking-tight text-foreground">
            Firebase が未設定です
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              .env.local
            </code>{' '}
            に{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              NEXT_PUBLIC_FIREBASE_*
            </code>{' '}
            環境変数を設定してください。
          </p>
        </div>
      </div>
    )
  }

  if (loading || !user) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center bg-background"
      >
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">読み込み中</span>
      </div>
    )
  }

  if (profileError || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm rounded-2xl bg-card p-6 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)] space-y-4 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-negative-soft text-negative">
            <AlertCircle className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium leading-relaxed text-foreground">
            {profileError || 'アカウントの初期化に失敗しました。'}
          </p>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={() => void retryProfile()} className="w-full">
              <RefreshCw className="size-4" aria-hidden="true" />
              再試行する
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                const res = await signOutUser()
                if (res.ok) {
                  router.replace('/login')
                }
              }}
              className="w-full"
            >
              <LogOut className="size-4" aria-hidden="true" />
              ログアウト
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
