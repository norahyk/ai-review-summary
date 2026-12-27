'use client'

import React from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { Button } from '@/components/ui/button'

export function HouseholdDataGate({ children }: { children: React.ReactNode }) {
  const { error, loading, refetch } = useHouseholdData()

  if (!loading && error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-destructive" />
        <p className="text-sm font-medium text-foreground max-w-sm">{error}</p>
        <Button type="button" variant="outline" onClick={() => void refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          再試行する
        </Button>
      </div>
    )
  }

  return <>{children}</>
}
