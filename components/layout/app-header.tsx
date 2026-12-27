'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ScanLine, Search, User, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { useHouseholdData } from '@/app/providers/household-data-provider'

export function AppHeader() {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const { priceBook } = useHouseholdData()

  const searchResults = useMemo(
    () => priceBook.searchBrands(searchQuery),
    [priceBook, searchQuery]
  )

  return (
    <header className="bg-background/95 backdrop-blur-md sticky top-0 z-30 border-b shadow-sm">
      <div className="px-5 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <ScanLine className="w-6 h-6 text-primary" />
          買い時チェッカー
        </h1>
        <div className="flex items-center gap-1">
          <Sheet open={isSearchOpen} onOpenChange={setIsSearchOpen}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="rounded-full">
                  <Search className="w-5 h-5" />
                </Button>
              }
            />
            <SheetContent side="bottom" className="h-[80vh] flex flex-col">
              <SheetHeader>
                <SheetTitle>カテゴリ・ブランドを検索</SheetTitle>
              </SheetHeader>
              <div className="py-4 flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    autoFocus
                    placeholder="検索..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto mt-2">
                {searchQuery.trim() ? (
                  <div className="space-y-3">
                    {searchResults.length > 0 ? (
                      searchResults.map((res) => (
                        <div key={res.brandId} className="bg-card border p-4 rounded-xl flex justify-between items-center shadow-sm">
                          <div>
                            <Badge variant="secondary" className="mb-1">{res.categoryName}</Badge>
                            <p className="font-bold">{res.formattedBrandName}</p>
                          </div>
                          <div className="text-right">
                            {res.latestUnitPrice !== null ? (
                              <>
                                <p className="font-bold text-lg text-primary">
                                  {res.latestUnitPrice}円
                                  <span className="text-xs text-muted-foreground font-normal">
                                    /{res.baseUnitLabel || '基準単位'}
                                  </span>
                                </p>
                                <p className="text-xs text-muted-foreground">{res.latestPurchaseDate}</p>
                              </>
                            ) : (
                              <p className="text-xs text-muted-foreground">履歴なし</p>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-center text-muted-foreground mt-10">見つかりませんでした</p>
                    )}
                  </div>
                ) : (
                  <div className="mt-10 text-center text-muted-foreground">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>ブランドやカテゴリで検索して<br />最新の相場を確認できます</p>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
          <Button variant="ghost" size="icon" className="rounded-full" render={<Link href="/account" />} nativeButton={false}>
            <User className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </header>
  )
}
