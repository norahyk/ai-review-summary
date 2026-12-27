'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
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
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-lg font-bold px-1">設定</h2>

      <Card>
        <div className="divide-y">
          <div className="p-5">
            <h3 className="font-medium mb-3">アカウント・データ管理</h3>
            <div className="space-y-2">
              <Button variant="outline" className="w-full justify-start" render={<Link href="/account" />} nativeButton={false}>
                プロフィール・世帯設定
              </Button>
              <Button variant="outline" className="w-full justify-start" render={<Link href="/master" />} nativeButton={false}>
                マスタデータ管理 (追加・編集)
              </Button>
            </div>
          </div>

          <div className="p-5">
            <p className="font-medium">比較指標</p>
            <p className="text-sm text-muted-foreground mt-1 mb-3">買い時判定で大きく表示される比較基準</p>
            <Select
              value={currentMetric}
              onValueChange={handleMetricChange}
              items={[...COMPARISON_METRIC_OPTIONS]}
            >
              <SelectTrigger>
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
              <p className="text-xs text-destructive mt-2">{metricError}</p>
            )}
          </div>

          <div className="p-5">
            <PushNotificationManager />
          </div>

          <div className="p-5">
            <InstallPrompt />
          </div>
        </div>
      </Card>

      <div className="text-center text-xs font-medium text-muted-foreground mt-8">
        v1.1.0 (shadcn/ui)
      </div>
    </div>
  )
}
