'use client'

import { useMemo, useState } from 'react'
import { Pencil, ReceiptText } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { EditPurchaseRecordDialog } from '@/components/history/edit-purchase-record-dialog'
import { Card } from '@/components/ui/card'
import { formatUnitPrice, formatYen, groupPurchaseHistoryByMonth } from '@/lib/domain'

export default function HistoryPage() {
  const { priceBook } = useHouseholdData()
  const entries = useMemo(() => priceBook.listPurchaseHistory(), [priceBook])
  const monthGroups = useMemo(
    () => groupPurchaseHistoryByMonth(entries),
    [entries]
  )
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-500">
      <h2 className="text-xl font-bold tracking-tight text-foreground px-1">
        最近の購入履歴
      </h2>
      {entries.length === 0 ? (
        <Card className="px-6 py-12 items-center text-center gap-3">
          <div className="size-12 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center">
            <ReceiptText className="size-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <p className="text-sm font-semibold text-foreground">
              まだ購入記録がありません
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              カテゴリから買い時判定や購入記録を登録すると、月ごとの購入履歴がここに表示されます。
            </p>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {monthGroups.map((group) => (
            <section key={group.key} className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-muted-foreground px-1 tabular-nums">
                {group.label}
              </h3>
              <Card className="py-0 gap-0 overflow-hidden">
                <div className="divide-y divide-border/70">
                  {group.entries.map((entry) => {
                    const categoryLabel = entry.categoryName ?? '不明なカテゴリ'
                    const brandLabel = entry.formattedBrandName || '不明なブランド'
                    const storeLabel = entry.storeName ?? '不明'

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        data-record-id={entry.id}
                        onClick={() => setEditingRecordId(entry.id)}
                        aria-label={`${brandLabel}（${entry.purchaseDate}）の購入記録を編集`}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-muted/40 active:bg-muted/70 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/40"
                      >
                        <span className="min-w-0 flex-1 block">
                          <span className="flex items-center gap-2">
                            <span className="inline-block text-[11px] font-medium text-primary/90 bg-accent/70 px-2 py-0.5 rounded-md truncate max-w-44">
                              {categoryLabel}
                            </span>
                            <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                              {entry.purchaseDate}
                            </span>
                          </span>
                          <span className="block font-semibold text-sm text-foreground truncate mt-1">
                            {brandLabel}
                          </span>
                          <span className="block text-xs text-muted-foreground mt-0.5 truncate">
                            {storeLabel} • {entry.formattedQuantity}
                          </span>
                        </span>
                        <span className="flex items-center gap-2.5 shrink-0">
                          <span className="block text-right tabular-nums">
                            <span className="block font-bold text-base text-foreground">
                              {formatYen(entry.priceWithoutTax)}
                            </span>
                            <span className="block text-xs text-muted-foreground mt-0.5">
                              単価 {formatUnitPrice(entry.unitPrice)}円
                            </span>
                          </span>
                          <Pencil
                            className="size-3.5 text-muted-foreground/50 shrink-0"
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </Card>
            </section>
          ))}
        </div>
      )}

      <EditPurchaseRecordDialog
        recordId={editingRecordId}
        onClose={() => setEditingRecordId(null)}
      />
    </div>
  )
}
