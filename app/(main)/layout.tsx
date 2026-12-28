import { ReactNode } from 'react'
import { AuthGuard } from '@/components/auth/auth-guard'
import { AppHeader } from '@/components/layout/app-header'
import { BottomNav } from '@/components/layout/bottom-nav'
import { HouseholdDataGate } from '@/components/layout/household-data-gate'

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <div className="relative flex min-h-[100dvh] flex-col bg-background font-sans pb-24">
        <AppHeader />
        <main className="mx-auto w-full max-w-lg flex-1 px-4 py-5">
          <HouseholdDataGate>{children}</HouseholdDataGate>
        </main>
        <BottomNav />
      </div>
    </AuthGuard>
  )
}
