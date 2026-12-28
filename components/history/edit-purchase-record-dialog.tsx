'use client'

import { useId, useMemo, useRef, useState } from 'react'
import { AlertCircle, Loader2, Trash2 } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { formatUnitPrice, type PurchaseRecordEditDraft } from '@/lib/domain'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type EditPurchaseRecordDialogProps = {
  recordId: string | null
  onClose: () => void
}

type EditPurchaseRecordDialogBodyProps = {
  recordId: string
  isSubmitting: boolean
  setIsSubmitting: (next: boolean) => void
  onClose: () => void
}

type SubmittingAction = 'save' | 'delete' | null

const EMPTY_DRAFT: PurchaseRecordEditDraft = {
  brandId: '',
  storeId: '',
  purchaseDate: '',
  priceWithoutTax: '',
  contentAmount: '',
}

function EditPurchaseRecordDialogBody({
  recordId,
  isSubmitting,
  setIsSubmitting,
  onClose,
}: EditPurchaseRecordDialogBodyProps) {
  const { priceBook, updateRecord, deleteRecord } = useHouseholdData()
  const workspace = useMemo(
    () => priceBook.getPurchaseRecordEditWorkspace(recordId),
    [priceBook, recordId]
  )

  const [draft, setDraft] = useState<PurchaseRecordEditDraft>(
    () => workspace?.initialDraft ?? EMPTY_DRAFT
  )
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [submittingAction, setSubmittingAction] = useState<SubmittingAction>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inFlightRef = useRef(false)

  const categoryLabelId = useId()
  const brandFieldId = useId()
  const storeFieldId = useId()
  const dateFieldId = useId()
  const priceFieldId = useId()
  const amountFieldId = useId()

  const evaluation = useMemo(
    () => (workspace ? priceBook.evaluatePurchaseRecordEdit(recordId, draft) : null),
    [priceBook, workspace, recordId, draft]
  )

  const brandSelectItems = useMemo(
    () =>
      (workspace?.brands ?? []).map((brand) => ({
        value: brand.id,
        label: brand.displayName,
      })),
    [workspace]
  )

  const storeSelectItems = useMemo(
    () =>
      (workspace?.stores ?? []).map((store) => ({
        value: store.id,
        label: store.name,
      })),
    [workspace]
  )

  const handleDraftChange = (patch: Partial<PurchaseRecordEditDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
    setSubmitError(null)
  }

  const runSubmit = async (
    action: Exclude<SubmittingAction, null>,
    execute: () => Promise<{ readonly ok: true } | { readonly ok: false; readonly error: string }>
  ) => {
    if (inFlightRef.current) return

    inFlightRef.current = true
    setIsSubmitting(true)
    setSubmittingAction(action)
    setSubmitError(null)

    try {
      const result = await execute()
      if (result.ok) {
        setIsSubmitting(false)
        onClose()
        return
      }
      setSubmitError(result.error)
    } finally {
      inFlightRef.current = false
      setIsSubmitting(false)
      setSubmittingAction(null)
    }
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isConfirmingDelete || !evaluation?.canSave || !evaluation.patch) return
    const patch = evaluation.patch
    await runSubmit('save', () => updateRecord(recordId, patch))
  }

  const handleConfirmDelete = async () => {
    await runSubmit('delete', () => deleteRecord(recordId))
  }

  if (!workspace || !evaluation) {
    if (isSubmitting) {
      return (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>最新の情報を確認しています...</span>
        </div>
      )
    }

    return (
      <div className="flex flex-col gap-4">
        <div
          role="alert"
          className="rounded-xl border border-negative-border bg-negative-soft px-3.5 py-2.5 text-sm text-negative-foreground flex items-start gap-2"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {submitError ??
              '対象の購入記録が見つかりません。すでに別の端末などで削除された可能性があります。'}
          </span>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            閉じる
          </Button>
        </DialogFooter>
      </div>
    )
  }

  const isEditDisabled = isSubmitting || isConfirmingDelete || workspace.isReferenceMissing
  const unitPricePreviewText =
    evaluation.previewUnitPrice !== null && workspace.category
      ? `${formatUnitPrice(evaluation.previewUnitPrice)}円 / ${workspace.category.baseUnitLabel}`
      : '---'

  return (
    <form onSubmit={handleSave} noValidate className="flex flex-col gap-4">
      {workspace.isReferenceMissing && (
        <div
          role="status"
          className="rounded-xl border border-negative-border bg-negative-soft px-3.5 py-2.5 text-xs text-negative-foreground flex items-start gap-2"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            参照先のブランドまたはカテゴリが見つからないため単価を再計算できず、編集・保存できません。不要な場合は下の「削除」から削除してください。
          </span>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span id={categoryLabelId} className="text-sm font-medium">
            カテゴリ
          </span>
          <div
            aria-labelledby={categoryLabelId}
            data-testid="edit-record-category"
            className="rounded-lg border border-border/60 bg-muted/70 px-3 py-2 text-sm text-foreground flex items-center justify-between gap-2"
          >
            <span className="font-medium truncate">
              {workspace.category?.name ?? '不明なカテゴリ'}
            </span>
            {workspace.category && (
              <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                基準単位: {workspace.category.baseUnitLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={brandFieldId} className="text-sm font-medium">
            ブランド
          </label>
          <Select
            value={draft.brandId || null}
            onValueChange={(value) => handleDraftChange({ brandId: value ?? '' })}
            items={brandSelectItems}
            disabled={isEditDisabled || workspace.brands.length === 0}
          >
            <SelectTrigger id={brandFieldId} className="w-full">
              <SelectValue
                placeholder={
                  workspace.isReferenceMissing
                    ? '不明なブランド'
                    : 'ブランドを選択してください'
                }
              />
            </SelectTrigger>
            <SelectContent className="min-w-(--anchor-width) w-auto">
              <SelectGroup>
                {workspace.brands.map((brand) => (
                  <SelectItem key={brand.id} value={brand.id}>
                    {brand.displayName}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={storeFieldId} className="text-sm font-medium">
            店舗
          </label>
          <Select
            value={draft.storeId || null}
            onValueChange={(value) => handleDraftChange({ storeId: value ?? '' })}
            items={storeSelectItems}
            disabled={isEditDisabled || workspace.stores.length === 0}
          >
            <SelectTrigger id={storeFieldId} className="w-full">
              <SelectValue
                placeholder={
                  workspace.isStoreMissing
                    ? '登録済みの店舗を選択してください'
                    : '店舗を選択してください'
                }
              />
            </SelectTrigger>
            <SelectContent className="min-w-(--anchor-width) w-auto">
              <SelectGroup>
                {workspace.stores.map((store) => (
                  <SelectItem key={store.id} value={store.id}>
                    {store.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={dateFieldId} className="text-sm font-medium">
            購入日
          </label>
          <Input
            id={dateFieldId}
            type="date"
            value={draft.purchaseDate}
            onChange={(event) => handleDraftChange({ purchaseDate: event.target.value })}
            disabled={isEditDisabled}
            className="tabular-nums"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={priceFieldId} className="text-sm font-medium">
              税抜価格
            </label>
            <InputGroup>
              <InputGroupInput
                id={priceFieldId}
                type="number"
                step="any"
                inputMode="decimal"
                placeholder="0"
                value={draft.priceWithoutTax}
                onChange={(event) =>
                  handleDraftChange({ priceWithoutTax: event.target.value })
                }
                disabled={isEditDisabled}
                className="text-right font-medium tabular-nums"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>円</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={amountFieldId} className="text-sm font-medium">
              総内容量
            </label>
            <InputGroup>
              <InputGroupInput
                id={amountFieldId}
                type="number"
                step="any"
                inputMode="decimal"
                placeholder="0"
                value={draft.contentAmount}
                onChange={(event) =>
                  handleDraftChange({ contentAmount: event.target.value })
                }
                disabled={isEditDisabled}
                className="text-right font-medium tabular-nums"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>{workspace.category?.unitSuffix || '単位'}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-accent/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            単価プレビュー
          </span>
          <output
            htmlFor={`${priceFieldId} ${amountFieldId}`}
            data-testid="unit-price-preview"
            className="text-sm font-bold text-primary tabular-nums"
          >
            {unitPricePreviewText}
          </output>
        </div>
      </div>

      {!workspace.isReferenceMissing && evaluation.validationError && (
        <p className="text-xs font-medium text-negative-foreground">
          {evaluation.validationError}
        </p>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-negative-border bg-negative-soft px-3.5 py-2.5 text-sm text-negative-foreground flex items-start gap-2"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {isConfirmingDelete ? (
        <div className="rounded-xl border border-negative-border bg-negative-soft p-3.5 flex flex-col gap-3">
          <p className="text-sm font-medium text-negative-foreground">
            本当に削除しますか？この購入記録は一覧や相場から削除されます。
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsConfirmingDelete(false)
                setSubmitError(null)
              }}
              disabled={isSubmitting}
            >
              キャンセル
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => void handleConfirmDelete()}
              disabled={isSubmitting}
            >
              {submittingAction === 'delete' ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                  削除中...
                </>
              ) : (
                '削除確定'
              )}
            </Button>
          </div>
        </div>
      ) : (
        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setSubmitError(null)
              setIsConfirmingDelete(true)
            }}
            disabled={isSubmitting}
          >
            <Trash2 data-icon="inline-start" aria-hidden="true" />
            削除
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              キャンセル
            </Button>
            <Button
              type="submit"
              disabled={!evaluation.canSave || isSubmitting}
            >
              {submittingAction === 'save' ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                  保存中...
                </>
              ) : (
                '保存する'
              )}
            </Button>
          </div>
        </DialogFooter>
      )}
    </form>
  )
}

export function EditPurchaseRecordDialog({
  recordId,
  onClose,
}: EditPurchaseRecordDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleOpenChange = (open: boolean) => {
    if (!open && !isSubmitting) {
      onClose()
    }
  }

  return (
    <Dialog open={recordId !== null} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!isSubmitting}
        className="sm:max-w-md max-h-[90dvh] overflow-x-hidden overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>購入記録の編集</DialogTitle>
          <DialogDescription>
            内容を修正して保存するか、この購入記録を削除できます。
          </DialogDescription>
        </DialogHeader>
        {recordId !== null && (
          <EditPurchaseRecordDialogBody
            key={recordId}
            recordId={recordId}
            isSubmitting={isSubmitting}
            setIsSubmitting={setIsSubmitting}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
