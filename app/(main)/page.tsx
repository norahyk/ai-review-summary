'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { Card } from '@/components/ui/card'
import { DynamicIcon } from '@/components/ui/dynamic-icon'

export default function CategorySelectionPage() {
  const { priceBook, loading } = useHouseholdData()

  const categoryGroups = useMemo(() => priceBook.listCategoryGroups(), [priceBook])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-10">
      <div>
        <h1 className="text-2xl font-black mb-2">カテゴリを選択</h1>
        <p className="text-muted-foreground text-sm">判定したい商品のカテゴリをタップしてください。</p>
      </div>

      <div className="space-y-8">
        {categoryGroups.map((group) => (
          <div key={group.location} className="space-y-4">
            <h2 className="text-lg font-bold border-b pb-2">{group.location}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {group.categories.map((category) => (
                <Link key={category.id} href={`/items/${category.id}`} className="block">
                  <Card className="hover:bg-muted/50 hover:border-primary/50 transition-all flex flex-col items-center justify-center p-6 h-32 text-center rounded-2xl cursor-pointer active:scale-95 duration-200">
                    <DynamicIcon name={category.iconName || 'Box'} className="w-10 h-10 mb-3 text-primary" />
                    <span className="font-bold text-sm">{category.name}</span>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
