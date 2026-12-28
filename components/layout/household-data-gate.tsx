'use client'

import React from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { Button } from '@/components/ui/button'

export function HouseholdDataGate({ children }: { children: React.ReactNode }) {
  const { error, loading, refetch } = useHouseholdData()

  if (!loading && error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-2">
        <div className="w-full max-w-sm rounded-2xl bg-card p-6 text-center ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)] space-y-4">
          <span className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-negative-soft text-negative">
            <AlertCircle className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium leading-relaxed text-foreground">
            {error}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            className="w-full"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            再試行する
          </Button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
