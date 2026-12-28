'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertCircle, ChevronRight, Database, UserCog } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PushNotificationManager } from '@/components/pwa/push-notification-manager'
import { InstallPrompt } from '@/components/pwa/install-prompt'
import { useAuth } from '@/app/providers/auth-provider'
import {
  COMPARISON_METRIC_OPTIONS,
  DEFAULT_COMPARISON_METRIC,
  isComparisonMetric,
  type ComparisonMetric,
} from '@/lib/domain'

export default function SettingsPage() {
  const { profile, saveProfile } = useAuth()
  const [metricError, setMetricError] = useState<string | null>(null)
  const currentMetric: ComparisonMetric =
    profile?.primary_comparison_metric ?? DEFAULT_COMPARISON_METRIC

  const handleMetricChange = async (value: string | null) => {
    if (!profile || !isComparisonMetric(value)) return
    if (value === profile.primary_comparison_metric) return
    setMetricError(null)
    const result = await saveProfile({ primary_comparison_metric: value })
    if (!result.ok) {
      setMetricError(result.error)
    }
  }

  return (
    <div className="space-y-6 pb-4">
      <div className="px-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">設定</h1>
      </div>

      {/* アカウント・データ管理 */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground">
          アカウント・データ管理
        </h2>
        <Card className="gap-0 py-0">
          <div className="divide-y divide-border/80">
            <Link
              href="/account"
              className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/35"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent/80 text-primary">
                  <UserCog className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    プロフィール・世帯設定
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    アカウント情報・招待コードの管理
                  </p>
                </div>
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/master"
              className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/35"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent/80 text-primary">
                  <Database className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    マスタデータ管理 (追加・編集)
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    カテゴリ・ブランド・店舗の管理
                  </p>
                </div>
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Card>
      </section>

      {/* 比較指標 */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground">
          比較指標
        </h2>
        <Card className="gap-3 p-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">メインの比較指標</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              買い時判定で大きく表示する相場を選択します
            </p>
          </div>
          <Select
            value={currentMetric}
            onValueChange={handleMetricChange}
            items={[...COMPARISON_METRIC_OPTIONS]}
          >
            <SelectTrigger className="h-10 w-full">
              <SelectValue placeholder="選択してください" />
            </SelectTrigger>
            <SelectContent>
              {COMPARISON_METRIC_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {metricError && (
            <p
              role="alert"
              className="flex items-center gap-1.5 rounded-xl border border-negative-border bg-negative-soft px-3 py-2 text-xs font-medium text-negative-foreground"
            >
              <AlertCircle className="size-3.5 shrink-0 text-negative" aria-hidden="true" />
              <span>{metricError}</span>
            </p>
          )}
        </Card>
      </section>

      {/* アプリ機能 */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground">
          アプリ機能
        </h2>
        <Card className="gap-0 py-0">
          <div className="divide-y divide-border/80">
            <div className="p-4">
              <PushNotificationManager />
            </div>
            <div className="p-4 empty:hidden">
              <InstallPrompt />
            </div>
          </div>
        </Card>
      </section>

      <p className="pt-2 text-center text-xs font-medium text-muted-foreground tabular-nums">
        買い時チェッカー v1.1.0
      </p>
    </div>
  )
}
