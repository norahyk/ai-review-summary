'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Mail,
  User,
  AtSign,
  Globe,
  Save,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react'
import type { User as FirebaseUser } from 'firebase/auth'
import { useAuth } from '@/app/providers/auth-provider'
import type { ProfileUpdateInput, UserProfile } from '@/lib/firebase/profile'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

function AccountFormFields({
  user,
  profile,
  saveProfile,
  signOutUser,
}: {
  user: FirebaseUser
  profile: UserProfile
  saveProfile: (input: ProfileUpdateInput) => Promise<UserProfile>
  signOutUser: () => Promise<void>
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
    try {
      setSaving(true)
      setNotification(null)

      const updated = await saveProfile({
        full_name: fullname || null,
        username: username || null,
        website: website || null,
        household_id: householdId,
      })

      setFullname(updated.full_name ?? '')
      setUsername(updated.username ?? '')
      setWebsite(updated.website ?? '')
      setHouseholdId(updated.household_id)

      setNotification({
        type: 'success',
        message: 'プロフィールを更新しました',
      })
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'プロフィールの更新に失敗しました'
      setNotification({
        type: 'error',
        message,
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    try {
      setSigningOut(true)
      await signOutUser()
      router.replace('/login')
    } catch {
      setNotification({
        type: 'error',
        message: 'ログアウトに失敗しました',
      })
      setSigningOut(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors py-1 px-2 -ml-2 rounded-lg hover:bg-slate-100"
        >
          <ArrowLeft className="w-4 h-4" />
          ホームに戻る
        </Link>
        <span className="text-xs text-slate-400 font-mono">
          ID: {user.uid.slice(0, 8)}...
        </span>
      </div>

      {/* 通知メッセージ */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-center gap-2.5 transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
              : 'bg-rose-50 text-rose-800 border border-rose-200/70'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* 入力フォーム */}
      <div className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            メールアドレス
          </label>
          <Input
            id="email"
            type="email"
            value={user.email ?? profile.email ?? ''}
            disabled
            className="font-mono bg-slate-50"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            メールアドレスは変更できません
          </p>
        </div>

        <div>
          <label
            htmlFor="fullName"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            <User className="w-3.5 h-3.5 text-slate-400" />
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

        <div>
          <label
            htmlFor="username"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            <AtSign className="w-3.5 h-3.5 text-slate-400" />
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

        <div>
          <label
            htmlFor="website"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-slate-400" />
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

        <div className="pt-4 border-t border-slate-100">
          <label
            htmlFor="household_id"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            <User className="w-3.5 h-3.5 text-slate-400" />
            招待コード (共有グループID)
          </label>
          <div className="flex gap-2">
            <Input
              id="household_id"
              type="text"
              maxLength={128}
              placeholder="パートナーのコードを入力して合流"
              value={householdId}
              onChange={(e) => setHouseholdId(e.target.value)}
              className="font-mono text-sm"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(householdId)
                  setNotification({ type: 'success', message: '招待コードをコピーしました' })
                } catch {
                  setNotification({ type: 'error', message: 'クリップボードへのコピーに失敗しました' })
                }
              }}
            >
              コピー
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            パートナーの招待コード（または移行済みの共有グループID）を入力して更新すると、同じデータを共有できます。
            <br />
            （自分のコードを相手に教えて入力してもらっても構いません）
          </p>
        </div>
      </div>

      {/* アクションボタン */}
      <div className="pt-2 space-y-3">
        <Button
          type="button"
          onClick={handleUpdateProfile}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>更新中...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>プロフィールを更新</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={signingOut}
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
        >
          {signingOut ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogOut className="w-4 h-4" />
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
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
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
