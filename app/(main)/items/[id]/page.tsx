'use client'

import { Suspense, useId, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  Scale,
  Store,
  Tag,
  TrendingDown,
} from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { useAuth } from '@/app/providers/auth-provider'
import {
  DEFAULT_COMPARISON_METRIC,
  formatQuantityDisplay,
  formatUnitPrice,
  formatYen,
  MAX_PACK_COUNT,
  type PackageTypeValue,
  type PurchaseVerdict,
} from '@/lib/domain'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/ui/combobox'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function getComparisonLabels(
  verdict: Extract<PurchaseVerdict, { status: 'cheaper' | 'same' | 'more_expensive' }>
) {
  switch (verdict.metric) {
    case 'LATEST':
      return {
        subject: '前回より',
        sameHeadline: '前回と同じ価格水準です',
        referencePriceLabel: '前回の単価',
        referenceStoreLabel: '前回の店舗',
      }
    case 'AVG3':
      return {
        subject: `直近${verdict.sampleCount}件平均より`,
        sameHeadline: `直近${verdict.sampleCount}件平均と同じ価格水準です`,
        referencePriceLabel: `直近${verdict.sampleCount}件の平均単価`,
        referenceStoreLabel: '',
      }
    case 'MIN1Y':
      return {
        subject: verdict.usedAllTimeFallback ? '全期間最安より' : '過去1年最安より',
        sameHeadline: verdict.usedAllTimeFallback
          ? '全期間最安と同じ価格水準です'
          : '過去1年最安と同じ価格水準です',
        referencePriceLabel: verdict.usedAllTimeFallback ? '全期間最安の単価' : '過去1年最安の単価',
        referenceStoreLabel: '最安時の店舗',
      }
  }
}

function parsePackCountInput(
  raw: string,
  isPackMode: boolean
): { ok: true; value: number } | { ok: false; error: string } {
  if (!isPackMode) {
    return { ok: true, value: 1 }
  }
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: true, value: 1 }
  }
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > MAX_PACK_COUNT) {
    return { ok: false, error: `入数は1〜${MAX_PACK_COUNT}の整数で入力してください。` }
  }
  return { ok: true, value: parsed }
}

function ItemCompareLoading() {
  return (
    <div className="flex items-center justify-center py-20" role="status" aria-label="読み込み中">
      <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
    </div>
  )
}

function ItemCompareContent() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedItem = params?.id
  const brandParam = searchParams.get('brand') ?? ''
  const brandSelectionKey = `${selectedItem ?? ''}::${brandParam}`

  const brandInputId = useId()
  const priceInputId = useId()
  const amountInputId = useId()
  const recordStoreId = useId()
  const recordDateId = useId()
  const newBrandNameId = useId()
  const newBrandPackageId = useId()

  const { priceBook, stores, loading, addRecord, addBrand } = useHouseholdData()
  const { profile } = useAuth()
  const primaryMetric = profile?.primary_comparison_metric ?? DEFAULT_COMPARISON_METRIC

  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false)
  const [isAddBrandModalOpen, setIsAddBrandModalOpen] = useState(false)
  const [newBrandName, setNewBrandName] = useState('')
  const [newBrandPackageType, setNewBrandPackageType] = useState<'none' | PackageTypeValue>('none')
  const [isAddingBrand, setIsAddingBrand] = useState(false)
  const [brandAddError, setBrandAddError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const [brandOverride, setBrandOverride] = useState<{
    key: string
    brandId: string
  } | null>(null)
  const [brandSearch, setBrandSearch] = useState<string>('')
  const [price, setPrice] = useState<string>('')
  const [amount, setAmount] = useState<string>('')
  const [packCountInput, setPackCountInput] = useState<string>('')
  const [packModeOverride, setPackModeOverride] = useState<{
    itemId: string
    enabled: boolean
  } | null>(null)
  const [calcError, setCalcError] = useState<string | null>(null)

  const [recordStore, setRecordStore] = useState<string>('')
  const [recordDate, setRecordDate] = useState<string>('')

  const [verdictState, setVerdictState] = useState<{
    key: string
    verdict: PurchaseVerdict
  } | null>(null)

  const requestedBrandId =
    brandOverride !== null && brandOverride.key === brandSelectionKey
      ? brandOverride.brandId
      : brandParam

  const workspace = selectedItem
    ? priceBook.getCategoryWorkspace(selectedItem, {
        brandId: requestedBrandId || undefined,
        brandQuery: brandSearch,
      })
    : null

  const selectedBrand = workspace?.selectedBrand?.id ?? ''
  const verdict = verdictState?.key === brandSelectionKey ? verdictState.verdict : null

  const setSelectedBrand = (brandId: string) => {
    setBrandOverride({ key: brandSelectionKey, brandId })
  }

  const clearVerdict = () => {
    setVerdictState(null)
  }

  const isPackMode = workspace
    ? packModeOverride?.itemId === workspace.category.id
      ? packModeOverride.enabled
      : workspace.category.packInputEnabled
    : false

  const parsedPackCount = parsePackCountInput(packCountInput, isPackMode)
  const packCountError = isPackMode && !parsedPackCount.ok ? parsedPackCount.error : null

  const parsedUnitAmount = amount.trim() !== '' ? parseFloat(amount) : NaN
  const hasValidPreviewQuantity =
    isPackMode &&
    Number.isFinite(parsedUnitAmount) &&
    parsedUnitAmount > 0 &&
    parsedPackCount.ok

  const liveQuantityPreview =
    workspace && hasValidPreviewQuantity && parsedPackCount.ok
      ? formatQuantityDisplay({
          unitAmount: parsedUnitAmount,
          packCount: parsedPackCount.value,
          contentAmount: parsedUnitAmount * parsedPackCount.value,
          unitSuffix: workspace.category.unitSuffix,
          packUnitLabel: workspace.category.packUnitLabel,
        })
      : null

  const handleCalculate = () => {
    if (!workspace || !selectedBrand || !price || !amount) return

    if (!parsedPackCount.ok) {
      setCalcError(parsedPackCount.error)
      clearVerdict()
      return
    }

    const evaluated = priceBook.evaluatePurchase({
      itemId: workspace.category.id,
      brandId: selectedBrand,
      priceWithoutTax: parseFloat(price),
      unitAmount: parseFloat(amount),
      packCount: parsedPackCount.value,
      metric: primaryMetric,
      now: new Date(),
    })

    if (!evaluated.ok) {
      if (evaluated.reason === 'invalid_pack_count') {
        setCalcError(`入数は1〜${MAX_PACK_COUNT}の整数で入力してください。`)
      } else {
        setCalcError(
          isPackMode
            ? '価格と1単位内容量は正しい数値で入力してください。'
            : '価格と総内容量は正しい数値で入力してください。'
        )
      }
      clearVerdict()
      return
    }

    setCalcError(null)
    setVerdictState({ key: brandSelectionKey, verdict: evaluated.verdict })
  }

  const handleOpenRecordModal = () => {
    if (!selectedItem) return
    const freshWorkspace = priceBook.getCategoryWorkspace(selectedItem, {
      brandId: selectedBrand || undefined,
      now: new Date(),
    })
    if (freshWorkspace) {
      setRecordDate(freshWorkspace.recordDefaults.purchaseDate)
      setRecordStore(freshWorkspace.recordDefaults.storeId)
    }
    setSaveError(null)
    setIsRecordModalOpen(true)
  }

  const handleSaveRecord = async () => {
    if (!workspace || !verdict || !selectedBrand) return

    if (!parsedPackCount.ok) {
      setSaveError(parsedPackCount.error)
      return
    }

    const built = priceBook.buildPurchaseRecord({
      itemId: workspace.category.id,
      brandId: selectedBrand,
      storeId: recordStore,
      priceWithoutTax: parseFloat(price),
      unitAmount: parseFloat(amount),
      packCount: parsedPackCount.value,
      purchaseDate: recordDate,
    })

    if (!built.ok) {
      if (built.reason === 'store_not_found') {
        setSaveError('店舗を選択してください。')
      } else if (built.reason === 'invalid_purchase_date') {
        setSaveError('購入日は正しい日付で入力してください。')
      } else if (built.reason === 'invalid_pack_count') {
        setSaveError(`入数は1〜${MAX_PACK_COUNT}の整数で入力してください。`)
      } else {
        setSaveError('価格と総内容量は正しい数値で入力してください。')
      }
      return
    }

    setSaveError(null)
    const saved = await addRecord(built.record)

    if (!saved.ok) {
      setSaveError(saved.error)
      return
    }

    setIsRecordModalOpen(false)
    clearVerdict()
    setCalcError(null)
    setPrice('')
    setAmount('')
    setPackCountInput('')
    router.push('/history')
  }

  const handleAddBrand = async () => {
    if (!workspace || !newBrandName.trim()) return
    setIsAddingBrand(true)
    setBrandAddError(null)
    const result = await addBrand({
      item_id: workspace.category.id,
      name: newBrandName.trim(),
      package_type: newBrandPackageType === 'none' ? null : newBrandPackageType,
    })
    setIsAddingBrand(false)
    if (!result.ok) {
      setBrandAddError(result.error)
      return
    }
    setIsAddBrandModalOpen(false)
    setSelectedBrand(result.data.id)
    setNewBrandName('')
    setNewBrandPackageType('none')
    clearVerdict()
  }

  if (loading) {
    return <ItemCompareLoading />
  }

  if (!workspace) {
    return (
      <Card className="items-center px-6 py-12 text-center">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <AlertCircle className="size-6 shrink-0" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-muted-foreground">カテゴリが見つかりません</p>
        <Button variant="outline" onClick={() => router.push('/')}>
          <ChevronLeft className="size-4" data-icon="inline-start" aria-hidden="true" />
          トップへ戻る
        </Button>
      </Card>
    )
  }

  const {
    category,
    brands: categoryBrands,
    filteredBrands,
    selectedBrand: activeBrand,
    benchmarks,
    suggestedPacks,
  } = workspace
  const latestRecord = benchmarks.latest
  const lowestRecord = benchmarks.lowest

  const applyPackValues = (unitAmount: number, packCount: number) => {
    setAmount(unitAmount.toString())
    if (packCount >= 2) {
      setPackCountInput(packCount.toString())
      setPackModeOverride({ itemId: category.id, enabled: true })
    } else {
      setPackCountInput('')
      if (!category.packInputEnabled) {
        setPackModeOverride({ itemId: category.id, enabled: false })
      }
    }
    setCalcError(null)
    clearVerdict()
  }

  const applyBenchmark = (record: NonNullable<typeof latestRecord>) => {
    setPrice(record.priceWithoutTax.toString())
    applyPackValues(record.unitAmount, record.packCount)
    if (!activeBrand) setSelectedBrand(record.brandId)
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-6">
      {/* 1. Page Header Row */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push('/')}
          aria-label="カテゴリ一覧へ戻る"
          className="size-9 shrink-0 rounded-full"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-foreground truncate">
            {category.name}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            基準単位: {category.baseUnitLabel}
          </p>
        </div>
      </div>

      {/* 2. Brand & 相場 Summary Card */}
      <Card>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor={brandInputId} className="text-sm font-medium text-foreground">
              ブランド
            </label>
            <Combobox
              value={activeBrand?.displayName ?? ''}
              onValueChange={(val: string | null) => {
                const matched = categoryBrands.find((b) => b.displayName === val)
                setSelectedBrand(matched ? matched.id : '')
                clearVerdict()
              }}
              onInputValueChange={setBrandSearch}
            >
              <ComboboxInput
                id={brandInputId}
                placeholder="検索または新規登録..."
                showClear={true}
                className="h-10 w-full"
              />
              <ComboboxContent className="min-w-(--anchor-width) w-auto">
                <ComboboxList>
                  {filteredBrands.map((b) => (
                    <ComboboxItem key={b.id} value={b.displayName}>
                      {b.displayName}
                    </ComboboxItem>
                  ))}
                </ComboboxList>
                <ComboboxEmpty>
                  <div className="p-3 text-center space-y-2">
                    <p className="text-sm text-muted-foreground">
                      「{brandSearch}」は見つかりません
                    </p>
                    <Button
                      size="sm"
                      className="w-full font-semibold"
                      onPointerDown={(e) => {
                        e.preventDefault()
                        setNewBrandName(brandSearch)
                        setIsAddBrandModalOpen(true)
                      }}
                    >
                      新規登録する
                    </Button>
                  </div>
                </ComboboxEmpty>
              </ComboboxContent>
            </Combobox>
          </div>

          <div className="space-y-3 border-t border-border/70 pt-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <TrendingDown className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {activeBrand ? 'このブランドの相場' : 'カテゴリ全体の相場'}
              </h2>
              {benchmarks.recordCount > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {benchmarks.recordCount}件の記録
                </span>
              )}
            </div>

            {benchmarks.recordCount > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {latestRecord && (
                  <div className="rounded-xl border border-border bg-muted/50 p-3.5 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 tabular-nums">
                        <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">直近 ({latestRecord.purchaseDate})</span>
                      </p>
                      {!activeBrand && (
                        <p
                          className="text-xs font-medium text-muted-foreground line-clamp-2"
                          title={latestRecord.formattedBrandName}
                        >
                          {latestRecord.formattedBrandName}
                        </p>
                      )}
                      <p className="text-sm font-semibold text-foreground tabular-nums leading-snug">
                        {formatYen(latestRecord.priceWithoutTax)} / {latestRecord.formattedQuantity}
                      </p>
                      <p className="text-xs font-medium text-muted-foreground tabular-nums">
                        単価: {formatUnitPrice(latestRecord.unitPrice, 1)}円
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 min-w-0">
                        <Store className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{latestRecord.storeName ?? '不明'}</span>
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full h-8 text-xs font-medium"
                      onClick={() => applyBenchmark(latestRecord)}
                    >
                      反映
                    </Button>
                  </div>
                )}

                {lowestRecord && (
                  <div className="rounded-xl border border-positive-border bg-positive-soft p-3.5 text-positive-foreground flex flex-col justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-medium text-positive-foreground flex items-center gap-1 tabular-nums">
                        <TrendingDown className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">最安 ({lowestRecord.purchaseDate})</span>
                      </p>
                      {!activeBrand && (
                        <p
                          className="text-xs font-medium text-positive-foreground/80 line-clamp-2"
                          title={lowestRecord.formattedBrandName}
                        >
                          {lowestRecord.formattedBrandName}
                        </p>
                      )}
                      <p className="text-sm font-semibold text-positive-foreground tabular-nums leading-snug">
                        {formatYen(lowestRecord.priceWithoutTax)} / {lowestRecord.formattedQuantity}
                      </p>
                      <p className="text-xs font-semibold text-positive-foreground tabular-nums">
                        単価: {formatUnitPrice(lowestRecord.unitPrice, 1)}円
                      </p>
                      <p className="text-xs text-positive-foreground/80 flex items-center gap-1 min-w-0">
                        <Store className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{lowestRecord.storeName ?? '不明'}</span>
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full h-8 text-xs font-medium border-positive-border bg-card text-positive-foreground hover:bg-accent"
                      onClick={() => applyBenchmark(lowestRecord)}
                    >
                      反映
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4 text-center text-xs text-muted-foreground">
                過去の購入記録がありません
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Input Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            {isPackMode ? '価格・1単位内容量と入数を入力' : '価格・総内容量を入力'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={priceInputId} className="text-sm font-medium text-foreground">
              税抜価格
            </label>
            <InputGroup className="h-11">
              <InputGroupInput
                id={priceInputId}
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value)
                  setCalcError(null)
                  clearVerdict()
                }}
                className="text-base font-semibold tabular-nums text-right"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText className="text-sm font-medium">円</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={amountInputId} className="text-sm font-medium text-foreground">
                {isPackMode ? '1単位内容量 × 入数' : '総内容量'}
              </label>
              {!category.packInputEnabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs font-medium text-primary"
                  onClick={() => {
                    const nextEnabled = !isPackMode
                    setPackModeOverride({ itemId: category.id, enabled: nextEnabled })
                    if (!nextEnabled) {
                      setPackCountInput('')
                    }
                    setCalcError(null)
                    clearVerdict()
                  }}
                >
                  {isPackMode ? '単品入力に戻す' : 'まとめ買い（×入数）'}
                </Button>
              )}
            </div>

            {isPackMode ? (
              <div className="flex items-center gap-2">
                <InputGroup className="h-11 flex-1 min-w-0">
                  <InputGroupInput
                    id={amountInputId}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="1単位内容量"
                    aria-label="1単位内容量"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value)
                      setCalcError(null)
                      clearVerdict()
                    }}
                    className="text-base font-semibold tabular-nums text-right"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText className="text-xs font-medium">
                      {category.unitSuffix || '単位'}
                    </InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
                <span className="text-muted-foreground font-semibold shrink-0" aria-hidden="true">
                  ×
                </span>
                <InputGroup className="h-11 w-28 sm:w-32 shrink-0">
                  <InputGroupInput
                    type="number"
                    step="1"
                    min="1"
                    inputMode="numeric"
                    placeholder="1"
                    aria-label="入数"
                    value={packCountInput}
                    onChange={(e) => {
                      setPackCountInput(e.target.value)
                      setCalcError(null)
                      clearVerdict()
                    }}
                    className="text-base font-semibold tabular-nums text-right"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText className="text-xs font-medium max-w-[3.2rem] truncate">
                      {category.packUnitLabel || '個'}
                    </InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            ) : (
              <InputGroup className="h-11">
                <InputGroupInput
                  id={amountInputId}
                  type="number"
                  step="any"
                  inputMode="decimal"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value)
                    setCalcError(null)
                    clearVerdict()
                  }}
                  className="text-base font-semibold tabular-nums text-right"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText className="text-sm font-medium">
                    {category.unitSuffix || '単位'}
                  </InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            )}

            {packCountError && (
              <p className="text-xs text-negative-foreground font-medium">{packCountError}</p>
            )}

            {liveQuantityPreview && (
              <p className="text-xs text-muted-foreground font-medium tabular-nums">
                合計: <span className="font-semibold text-foreground">{liveQuantityPreview}</span>
              </p>
            )}

            {suggestedPacks.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestedPacks.map((suggestion) => (
                  <Button
                    key={suggestion.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs font-medium tabular-nums bg-secondary/60 hover:bg-accent hover:border-primary/30 hover:text-accent-foreground"
                    onClick={() => applyPackValues(suggestion.unitAmount, suggestion.packCount)}
                  >
                    {suggestion.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {calcError && !packCountError && (
            <p className="text-sm text-negative-foreground font-medium">{calcError}</p>
          )}

          <Button
            onClick={handleCalculate}
            disabled={!selectedBrand || !price || !amount || Boolean(packCountError)}
            className="w-full h-11 font-semibold"
            size="lg"
          >
            計算して比較
          </Button>
        </CardContent>
      </Card>

      {/* 4. Verdict Card */}
      {verdict && (
        <Card
          className={
            verdict.status === 'cheaper'
              ? 'bg-positive-soft border border-positive-border ring-0'
              : verdict.status === 'more_expensive'
                ? 'bg-negative-soft border border-negative-border ring-0'
                : verdict.status === 'first_record'
                  ? 'bg-card border border-primary/20 ring-0'
                  : 'bg-card border border-border ring-0'
          }
        >
          <CardContent className="py-2 text-center space-y-4">
            {verdict.status === 'first_record' ? (
              <>
                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary">
                    <Tag className="size-6 shrink-0" aria-hidden="true" />
                  </div>
                  <span className="inline-flex items-center rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-foreground">
                    初回登録
                  </span>
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    相場の基準として記録しましょう
                  </h2>
                </div>
                <div className="rounded-xl bg-card border border-border/80 px-4 py-4">
                  <p className="text-xs text-muted-foreground mb-1">
                    今回の単価 ({verdict.baseUnitLabel}あたり)
                  </p>
                  <p className="text-2xl font-bold text-foreground tabular-nums">
                    {formatUnitPrice(verdict.currentUnitPrice, 1)}
                    <span className="ml-0.5 text-sm font-medium text-muted-foreground">円</span>
                  </p>
                </div>
              </>
            ) : (
              (() => {
                const labels = getComparisonLabels(verdict)
                const roundedTotalDiff = Math.round(Math.abs(verdict.totalDiff)).toLocaleString(
                  'ja-JP'
                )

                return (
                  <>
                    <div className="flex flex-col items-center gap-2.5">
                      {verdict.status === 'cheaper' ? (
                        <>
                          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-positive/12 text-positive">
                            <CheckCircle2 className="size-6 shrink-0" aria-hidden="true" />
                          </div>
                          <span className="inline-flex items-center rounded-full bg-positive/12 px-3 py-0.5 text-xs font-semibold text-positive-foreground">
                            買い時です
                          </span>
                        </>
                      ) : verdict.status === 'same' ? (
                        <>
                          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                            <Scale className="size-6 shrink-0" aria-hidden="true" />
                          </div>
                          <span className="inline-flex items-center rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-muted-foreground">
                            相場と同等
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-negative/12 text-negative">
                            <AlertCircle className="size-6 shrink-0" aria-hidden="true" />
                          </div>
                          <span className="inline-flex items-center rounded-full bg-negative/12 px-3 py-0.5 text-xs font-semibold text-negative-foreground">
                            やや割高です
                          </span>
                        </>
                      )}
                    </div>

                    <div className="space-y-1">
                      {verdict.status === 'same' && (
                        <p className="text-xs font-medium text-muted-foreground">
                          {labels.sameHeadline}
                        </p>
                      )}
                      <h2
                        className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums ${
                          verdict.status === 'cheaper'
                            ? 'text-positive-foreground'
                            : verdict.status === 'more_expensive'
                              ? 'text-negative-foreground'
                              : 'text-foreground'
                        }`}
                      >
                        {verdict.status === 'cheaper'
                          ? `${labels.subject}実質 ${roundedTotalDiff}円 お得`
                          : verdict.status === 'same'
                            ? '差額なし'
                            : `${labels.subject}実質 ${roundedTotalDiff}円 割高`}
                      </h2>
                      {verdict.usedAllTimeFallback && (
                        <p className="text-xs text-muted-foreground">
                          ※ 過去1年内に記録がないため全期間最安と比較しています
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-card border border-border/80 px-4 py-4 space-y-3">
                      <div className="grid grid-cols-2 gap-4 divide-x divide-border/80">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">今回の単価</p>
                          <p className="text-lg font-bold text-foreground tabular-nums">
                            {formatUnitPrice(verdict.currentUnitPrice, 1)}
                            <span className="ml-0.5 text-xs font-medium text-muted-foreground">
                              円
                            </span>
                          </p>
                          {Math.abs(verdict.unitDiff) >= 0.05 && (
                            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                              ({verdict.baseUnitLabel}あたり{' '}
                              {formatUnitPrice(Math.abs(verdict.unitDiff), 1)}円{' '}
                              {verdict.unitDiff > 0 ? '安い' : '高い'})
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">
                            {labels.referencePriceLabel}
                          </p>
                          <p className="text-lg font-bold text-foreground tabular-nums">
                            {formatUnitPrice(verdict.referenceUnitPrice, 1)}
                            <span className="ml-0.5 text-xs font-medium text-muted-foreground">
                              円
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border/70 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        {verdict.subMetrics.latest && (
                          <span>
                            直近: {formatUnitPrice(verdict.subMetrics.latest.unitPrice, 1)}円
                          </span>
                        )}
                        {verdict.subMetrics.avg3 && (
                          <span>
                            直近{verdict.subMetrics.avg3.sampleCount}件平均:{' '}
                            {formatUnitPrice(verdict.subMetrics.avg3.unitPrice, 1)}円
                          </span>
                        )}
                        {verdict.subMetrics.min1y && (
                          <span>
                            {verdict.subMetrics.min1y.usedAllTimeFallback
                              ? '全期間最安'
                              : '過去1年最安'}
                            : {formatUnitPrice(verdict.subMetrics.min1y.unitPrice, 1)}円
                          </span>
                        )}
                      </div>

                      {verdict.status === 'more_expensive' && verdict.referenceStore && (
                        <div className="pt-3 border-t border-negative-border">
                          <p className="text-sm text-negative-foreground font-semibold flex items-center justify-center gap-1.5">
                            <Store className="size-4 shrink-0" aria-hidden="true" />
                            <span>
                              {labels.referenceStoreLabel}: {verdict.referenceStore.name ?? '不明'}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )
              })()
            )}

            <Dialog
              open={isRecordModalOpen}
              onOpenChange={(open) => {
                if (open) handleOpenRecordModal()
                else setIsRecordModalOpen(false)
              }}
            >
              <DialogTrigger
                render={
                  <Button
                    className="w-full h-11 font-semibold"
                    size="lg"
                    variant={
                      verdict.status === 'cheaper' || verdict.status === 'first_record'
                        ? 'default'
                        : 'outline'
                    }
                  >
                    この価格で記録する
                    <ArrowRight className="size-4" data-icon="inline-end" aria-hidden="true" />
                  </Button>
                }
              />
              <DialogContent className="sm:max-w-md rounded-2xl">
                <DialogHeader>
                  <DialogTitle className="font-semibold">購入記録の保存</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-2">
                  <div className="rounded-xl border border-positive-border/70 bg-accent/60 p-4 flex justify-between items-center gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {activeBrand?.displayName ?? ''}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatQuantityDisplay({
                          unitAmount: verdict.unitAmount,
                          packCount: verdict.packCount,
                          contentAmount: verdict.totalContentAmount,
                          unitSuffix: category.unitSuffix,
                          packUnitLabel: category.packUnitLabel,
                        })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xl font-bold text-primary tabular-nums">
                        {formatYen(parseFloat(price))}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={recordStoreId}
                      className="text-sm font-medium text-foreground flex items-center gap-1.5"
                    >
                      <Store className="size-4 text-muted-foreground" aria-hidden="true" />
                      店舗
                    </label>
                    <Select
                      value={recordStore}
                      onValueChange={(val) => setRecordStore(val as string)}
                      items={stores.map((s) => ({ value: s.id, label: s.name }))}
                    >
                      <SelectTrigger id={recordStoreId} className="w-full h-10">
                        <SelectValue placeholder="選択してください" />
                      </SelectTrigger>
                      <SelectContent className="min-w-(--anchor-width) w-auto">
                        {stores.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={recordDateId}
                      className="text-sm font-medium text-foreground flex items-center gap-1.5"
                    >
                      <Calendar className="size-4 text-muted-foreground" aria-hidden="true" />
                      購入日
                    </label>
                    <Input
                      id={recordDateId}
                      type="date"
                      value={recordDate}
                      onChange={(e) => setRecordDate(e.target.value)}
                      className="h-10 tabular-nums"
                    />
                  </div>

                  {saveError && (
                    <p className="text-sm text-negative-foreground font-medium">{saveError}</p>
                  )}

                  <Button onClick={handleSaveRecord} className="w-full h-10 font-semibold" size="lg">
                    保存する
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      )}

      {/* 5. Add Brand Dialog */}
      <Dialog
        open={isAddBrandModalOpen}
        onOpenChange={(open) => {
          setIsAddBrandModalOpen(open)
          if (!open) {
            setNewBrandName('')
            setNewBrandPackageType('none')
            setBrandAddError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-semibold">ブランドの新規登録</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">カテゴリ</span>
              <div className="rounded-lg border border-border/60 bg-muted/60 px-3 py-2 text-sm font-medium text-foreground">
                {category.name}
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor={newBrandNameId} className="text-sm font-medium text-foreground">
                ブランド名
              </label>
              <Input
                id={newBrandNameId}
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                placeholder="例: セブンプレミアム"
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={newBrandPackageId} className="text-sm font-medium text-foreground">
                パッケージタイプ（任意）
              </label>
              <Select
                value={newBrandPackageType}
                onValueChange={(val) =>
                  setNewBrandPackageType((val ?? 'none') as 'none' | PackageTypeValue)
                }
              >
                <SelectTrigger id={newBrandPackageId} className="w-full h-10">
                  <SelectValue placeholder="選択してください" />
                </SelectTrigger>
                <SelectContent className="min-w-(--anchor-width) w-auto">
                  <SelectItem value="none">指定なし（電池やラップなど）</SelectItem>
                  <SelectItem value="bottle">本体・ボトル</SelectItem>
                  <SelectItem value="refill">詰替用</SelectItem>
                  <SelectItem value="box">箱・ケース</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {brandAddError && (
              <p className="text-sm text-negative-foreground font-medium">{brandAddError}</p>
            )}
            <Button
              onClick={handleAddBrand}
              className="w-full h-10 font-semibold"
              size="lg"
              disabled={!newBrandName.trim() || isAddingBrand}
            >
              {isAddingBrand ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                '登録する'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function ItemComparePage() {
  return (
    <Suspense fallback={<ItemCompareLoading />}>
      <ItemCompareContent />
    </Suspense>
  )
}
