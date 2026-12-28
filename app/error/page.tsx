import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'

export default function ErrorPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-sm items-center gap-4 p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-negative-soft text-negative ring-1 ring-negative-border">
          <AlertCircle className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            エラーが発生しました
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            処理中に問題が発生しました。時間をおいて再度お試しください。
          </p>
        </div>
        <Link
          href="/"
          className={buttonVariants({ size: 'lg', className: 'mt-1 w-full' })}
        >
          ホームへ戻る
        </Link>
      </Card>
    </div>
  )
}
