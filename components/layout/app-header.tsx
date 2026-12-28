'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Package, ScanLine, Search, SearchX, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { formatUnitPrice } from '@/lib/domain'

export function AppHeader() {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const { priceBook } = useHouseholdData()

  const searchResults = useMemo(
    () => priceBook.searchBrands(searchQuery),
    [priceBook, searchQuery]
  )

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between px-4 py-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(28,25,23,0.12)]">
            <ScanLine className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground">
            買い時チェッカー
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <Sheet open={isSearchOpen} onOpenChange={setIsSearchOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="カテゴリ・ブランドを検索"
                  className="size-9 rounded-full text-foreground/80 hover:text-foreground"
                >
                  <Search className="size-5" aria-hidden="true" />
                </Button>
              }
            />
            <SheetContent
              side="bottom"
              className="flex h-[82dvh] flex-col gap-0 rounded-t-2xl bg-background p-0"
            >
              <SheetHeader className="border-b border-border/80 bg-card px-5 pt-5 pb-3.5 rounded-t-2xl">
                <SheetTitle className="text-base font-semibold tracking-tight">
                  カテゴリ・ブランドを検索
                </SheetTitle>
              </SheetHeader>

              <div className="border-b border-border/60 bg-card/80 px-5 py-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    autoFocus
                    aria-label="カテゴリ・ブランドを検索"
                    placeholder="カテゴリ・ブランド名で検索..."
                    className="h-10 pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                {searchQuery.trim() ? (
                  <div className="space-y-2.5">
                    {searchResults.length > 0 ? (
                      searchResults.map((res) => {
                        const content = (
                          <>
                            <div className="min-w-0 space-y-1">
                              {res.categoryName && (
                                <Badge variant="secondary" className="font-medium">
                                  {res.categoryName}
                                </Badge>
                              )}
                              <p className="truncate text-sm font-semibold text-foreground">
                                {res.formattedBrandName}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <div className="text-right">
                                {res.latestUnitPrice !== null ? (
                                  <>
                                    <p className="text-base font-semibold text-primary tabular-nums">
                                      {formatUnitPrice(res.latestUnitPrice)}円
                                      <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                                        /{res.baseUnitLabel || '基準単位'}
                                      </span>
                                    </p>
                                    {res.latestPurchaseDate && (
                                      <p className="text-xs text-muted-foreground tabular-nums">
                                        {res.latestPurchaseDate}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-xs text-muted-foreground">購入記録なし</p>
                                )}
                              </div>
                              {res.categoryId && (
                                <ChevronRight
                                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </>
                        )

                        const cardClassName =
                          'group flex items-center justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors'

                        if (res.categoryId) {
                          return (
                            <Link
                              key={res.brandId}
                              href={`/items/${res.categoryId}?brand=${encodeURIComponent(res.brandId)}`}
                              onClick={() => setIsSearchOpen(false)}
                              className={`${cardClassName} hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`}
                            >
                              {content}
                            </Link>
                          )
                        }

                        return (
                          <div key={res.brandId} className={cardClassName}>
                            {content}
                          </div>
                        )
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                        <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                          <SearchX className="size-5" aria-hidden="true" />
                        </span>
                        <p className="text-sm font-medium text-foreground">
                          見つかりませんでした
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          別のキーワードでお試しください
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-14 text-center text-muted-foreground">
                    <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                      <Package className="size-6" aria-hidden="true" />
                    </span>
                    <p className="text-sm leading-relaxed">
                      ブランドやカテゴリで検索して
                      <br />
                      最新の相場を確認できます
                    </p>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>

          <Button
            variant="ghost"
            size="icon"
            aria-label="アカウント設定"
            className="size-9 rounded-full text-foreground/80 hover:text-foreground"
            render={<Link href="/account" />}
            nativeButton={false}
          >
            <User className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </header>
  )
}
