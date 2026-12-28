'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Bell, CheckCircle2 } from 'lucide-react'
import { subscribeUser, unsubscribeUser, sendNotification } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')

  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

const emptySubscribe = () => () => {}

function getPushSupportSnapshot(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

function getServerSnapshot(): boolean {
  return false
}

export function PushNotificationManager() {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getPushSupportSnapshot,
    getServerSnapshot
  )
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!isSupported) return
    let cancelled = false

    async function loadSubscription() {
      try {
        const registration = await navigator.serviceWorker.register(
          new URL('../../lib/service-worker.js', import.meta.url),
          { scope: '/', updateViaCache: 'none' }
        )
        const sub = await registration.pushManager.getSubscription()
        if (!cancelled) {
          setSubscription(sub)
        }
      } catch {
        // Ignore service worker registration errors in restricted environments
      }
    }

    void loadSubscription()

    return () => {
      cancelled = true
    }
  }, [isSupported])

  async function subscribeToPush() {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    if (!vapidKey) return
    const registration = await navigator.serviceWorker.ready
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    })
    setSubscription(sub)
    const serializedSub = JSON.parse(JSON.stringify(sub))
    await subscribeUser(serializedSub)
  }

  async function unsubscribeFromPush() {
    await subscription?.unsubscribe()
    setSubscription(null)
    await unsubscribeUser()
  }

  async function sendTestNotification() {
    if (subscription) {
      await sendNotification(message)
      setMessage('')
    }
  }

  if (!isSupported) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">プッシュ通知</h3>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          このブラウザはプッシュ通知に対応していません。
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Bell className="size-4 text-primary" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">プッシュ通知</h3>
      </div>

      {subscription ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 rounded-xl border border-positive-border bg-positive-soft px-3 py-2 text-xs font-medium text-positive-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-positive" aria-hidden="true" />
            <span>通知は有効です</span>
          </p>
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="テストメッセージ"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <Button type="button" onClick={sendTestNotification} variant="secondary">
              送信
            </Button>
          </div>
          <Button
            type="button"
            onClick={unsubscribeFromPush}
            variant="destructive"
            className="w-full"
          >
            通知を解除する
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            通知を受け取って、より便利に利用しましょう。
          </p>
          <Button type="button" onClick={subscribeToPush} className="w-full">
            プッシュ通知を許可する
          </Button>
        </div>
      )}
    </div>
  )
}
