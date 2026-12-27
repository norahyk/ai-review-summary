'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { CheckCircle2, AlertCircle, Store, Calendar, TrendingDown, ArrowRight, Loader2, ChevronLeft } from 'lucide-react'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { useAuth } from '@/app/providers/auth-provider'
import {
  DEFAULT_COMPARISON_METRIC,
  formatQuantityDisplay,
  MAX_PACK_COUNT,
  type PackageTypeValue,
  type PurchaseVerdict,
} from '@/lib/domain'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, ComboboxEmpty } from '@/components/ui/combobox'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function getComparisonLabels(verdict: Extract<PurchaseVerdict, { status: 'cheaper' | 'same' | 'more_expensive' }>) {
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

function parsePackCountInput(raw: string, isPackMode: boolean): { ok: true; value: number } | { ok: false; error: string } {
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

export default function ItemComparePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const selectedItem = params?.id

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

  const [selectedBrand, setSelectedBrand] = useState<string>('')
  const [brandSearch, setBrandSearch] = useState<string>('')
  const [price, setPrice] = useState<string>('')
  const [amount, setAmount] = useState<string>('')
  const [packCountInput, setPackCountInput] = useState<string>('')
  const [packModeOverride, setPackModeOverride] = useState<{ itemId: string; enabled: boolean } | null>(null)
  const [calcError, setCalcError] = useState<string | null>(null)

  const [recordStore, setRecordStore] = useState<string>('')
  const [recordDate, setRecordDate] = useState<string>('')

  const [verdict, setVerdict] = useState<PurchaseVerdict | null>(null)

  const workspace = selectedItem
    ? priceBook.getCategoryWorkspace(selectedItem, {
        brandId: selectedBrand || undefined,
        brandQuery: brandSearch,
      })
    : null

  const isPackMode = workspace
    ? (packModeOverride?.itemId === workspace.category.id
        ? packModeOverride.enabled
        : workspace.category.packInputEnabled)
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
      setVerdict(null)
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
      setVerdict(null)
      return
    }

    setCalcError(null)
    setVerdict(evaluated.verdict)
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
    setVerdict(null)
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
    setVerdict(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!workspace) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <AlertCircle className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground font-medium">カテゴリが見つかりません</p>
        <Button variant="outline" onClick={() => router.push('/')}>
          <ChevronLeft className="w-4 h-4 mr-2" /> トップへ戻る
        </Button>
      </div>
    )
  }

  const { category, brands: categoryBrands, filteredBrands, selectedBrand: activeBrand, benchmarks, suggestedPacks } = workspace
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
    setVerdict(null)
  }

  const applyBenchmark = (record: NonNullable<typeof latestRecord>) => {
    setPrice(record.priceWithoutTax.toString())
    applyPackValues(record.unitAmount, record.packCount)
    if (!activeBrand) setSelectedBrand(record.brandId)
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 mb-2">
        <Button variant="ghost" size="icon" onClick={() => router.push('/')} className="rounded-full">
          <ChevronLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-black">{category.name}</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>買い時判定</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">ブランド</label>
            <Combobox
              value={activeBrand?.displayName ?? ''}
              onValueChange={(val: string | null) => {
                const matched = categoryBrands.find((b) => b.displayName === val)
                setSelectedBrand(matched ? matched.id : '')
                setVerdict(null)
              }}
              onInputValueChange={setBrandSearch}
            >
              <ComboboxInput placeholder="検索または新規登録..." showClear={true} />
              <ComboboxContent className="min-w-(--anchor-width) w-auto">
                <ComboboxList>
                  {filteredBrands.map((b) => (
                    <ComboboxItem key={b.id} value={b.displayName}>{b.displayName}</ComboboxItem>
                  ))}
                </ComboboxList>
                <ComboboxEmpty>
                  <div className="p-3 text-center space-y-2">
                    <p className="text-sm text-muted-foreground">「{brandSearch}」は見つかりません</p>
                    <Button
                      size="sm"
                      className="w-full"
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

          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-primary" />
              {activeBrand ? 'このブランドの相場' : 'カテゴリ全体の相場'}
            </h3>
            {benchmarks.recordCount > 0 ? (
              <div className="grid grid-cols-2 gap-3 animate-in fade-in zoom-in-95">
                {latestRecord && (
                  <div className="bg-primary/5 rounded-lg p-3 border border-primary/20 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> 直近 ({latestRecord.purchaseDate})
                      </p>
                      {!activeBrand && (
                        <p className="text-[10px] font-medium mb-0.5 line-clamp-2 opacity-80" title={latestRecord.formattedBrandName}>
                          {latestRecord.formattedBrandName}
                        </p>
                      )}
                      <p className="text-sm font-bold">
                        ¥{latestRecord.priceWithoutTax} / {latestRecord.formattedQuantity}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        単価: {latestRecord.unitPrice.toFixed(1)}円
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1 line-clamp-1">
                        <Store className="w-3 h-3 shrink-0" />
                        {latestRecord.storeName ?? '不明'}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full mt-2 h-7 text-xs"
                      onClick={() => applyBenchmark(latestRecord)}
                    >
                      反映
                    </Button>
                  </div>
                )}
                {lowestRecord && (
                  <div className="bg-emerald-500/5 rounded-lg p-3 border border-emerald-500/20 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 mb-1 flex items-center gap-1">
                        <TrendingDown className="w-3 h-3" /> 最安 ({lowestRecord.purchaseDate})
                      </p>
                      {!activeBrand && (
                        <p className="text-[10px] font-medium mb-0.5 line-clamp-2 text-emerald-700/80 dark:text-emerald-400/80" title={lowestRecord.formattedBrandName}>
                          {lowestRecord.formattedBrandName}
                        </p>
                      )}
                      <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        ¥{lowestRecord.priceWithoutTax} / {lowestRecord.formattedQuantity}
                      </p>
                      <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 font-bold">
                        単価: {lowestRecord.unitPrice.toFixed(1)}円
                      </p>
                      <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5 flex items-center gap-1 line-clamp-1">
                        <Store className="w-3 h-3 shrink-0" />
                        {lowestRecord.storeName ?? '不明'}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full mt-2 h-7 text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                      onClick={() => applyBenchmark(lowestRecord)}
                    >
                      反映
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-muted/50 rounded-lg p-4 text-center text-sm text-muted-foreground border">
                過去の購入記録がありません
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">税抜価格</label>
              <div className="relative">
                <Input
                  type="number"
                  inputMode="numeric"
                  placeholder="0"
                  value={price}
                  onChange={(e) => { setPrice(e.target.value); setCalcError(null); setVerdict(null) }}
                  className="pr-8 text-right font-medium"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">円</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium">
                  {isPackMode ? '1単位内容量 × 入数' : '総内容量'}
                </label>
                {!category.packInputEnabled && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-primary"
                    onClick={() => {
                      const nextEnabled = !isPackMode
                      setPackModeOverride({ itemId: category.id, enabled: nextEnabled })
                      if (!nextEnabled) {
                        setPackCountInput('')
                      }
                      setCalcError(null)
                      setVerdict(null)
                    }}
                  >
                    {isPackMode ? '単品入力に戻す' : 'まとめ買い（×入数）'}
                  </Button>
                )}
              </div>

              {isPackMode ? (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Input
                      type="number"
                      step="any"
                      inputMode="decimal"
                      placeholder="1単位内容量"
                      aria-label="1単位内容量"
                      value={amount}
                      onChange={(e) => { setAmount(e.target.value); setCalcError(null); setVerdict(null) }}
                      className="pr-14 text-right font-medium"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none">
                      {category.unitSuffix || '単位'}
                    </span>
                  </div>
                  <span className="text-muted-foreground font-bold shrink-0">×</span>
                  <div className="relative w-28 sm:w-32 shrink-0">
                    <Input
                      type="number"
                      step="1"
                      min="1"
                      inputMode="numeric"
                      placeholder="1"
                      aria-label="入数"
                      value={packCountInput}
                      onChange={(e) => { setPackCountInput(e.target.value); setCalcError(null); setVerdict(null) }}
                      className="pr-12 text-right font-medium"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none truncate max-w-[3.2rem]">
                      {category.packUnitLabel || '個'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <Input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="0"
                    value={amount}
                    onChange={(e) => { setAmount(e.target.value); setCalcError(null); setVerdict(null) }}
                    className="pr-14 text-right font-medium"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">
                    {category.unitSuffix || '単位'}
                  </span>
                </div>
              )}

              {packCountError && (
                <p className="text-xs text-destructive font-medium">{packCountError}</p>
              )}

              {liveQuantityPreview && (
                <p className="text-xs text-muted-foreground font-medium">
                  合計: <span className="text-foreground">{liveQuantityPreview}</span>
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
                      className="h-7 text-xs px-2.5"
                      onClick={() => applyPackValues(suggestion.unitAmount, suggestion.packCount)}
                    >
                      {suggestion.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {calcError && !packCountError && (
            <p className="text-sm text-destructive font-medium">{calcError}</p>
          )}

          <Button
            onClick={handleCalculate}
            disabled={!selectedBrand || !price || !amount || Boolean(packCountError)}
            className="w-full mt-2 font-bold"
            size="lg"
          >
            計算して比較
          </Button>
        </CardContent>
      </Card>

      {verdict && (
        <Card className={verdict.status === 'cheaper' ? 'bg-emerald-500/10 border-emerald-500/20' : (verdict.status === 'first_record' || verdict.status === 'same') ? '' : 'bg-destructive/5 border-destructive/20'}>
          <CardContent className="pt-6 text-center space-y-4">
            {verdict.status === 'first_record' ? (
              <>
                <div className="flex justify-center mb-2">
                  <div className="bg-primary/10 p-3 rounded-full">
                    <Store className="w-10 h-10 text-primary" />
                  </div>
                </div>
                <div className="space-y-1 pb-2">
                  <p className="text-sm font-bold text-primary">初めての登録です</p>
                  <h2 className="text-2xl font-black tracking-tight">相場の基準として記録しましょう</h2>
                </div>
                <div className="py-4 px-4 rounded-xl bg-background/50 border">
                  <p className="text-xs text-muted-foreground mb-1">今回の単価 ({verdict.baseUnitLabel}あたり)</p>
                  <p className="font-bold text-2xl">{verdict.currentUnitPrice.toFixed(1)}<span className="text-base font-normal text-muted-foreground">円</span></p>
                </div>
              </>
            ) : (() => {
              const labels = getComparisonLabels(verdict)
              return (
                <>
                  <div className="flex justify-center mb-2">
                    {verdict.status === 'cheaper' ? (
                      <div className="bg-emerald-500/20 p-3 rounded-full">
                        <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                      </div>
                    ) : verdict.status === 'same' ? (
                      <div className="bg-muted p-3 rounded-full">
                        <CheckCircle2 className="w-10 h-10 text-muted-foreground" />
                      </div>
                    ) : (
                      <div className="bg-destructive/20 p-3 rounded-full">
                        <AlertCircle className="w-10 h-10 text-destructive" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 pb-2">
                    <p className={`text-sm font-bold ${verdict.status === 'cheaper' ? 'text-emerald-600' : verdict.status === 'same' ? 'text-muted-foreground' : 'text-destructive'}`}>
                      {verdict.status === 'cheaper' ? '✨ 買い時です！' : verdict.status === 'same' ? labels.sameHeadline : '⚠️ ちょっと待って！'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                      {verdict.status === 'cheaper'
                        ? `${labels.subject}実質 ${verdict.totalDiff.toFixed(0)}円 お得`
                        : verdict.status === 'same'
                          ? '差額なし'
                          : `${labels.subject}実質 ${Math.abs(verdict.totalDiff).toFixed(0)}円 割高`}
                    </h2>
                    {verdict.usedAllTimeFallback && (
                      <p className="text-xs text-muted-foreground">
                        ※ 過去1年内に記録がないため全期間最安と比較しています
                      </p>
                    )}
                  </div>

                  <div className="py-4 px-4 rounded-xl bg-background/50 border space-y-3">
                    <div className="grid grid-cols-2 gap-4 divide-x">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">今回の単価</p>
                        <p className="font-bold text-lg">{verdict.currentUnitPrice.toFixed(1)}<span className="text-sm font-normal text-muted-foreground">円</span></p>
                        {Math.abs(verdict.unitDiff) >= 0.05 && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            ({verdict.baseUnitLabel}あたり {Math.abs(verdict.unitDiff).toFixed(1)}円 {verdict.unitDiff > 0 ? '安い' : '高い'})
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">{labels.referencePriceLabel}</p>
                        <p className="font-bold text-lg">{verdict.referenceUnitPrice.toFixed(1)}<span className="text-sm font-normal text-muted-foreground">円</span></p>
                      </div>
                    </div>

                    <div className="pt-2 border-t flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      {verdict.subMetrics.latest && (
                        <span>直近: {verdict.subMetrics.latest.unitPrice.toFixed(1)}円</span>
                      )}
                      {verdict.subMetrics.avg3 && (
                        <span>直近{verdict.subMetrics.avg3.sampleCount}件平均: {verdict.subMetrics.avg3.unitPrice.toFixed(1)}円</span>
                      )}
                      {verdict.subMetrics.min1y && (
                        <span>
                          {verdict.subMetrics.min1y.usedAllTimeFallback ? '全期間最安' : '過去1年最安'}: {verdict.subMetrics.min1y.unitPrice.toFixed(1)}円
                        </span>
                      )}
                    </div>

                    {verdict.status === 'more_expensive' && verdict.referenceStore && (
                      <div className="pt-3 border-t border-destructive/20 mt-3">
                        <p className="text-sm text-destructive font-bold flex items-center justify-center gap-1.5">
                          <Store className="w-4 h-4" />
                          {labels.referenceStoreLabel}: {verdict.referenceStore.name ?? '不明'}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )
            })()}

            <Dialog
              open={isRecordModalOpen}
              onOpenChange={(open) => {
                if (open) handleOpenRecordModal()
                else setIsRecordModalOpen(false)
              }}
            >
              <DialogTrigger
                render={
                  <Button className="w-full font-bold" size="lg" variant={verdict.status === 'cheaper' ? 'default' : 'secondary'}>
                    この価格で記録する
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                }
              />
              <DialogContent className="sm:max-w-md rounded-2xl">
                <DialogHeader>
                  <DialogTitle>購入記録の保存</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div className="bg-primary/5 p-4 rounded-xl border flex justify-between items-center gap-3">
                    <div>
                      <p className="text-sm font-bold text-primary">{activeBrand?.displayName ?? ''}</p>
                      <p className="text-xs text-primary/80">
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
                      <p className="font-black text-xl text-primary">¥{price}</p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium flex items-center gap-1"><Store className="w-4 h-4" /> 店舗</label>
                    <Select value={recordStore} onValueChange={(val) => setRecordStore(val as string)} items={stores.map((s) => ({ value: s.id, label: s.name }))}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="選択してください" />
                      </SelectTrigger>
                      <SelectContent className="min-w-(--anchor-width) w-auto">
                        {stores.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium flex items-center gap-1"><Calendar className="w-4 h-4" /> 購入日</label>
                    <Input
                      type="date"
                      value={recordDate}
                      onChange={(e) => setRecordDate(e.target.value)}
                    />
                  </div>

                  {saveError && (
                    <p className="text-sm text-destructive font-medium">{saveError}</p>
                  )}

                  <Button onClick={handleSaveRecord} className="w-full mt-2 font-bold" size="lg">
                    保存する
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      )}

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
            <DialogTitle>ブランドの新規登録</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">カテゴリ</label>
              <div className="p-3 bg-muted rounded-md text-sm">
                {category.name}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">ブランド名</label>
              <Input
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                placeholder="例: セブンプレミアム"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">パッケージタイプ（任意）</label>
              <Select value={newBrandPackageType} onValueChange={(val) => setNewBrandPackageType((val ?? 'none') as 'none' | PackageTypeValue)}>
                <SelectTrigger className="w-full">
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
              <p className="text-sm text-destructive font-medium">{brandAddError}</p>
            )}
            <Button
              onClick={handleAddBrand}
              className="w-full mt-2 font-bold"
              size="lg"
              disabled={!newBrandName.trim() || isAddingBrand}
            >
              {isAddingBrand ? <Loader2 className="w-5 h-5 animate-spin" /> : '登録する'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
