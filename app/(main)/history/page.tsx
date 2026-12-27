'use client'

import { useMemo, useState } from 'react'
import { Pencil } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { EditPurchaseRecordDialog } from '@/components/history/edit-purchase-record-dialog'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function HistoryPage() {
  const { priceBook } = useHouseholdData()
  const entries = useMemo(() => priceBook.listPurchaseHistory(), [priceBook])
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-500">
      <h2 className="text-lg font-bold px-1">最近の購入履歴</h2>
      {entries.length === 0 ? (
        <p className="text-center text-muted-foreground py-10">履歴がありません。</p>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => {
            const categoryLabel = entry.categoryName ?? '不明なカテゴリ'
            const brandLabel = entry.formattedBrandName || '不明なブランド'
            const storeLabel = entry.storeName ?? '不明'

            return (
              <Card
                key={entry.id}
                className="py-0 hover:shadow-md transition-shadow"
              >
                <button
                  type="button"
                  data-record-id={entry.id}
                  onClick={() => setEditingRecordId(entry.id)}
                  aria-label={`${brandLabel}（${entry.purchaseDate}）の購入記録を編集`}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 flex-1 block">
                    <span className="flex items-center gap-2 mb-1">
                      <Badge variant="secondary" className="text-xs">
                        {categoryLabel}
                      </Badge>
                      <span className="text-xs font-medium text-muted-foreground">
                        {entry.purchaseDate}
                      </span>
                    </span>
                    <span className="block font-bold truncate">{brandLabel}</span>
                    <span className="block text-sm font-medium text-muted-foreground mt-0.5">
                      {storeLabel} • {entry.formattedQuantity}
                    </span>
                  </span>
                  <span className="flex items-center gap-2.5 shrink-0">
                    <span className="block text-right">
                      <span className="block font-bold text-xl">
                        ¥{entry.priceWithoutTax}
                      </span>
                      <Badge variant="outline" className="mt-1 font-normal">
                        単価 {entry.unitPrice}円
                      </Badge>
                    </span>
                    <Pencil
                      className="size-4 text-muted-foreground/70 shrink-0"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <EditPurchaseRecordDialog
        recordId={editingRecordId}
        onClose={() => setEditingRecordId(null)}
      />
    </div>
  )
}
