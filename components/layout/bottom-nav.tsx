'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { History, ScanLine, Settings } from 'lucide-react'
import { cn } from 'cn'

const NAV_ITEMS = [
  {
    href: '/',
    label: '判定・記録',
    icon: ScanLine,
    isActive: (pathname: string) =>
      pathname === '/' || pathname.startsWith('/items/'),
  },
  {
    href: '/history',
    label: '履歴',
    icon: History,
    isActive: (pathname: string) =>
      pathname === '/history' || pathname.startsWith('/history/'),
  },
  {
    href: '/settings',
    label: '設定',
    icon: Settings,
    isActive: (pathname: string) =>
      pathname === '/settings' || pathname.startsWith('/settings/'),
  },
] as const

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/92 backdrop-blur-xl pb-safe"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-3 pt-2 pb-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex min-w-[76px] flex-col items-center justify-center gap-1 rounded-xl px-3 py-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/35',
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'group-hover:bg-muted/80'
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  'text-[11px] leading-none',
                  active ? 'font-semibold text-primary' : 'font-medium'
                )}
              >
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
