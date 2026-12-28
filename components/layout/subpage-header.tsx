import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { cn } from 'cn'

export type SubpageHeaderProps = {
  title: string
  subtitle?: string
  backHref?: string
  backLabel?: string
  rightSlot?: ReactNode
  className?: string
}

export function SubpageHeader({
  title,
  subtitle,
  backHref = '/',
  backLabel = 'ホームに戻る',
  rightSlot,
  className,
}: SubpageHeaderProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md',
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-lg items-center gap-2.5 px-4 py-3">
        <Link
          href={backHref}
          aria-label={backLabel}
          className="-ml-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </header>
  )
}
