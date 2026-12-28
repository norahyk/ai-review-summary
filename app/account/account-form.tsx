'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  LogOut,
  Mail,
  Save,
  User,
  Users,
} from 'lucide-react'
import { useAuth } from '@/app/providers/auth-provider'
import type {
  ProfileUpdateInput,
  SaveProfileResult,
  SessionActionResult,
  SessionUser,
  UserProfile,
} from '@/lib/domain'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

function AccountFormFields({
  user,
  profile,
  saveProfile,
  signOutUser,
}: {
  user: SessionUser
  profile: UserProfile
  saveProfile: (input: ProfileUpdateInput) => Promise<SaveProfileResult>
  signOutUser: () => Promise<SessionActionResult>
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [fullname, setFullname] = useState(profile.full_name ?? '')
  const [username, setUsername] = useState(profile.username ?? '')
  const [website, setWebsite] = useState(profile.website ?? '')
  const [householdId, setHouseholdId] = useState(profile.household_id ?? '')
  const [notification, setNotification] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  async function handleUpdateProfile() {
    setSaving(true)
    setNotification(null)

    const result = await saveProfile({
      full_name: fullname || null,
      username: username || null,
      website: website || null,
      household_id: householdId,
    })

    setSaving(false)

    if (!result.ok) {
      setNotification({
        type: 'error',
        message: result.error,
      })
      return
    }

    setFullname(result.data.full_name ?? '')
    setUsername(result.data.username ?? '')
    setWebsite(result.data.website ?? '')
    setHouseholdId(result.data.household_id)

    setNotification({
      type: 'success',
      message: 'プロフィールを更新しました',
    })
  }

  async function handleSignOut() {
    setSigningOut(true)
    const result = await signOutUser()
    if (!result.ok) {
      setNotification({
        type: 'error',
        message: result.error,
      })
      setSigningOut(false)
      return
    }
    router.replace('/login')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border/70 pb-3.5">
        <span className="text-xs font-medium text-muted-foreground">ユーザーID</span>
        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
          ID: {user.uid.slice(0, 8)}...
        </span>
      </div>

      {/* 通知メッセージ */}
      {notification && (
        <div
          role={notification.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm transition-colors ${
            notification.type === 'success'
              ? 'border-positive-border bg-positive-soft text-positive-foreground'
              : 'border-negative-border bg-negative-soft text-negative-foreground'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="size-4 shrink-0 text-positive" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-4 shrink-0 text-negative" aria-hidden="true" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* 入力フォーム */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Mail className="size-3.5 text-muted-foreground" aria-hidden="true" />
            メールアドレス
          </label>
          <Input
            id="email"
            type="email"
            value={user.email ?? profile.email ?? ''}
            disabled
            className="bg-muted/60 font-mono text-muted-foreground"
          />
          <p className="text-[11px] text-muted-foreground">
            メールアドレスは変更できません
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="fullName"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <User className="size-3.5 text-muted-foreground" aria-hidden="true" />
            お名前（フルネーム）
          </label>
          <Input
            id="fullName"
            type="text"
            maxLength={100}
            placeholder="山田 太郎"
            value={fullname}
            onChange={(e) => setFullname(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="username"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <AtSign className="size-3.5 text-muted-foreground" aria-hidden="true" />
            ユーザー名
          </label>
          <Input
            id="username"
            type="text"
            maxLength={50}
            placeholder="yamada_taro"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="website"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Globe className="size-3.5 text-muted-foreground" aria-hidden="true" />
            Webサイト
          </label>
          <Input
            id="website"
            type="url"
            maxLength={300}
            placeholder="https://example.com"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 border-t border-border/70 pt-4">
          <label
            htmlFor="household_id"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
            招待コード（世帯ID）
          </label>
          <div className="flex gap-2">
            <Input
              id="household_id"
              type="text"
              maxLength={128}
              placeholder="パートナーの世帯IDを入力して合流"
              value={householdId}
              onChange={(e) => setHouseholdId(e.target.value)}
              className="font-mono text-sm tabular-nums"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(householdId)
                  setNotification({ type: 'success', message: '招待コードをコピーしました' })
                } catch {
                  setNotification({
                    type: 'error',
                    message: 'クリップボードへのコピーに失敗しました',
                  })
                }
              }}
            >
              <Copy className="size-3.5" aria-hidden="true" />
              コピー
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            パートナーの招待コード（世帯ID）を入力して更新すると、同じ世帯のデータを共有できます。
            <br />
            （自分のコードを相手に教えて入力してもらっても構いません）
          </p>
        </div>
      </div>

      {/* アクションボタン */}
      <div className="space-y-2.5 pt-2">
        <Button
          type="button"
          size="lg"
          onClick={handleUpdateProfile}
          disabled={saving}
          className="w-full"
        >
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>更新中...</span>
            </>
          ) : (
            <>
              <Save className="size-4" aria-hidden="true" />
              <span>プロフィールを更新</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={signingOut}
          onClick={handleSignOut}
          className="w-full border-negative-border text-negative-foreground hover:bg-negative-soft hover:text-negative-foreground"
        >
          {signingOut ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          <span>ログアウト</span>
        </Button>
      </div>
    </div>
  )
}

export default function AccountForm() {
  const { user, profile, loading, saveProfile, signOutUser } = useAuth()

  if (loading || !user || !profile) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 py-14 text-muted-foreground"
      >
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="text-sm font-medium">プロフィールを読み込み中...</p>
      </div>
    )
  }

  return (
    <AccountFormFields
      key={user.uid}
      user={user}
      profile={profile}
      saveProfile={saveProfile}
      signOutUser={signOutUser}
    />
  )
}
