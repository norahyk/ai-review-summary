'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { FolderPlus, Loader2 } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DynamicIcon } from '@/components/ui/dynamic-icon'

export default function CategorySelectionPage() {
  const { priceBook, loading } = useHouseholdData()

  const categoryGroups = useMemo(() => priceBook.listCategoryGroups(), [priceBook])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20" role="status" aria-label="読み込み中">
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="space-y-7 animate-in fade-in duration-300 pb-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">カテゴリを選択</h1>
        <p className="text-sm text-muted-foreground">
          買い時判定を行うカテゴリをタップしてください。
        </p>
      </div>

      {categoryGroups.length === 0 ? (
        <Card className="items-center px-6 py-10 text-center">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent/80 text-primary">
            <FolderPlus className="size-6 shrink-0" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              カテゴリがまだ登録されていません
            </p>
            <p className="text-sm text-muted-foreground">
              マスタデータ管理からカテゴリを登録して、買い時判定を始めましょう。
            </p>
          </div>
          <Button
            className="mt-1 font-semibold"
            render={<Link href="/master" />}
            nativeButton={false}
          >
            マスタデータ管理へ
          </Button>
        </Card>
      ) : (
        <div className="space-y-7">
          {categoryGroups.map((group) => (
            <section key={group.location} className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground">
                  {group.location}
                </h2>
                <div className="h-px flex-1 bg-border/60" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {group.categories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/items/${category.id}`}
                    className="block h-full group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <Card className="h-full min-h-[4.5rem] flex-row items-center gap-3 px-3.5 py-3 hover:border-primary/40 hover:ring-primary/40 hover:shadow-sm transition-all active:scale-[0.98] cursor-pointer">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/80 text-primary group-hover:bg-accent transition-colors">
                        <DynamicIcon
                          name={category.iconName}
                          className="size-5 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
                        <span className="font-semibold text-[13px] leading-snug text-foreground line-clamp-2">
                          {category.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums truncate">
                          {category.baseUnitLabel}
                        </span>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
