'use client'

import { useSyncExternalStore } from 'react'
import { PlusSquare, Share, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface WindowWithMSStream extends Window {
  MSStream?: unknown
}

const emptySubscribe = () => () => {}

function getIsIOSSnapshot(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as WindowWithMSStream
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !win.MSStream
}

function getIsStandaloneSnapshot(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches
}

function getServerSnapshot(): boolean {
  return false
}

export function InstallPrompt() {
  const isIOS = useSyncExternalStore(
    emptySubscribe,
    getIsIOSSnapshot,
    getServerSnapshot
  )
  const isStandalone = useSyncExternalStore(
    emptySubscribe,
    getIsStandaloneSnapshot,
    getServerSnapshot
  )

  if (isStandalone) {
    return null
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Smartphone className="size-4 text-primary" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">アプリのインストール</h3>
      </div>
      <Button type="button" className="w-full" variant="outline">
        ホーム画面に追加
      </Button>
      {isIOS && (
        <p className="rounded-xl border border-border bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
          iOS端末の場合、共有ボタン
          <Share
            className="mx-1 inline-block size-3.5 align-text-bottom text-foreground"
            aria-hidden="true"
          />
          をタップして「ホーム画面に追加」
          <PlusSquare
            className="mx-1 inline-block size-3.5 align-text-bottom text-foreground"
            aria-hidden="true"
          />
          を選択してください。
        </p>
      )}
    </div>
  )
}
