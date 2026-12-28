import AccountForm from './account-form'
import { AuthGuard } from '@/components/auth/auth-guard'
import { SubpageHeader } from '@/components/layout/subpage-header'
import { Card } from '@/components/ui/card'

export default function Account() {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-background pb-16">
        <SubpageHeader
          title="アカウント設定"
          subtitle="プロフィール・世帯（招待コード）の管理"
          backHref="/"
        />
        <main className="mx-auto w-full max-w-lg px-4 py-6">
          <Card className="p-5 sm:p-6">
            <AccountForm />
          </Card>
        </main>
      </div>
    </AuthGuard>
  )
}
