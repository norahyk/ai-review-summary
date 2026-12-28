'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, RotateCcw, Search } from 'lucide-react'
import { cn } from 'cn'
import {
  DEFAULT_CATEGORY_ICON_LABEL,
  filterCategoryIconGroups,
  resolveCategoryIconMeta,
  type CategoryIconName,
} from '@/lib/domain'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DynamicIcon } from '@/components/ui/dynamic-icon'

export type CategoryIconPickerProps = {
  value: string | null
  onChange: (next: CategoryIconName | null) => void
  id?: string
  disabled?: boolean
  className?: string
}

export function CategoryIconPicker({
  value,
  onChange,
  id,
  disabled = false,
  className,
}: CategoryIconPickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const panelId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const resolved = useMemo(() => resolveCategoryIconMeta(value), [value])
  const filteredGroups = useMemo(
    () => filterCategoryIconGroups(searchQuery),
    [searchQuery]
  )

  const currentLabel = resolved.isFallback
    ? DEFAULT_CATEGORY_ICON_LABEL
    : resolved.preset.label

  const expanded = isOpen && !disabled

  const closePanelAndRestoreFocus = useCallback(() => {
    setSearchQuery('')
    setIsOpen(false)
    triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!expanded) return
    const container = containerRef.current
    if (!container) return

    const handleNativeKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      closePanelAndRestoreFocus()
    }

    container.addEventListener('keydown', handleNativeKeyDown)
    return () => {
      container.removeEventListener('keydown', handleNativeKeyDown)
    }
  }, [expanded, closePanelAndRestoreFocus])

  const handleToggle = () => {
    if (disabled) return
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (!nextOpen) {
      setSearchQuery('')
    }
  }

  const handleSelect = (name: CategoryIconName | null) => {
    onChange(name)
    closePanelAndRestoreFocus()
  }

  return (
    <div ref={containerRef} className={cn('space-y-2', className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={handleToggle}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1 text-sm transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50',
          expanded && 'border-ring ring-3 ring-ring/25'
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <DynamicIcon
            name={value}
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="truncate font-medium text-foreground">{currentLabel}</span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-150',
            expanded && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div
          id={panelId}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
            event.preventDefault()
            event.stopPropagation()
            event.nativeEvent.stopPropagation()
            event.nativeEvent.stopImmediatePropagation()
            closePanelAndRestoreFocus()
          }}
          className="rounded-xl border border-border bg-card p-3 shadow-[0_1px_2px_rgba(28,25,23,0.04)] space-y-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="アイコンを検索"
                placeholder="キーワードで検索（例: 洗剤、シャンプー）"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-8"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSelect(null)}
              className="shrink-0 self-end sm:self-auto"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>デフォルトに戻す</span>
            </Button>
          </div>

          <div className="max-h-60 overflow-y-auto pr-1 space-y-3">
            {filteredGroups.length === 0 ? (
              <p
                role="status"
                className="py-6 text-center text-xs text-muted-foreground"
              >
                「{searchQuery.trim()}」に一致するアイコンが見つかりません。
              </p>
            ) : (
              filteredGroups.map((group) => {
                const groupHeadingId = `${panelId}-group-${group.id}`
                return (
                  <div
                    key={group.id}
                    role="group"
                    aria-labelledby={groupHeadingId}
                    className="space-y-1.5"
                  >
                    <div
                      id={groupHeadingId}
                      className="text-[11px] font-semibold text-muted-foreground px-1"
                    >
                      {group.label}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                      {group.icons.map((preset) => {
                        const isSelected =
                          !resolved.isFallback && resolved.canonicalName === preset.name
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleSelect(preset.name)}
                            className={cn(
                              'flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-center transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
                              isSelected
                                ? 'border-primary bg-accent text-accent-foreground ring-1 ring-primary'
                                : 'border-transparent bg-muted/50 text-foreground hover:bg-muted'
                            )}
                          >
                            <DynamicIcon
                              name={preset.name}
                              className="size-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-[11px] leading-tight line-clamp-2">
                              {preset.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
