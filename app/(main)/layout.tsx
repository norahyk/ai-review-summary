import { ReactNode } from 'react'
import { AuthGuard } from '@/components/auth/auth-guard'
import { AppHeader } from '@/components/layout/app-header'
import { BottomNav } from '@/components/layout/bottom-nav'
import { HouseholdDataGate } from '@/components/layout/household-data-gate'

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <div className="min-h-[100dvh] bg-background flex flex-col font-sans pb-20 relative">
        <AppHeader />
        <main className="flex-1 p-5 max-w-lg mx-auto w-full">
          <HouseholdDataGate>{children}</HouseholdDataGate>
        </main>
        <BottomNav />
        <style dangerouslySetInnerHTML={{__html: `
          .pb-safe {
            padding-bottom: env(safe-area-inset-bottom, 1rem);
          }
        `}} />
      </div>
    </AuthGuard>
  )
}
