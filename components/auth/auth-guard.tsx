'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react'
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
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-2">
          <h1 className="text-lg font-bold">Firebase が未設定です</h1>
          <p className="text-sm text-muted-foreground">
            <code>.env.local</code> に <code>NEXT_PUBLIC_FIREBASE_*</code> 環境変数を設定してください。
          </p>
        </div>
      </div>
    )
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (profileError || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-sm w-full space-y-4 text-center">
          <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
          <p className="text-sm font-medium text-foreground">
            {profileError || 'アカウントの初期化に失敗しました。'}
          </p>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={() => void retryProfile()} className="w-full">
              <RefreshCw className="w-4 h-4 mr-2" />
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
              <LogOut className="w-4 h-4 mr-2" />
              ログアウト
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
