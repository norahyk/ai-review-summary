'use client'

import { useMemo } from 'react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function HistoryPage() {
  const { priceBook } = useHouseholdData()
  const entries = useMemo(() => priceBook.listPurchaseHistory(), [priceBook])

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <h2 className="text-lg font-bold px-1">最近の購入履歴</h2>
      {entries.length === 0 ? (
        <p className="text-center text-muted-foreground py-10">履歴がありません。</p>
      ) : (
        entries.map((entry) => (
          <Card key={entry.id} className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4 flex justify-between items-center">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="secondary" className="text-xs">{entry.categoryName}</Badge>
                  <span className="text-xs font-medium text-muted-foreground">{entry.purchaseDate}</span>
                </div>
                <p className="font-bold">{entry.formattedBrandName}</p>
                <p className="text-sm font-medium text-muted-foreground mt-0.5">
                  {entry.storeName ?? '不明'} • {entry.contentAmount}{entry.unitSuffix}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-xl">¥{entry.priceWithoutTax}</p>
                <Badge variant="outline" className="mt-1 font-normal">単価 {entry.unitPrice}円</Badge>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
