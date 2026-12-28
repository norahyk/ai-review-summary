'use client'

import { useState } from 'react'
import { AlertCircle, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { AuthGuard } from '@/components/auth/auth-guard'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { HouseholdDataGate } from '@/components/layout/household-data-gate'
import { SubpageHeader } from '@/components/layout/subpage-header'
import { ITEM_LOCATIONS, type Item } from '@/lib/domain'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CategoryIconPicker } from '@/components/ui/category-icon-picker'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DynamicIcon } from '@/components/ui/dynamic-icon'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const BASE_UNIT_PRESETS = [
  { label: '100ml', value: '100' },
  { label: '100g', value: '100' },
  { label: '1個', value: '1' },
  { label: '10m', value: '10' },
  { label: '100m', value: '100' },
  { label: '100カット', value: '100' },
] as const

function MasterDataContent() {
  const {
    items,
    brands,
    stores,
    loading,
    addItem,
    updateItem,
    deleteItem,
    addStore,
    deleteStore,
    addBrand,
    deleteBrand,
  } = useHouseholdData()

  const [activeTab, setActiveTab] = useState('item')
  const [actionError, setActionError] = useState<string | null>(null)
  const [newItemName, setNewItemName] = useState('')
  const [newItemIconName, setNewItemIconName] = useState<string | null>(null)
  const [newItemIconPickerKey, setNewItemIconPickerKey] = useState(0)
  const [newItemLocation, setNewItemLocation] = useState<string>('その他')
  const [newItemBaseUnitLabel, setNewItemBaseUnitLabel] = useState('100ml')
  const [newItemBaseUnitValue, setNewItemBaseUnitValue] = useState('100')
  const [newItemPackInputEnabled, setNewItemPackInputEnabled] = useState(false)
  const [newItemPackUnitLabel, setNewItemPackUnitLabel] = useState('')
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const [editItemIconName, setEditItemIconName] = useState<string | null>(null)
  const [editItemIconTouched, setEditItemIconTouched] = useState(false)
  const [editItemLocation, setEditItemLocation] = useState<string>('その他')
  const [editPackInputEnabled, setEditPackInputEnabled] = useState(false)
  const [editPackUnitLabel, setEditPackUnitLabel] = useState('')
  const [editItemError, setEditItemError] = useState<string | null>(null)
  const [isSavingItem, setIsSavingItem] = useState(false)
  const [newStoreName, setNewStoreName] = useState('')
  const [newBrandName, setNewBrandName] = useState('')
  const [selectedItemIdForBrand, setSelectedItemIdForBrand] = useState('')

  const handleAddItem = async () => {
    const parsedValue = parseFloat(newItemBaseUnitValue)
    if (
      !newItemName.trim() ||
      !newItemBaseUnitLabel.trim() ||
      !Number.isFinite(parsedValue) ||
      parsedValue <= 0
    ) {
      return
    }
    const trimmedPackLabel = newItemPackUnitLabel.trim()
    if (trimmedPackLabel.length > 20) {
      setActionError('入数ラベルは20文字以内で入力してください。')
      return
    }
    setActionError(null)
    const result = await addItem({
      name: newItemName.trim(),
      icon_name: newItemIconName,
      location: newItemLocation,
      base_unit_label: newItemBaseUnitLabel.trim(),
      base_unit_value: parsedValue,
      pack_input_enabled: newItemPackInputEnabled,
      pack_unit_label: trimmedPackLabel ? trimmedPackLabel : null,
    })
    if (!result.ok) {
      setActionError(result.error)
      return
    }
    setNewItemName('')
    setNewItemIconName(null)
    setNewItemIconPickerKey((prev) => prev + 1)
    setNewItemLocation('その他')
    setNewItemPackInputEnabled(false)
    setNewItemPackUnitLabel('')
  }

  const handleOpenEditItem = (item: Item) => {
    setEditingItem(item)
    setEditItemIconName(item.icon_name ?? null)
    setEditItemIconTouched(false)
    setEditItemLocation(item.location?.trim() || 'その他')
    setEditPackInputEnabled(Boolean(item.pack_input_enabled))
    setEditPackUnitLabel(item.pack_unit_label ?? '')
    setEditItemError(null)
  }

  const handleCloseEditItem = () => {
    setEditingItem(null)
    setEditItemIconName(null)
    setEditItemIconTouched(false)
    setEditItemError(null)
  }

  const handleSaveEditItem = async () => {
    if (!editingItem) return
    const trimmedPackLabel = editPackUnitLabel.trim()
    if (trimmedPackLabel.length > 20) {
      setEditItemError('入数ラベルは20文字以内で入力してください。')
      return
    }
    setEditItemError(null)
    setIsSavingItem(true)
    const result = await updateItem(editingItem.id, {
      ...(editItemIconTouched ? { icon_name: editItemIconName } : {}),
      location: editItemLocation,
      pack_input_enabled: editPackInputEnabled,
      pack_unit_label: trimmedPackLabel ? trimmedPackLabel : null,
    })
    setIsSavingItem(false)
    if (!result.ok) {
      setEditItemError(result.error)
      return
    }
    handleCloseEditItem()
  }

  const handleDeleteItem = async (id: string) => {
    if (!confirm('削除しますか？紐づくブランドや購入記録も削除されます。')) return
    setActionError(null)
    const result = await deleteItem(id)
    if (!result.ok) {
      setActionError(result.error)
    }
  }

  const handleAddStore = async () => {
    if (!newStoreName.trim()) return
    setActionError(null)
    const result = await addStore({ name: newStoreName.trim() })
    if (!result.ok) {
      setActionError(result.error)
      return
    }
    setNewStoreName('')
  }

  const handleDeleteStore = async (id: string) => {
    if (!confirm('削除しますか？紐づく購入記録も削除されます。')) return
    setActionError(null)
    const result = await deleteStore(id)
    if (!result.ok) {
      setActionError(result.error)
    }
  }

  const handleAddBrand = async () => {
    if (!newBrandName.trim() || !selectedItemIdForBrand) return
    setActionError(null)
    const result = await addBrand({
      name: newBrandName.trim(),
      item_id: selectedItemIdForBrand,
    })
    if (!result.ok) {
      setActionError(result.error)
      return
    }
    setNewBrandName('')
  }

  const handleDeleteBrand = async (id: string) => {
    if (!confirm('削除しますか？紐づく購入記録も削除されます。')) return
    setActionError(null)
    const result = await deleteBrand(id)
    if (!result.ok) {
      setActionError(result.error)
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-background"
      >
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">読み込み中</span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <SubpageHeader title="マスタデータ管理" backHref="/" />

      <main className="mx-auto w-full max-w-lg space-y-5 px-4 py-5">
        <HouseholdDataGate>
          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-negative-border bg-negative-soft px-4 py-3 text-sm text-negative-foreground"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-negative" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid h-10 w-full grid-cols-3">
              <TabsTrigger value="item">カテゴリ</TabsTrigger>
              <TabsTrigger value="brand">ブランド</TabsTrigger>
              <TabsTrigger value="store">店舗</TabsTrigger>
            </TabsList>

            {/* ======================= Item Tab ======================= */}
            <TabsContent value="item" className="space-y-4 pt-3">
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm font-semibold text-foreground">
                    カテゴリ追加
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">基準単位プリセット</p>
                    <div className="flex flex-wrap gap-1.5">
                      {BASE_UNIT_PRESETS.map((preset) => {
                        const isPresetActive =
                          newItemBaseUnitLabel === preset.label &&
                          newItemBaseUnitValue === preset.value
                        return (
                          <Button
                            key={preset.label}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setNewItemBaseUnitLabel(preset.label)
                              setNewItemBaseUnitValue(preset.value)
                            }}
                            className={cn(
                              'tabular-nums',
                              isPresetActive &&
                                'border-primary/40 bg-accent text-accent-foreground hover:bg-accent'
                            )}
                          >
                            {preset.label}
                          </Button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      placeholder="カテゴリ名"
                      aria-label="カテゴリ名"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      className="flex-1"
                    />
                    <Input
                      placeholder="基準単位"
                      aria-label="基準単位"
                      value={newItemBaseUnitLabel}
                      onChange={(e) => setNewItemBaseUnitLabel(e.target.value)}
                      className="w-24 tabular-nums"
                    />
                    <Input
                      type="number"
                      placeholder="基準値"
                      aria-label="基準単位の数値"
                      value={newItemBaseUnitValue}
                      onChange={(e) => setNewItemBaseUnitValue(e.target.value)}
                      className="w-20 tabular-nums"
                    />
                    <Button
                      type="button"
                      size="icon"
                      aria-label="カテゴリを追加"
                      onClick={handleAddItem}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="space-y-3 border-t border-border/70 pt-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="new-item-icon"
                        className="block text-xs font-medium text-muted-foreground"
                      >
                        アイコン（任意）
                      </label>
                      <CategoryIconPicker
                        key={newItemIconPickerKey}
                        id="new-item-icon"
                        value={newItemIconName}
                        onChange={setNewItemIconName}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-muted-foreground">場所</label>
                      <Select
                        value={newItemLocation}
                        onValueChange={(val) => setNewItemLocation(val as string)}
                        items={ITEM_LOCATIONS.map((loc) => ({ value: loc, label: loc }))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="場所を選択" />
                        </SelectTrigger>
                        <SelectContent>
                          {ITEM_LOCATIONS.map((loc) => (
                            <SelectItem key={loc} value={loc}>
                              {loc}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground select-none">
                      <input
                        type="checkbox"
                        className="size-4 rounded border-input accent-primary"
                        checked={newItemPackInputEnabled}
                        onChange={(e) => setNewItemPackInputEnabled(e.target.checked)}
                      />
                      <span>入数入力をデフォルト表示</span>
                    </label>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-muted-foreground">
                        入数ラベル（任意）
                      </label>
                      <Input
                        placeholder="例: ロール、箱"
                        maxLength={20}
                        value={newItemPackUnitLabel}
                        onChange={(e) => setNewItemPackUnitLabel(e.target.value)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/80 text-primary">
                        <DynamicIcon
                          name={item.icon_name}
                          className="size-5 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {item.name}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {item.base_unit_label} / 基準値: {item.base_unit_value}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge
                            variant="outline"
                            className="border-border/80 text-[11px] font-normal text-muted-foreground"
                          >
                            {item.location?.trim() || 'その他'}
                          </Badge>
                          {item.pack_input_enabled && (
                            <Badge variant="secondary" className="text-[11px] font-normal">
                              入数入力ON
                            </Badge>
                          )}
                          {item.pack_unit_label && (
                            <Badge
                              variant="outline"
                              className="border-border/80 text-[11px] font-normal text-muted-foreground"
                            >
                              入数ラベル: {item.pack_unit_label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${item.name}の設定を編集`}
                        onClick={() => handleOpenEditItem(item)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${item.name}を削除`}
                        onClick={() => handleDeleteItem(item.id)}
                        className="text-muted-foreground hover:bg-negative-soft hover:text-negative-foreground"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <Dialog
                open={Boolean(editingItem)}
                onOpenChange={(open) => {
                  if (!open) {
                    handleCloseEditItem()
                  }
                }}
              >
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>カテゴリ設定の編集</DialogTitle>
                  </DialogHeader>
                  {editingItem && (
                    <div className="mt-1 space-y-4">
                      <div className="rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm">
                        <span className="font-semibold text-foreground">{editingItem.name}</span>
                        <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                          ({editingItem.base_unit_label} / 基準値: {editingItem.base_unit_value})
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="edit-item-icon"
                          className="block text-sm font-medium text-foreground"
                        >
                          アイコン
                        </label>
                        <CategoryIconPicker
                          key={editingItem.id}
                          id="edit-item-icon"
                          value={editItemIconName}
                          onChange={(next) => {
                            setEditItemIconName(next)
                            setEditItemIconTouched(true)
                          }}
                          disabled={isSavingItem}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-foreground">場所</label>
                        {(() => {
                          const locationOptions = (ITEM_LOCATIONS as readonly string[]).includes(
                            editItemLocation
                          )
                            ? [...ITEM_LOCATIONS]
                            : [...ITEM_LOCATIONS, editItemLocation]
                          return (
                            <Select
                              value={editItemLocation}
                              onValueChange={(val) => setEditItemLocation(val as string)}
                              items={locationOptions.map((loc) => ({ value: loc, label: loc }))}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="場所を選択" />
                              </SelectTrigger>
                              <SelectContent>
                                {locationOptions.map((loc) => (
                                  <SelectItem key={loc} value={loc}>
                                    {loc}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )
                        })()}
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground select-none">
                        <input
                          type="checkbox"
                          className="size-4 rounded border-input accent-primary"
                          checked={editPackInputEnabled}
                          onChange={(e) => setEditPackInputEnabled(e.target.checked)}
                        />
                        <span>入数入力をデフォルト表示</span>
                      </label>

                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-foreground">
                          入数ラベル（任意）
                        </label>
                        <Input
                          placeholder="例: ロール、箱"
                          maxLength={20}
                          value={editPackUnitLabel}
                          onChange={(e) => {
                            setEditPackUnitLabel(e.target.value)
                            setEditItemError(null)
                          }}
                        />
                      </div>

                      {editItemError && (
                        <p
                          role="alert"
                          className="flex items-center gap-1.5 rounded-xl border border-negative-border bg-negative-soft px-3 py-2 text-xs font-medium text-negative-foreground"
                        >
                          <AlertCircle className="size-3.5 shrink-0 text-negative" aria-hidden="true" />
                          <span>{editItemError}</span>
                        </p>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleCloseEditItem}
                          disabled={isSavingItem}
                        >
                          キャンセル
                        </Button>
                        <Button type="button" onClick={handleSaveEditItem} disabled={isSavingItem}>
                          {isSavingItem ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            '保存する'
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </TabsContent>

            {/* ======================= Brand Tab ======================= */}
            <TabsContent value="brand" className="space-y-4 pt-3">
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm font-semibold text-foreground">
                    ブランド追加
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Select
                    value={selectedItemIdForBrand}
                    onValueChange={(val) => setSelectedItemIdForBrand(val as string)}
                    items={items.map((i) => ({ value: i.id, label: i.name }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="属するカテゴリを選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Input
                      placeholder="キュキュット"
                      value={newBrandName}
                      onChange={(e) => setNewBrandName(e.target.value)}
                    />
                    <Button
                      type="button"
                      size="icon"
                      aria-label="ブランドを追加"
                      onClick={handleAddBrand}
                      disabled={!selectedItemIdForBrand}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2.5">
                {brands.map((brand) => {
                  const categoryName = items.find((i) => i.id === brand.item_id)?.name
                  return (
                    <div
                      key={brand.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        {categoryName && (
                          <div className="truncate text-xs text-muted-foreground">
                            {categoryName}
                          </div>
                        )}
                        <div className="truncate text-sm font-semibold text-foreground">
                          {brand.name}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${brand.name}を削除`}
                        onClick={() => handleDeleteBrand(brand.id)}
                        className="shrink-0 text-muted-foreground hover:bg-negative-soft hover:text-negative-foreground"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            </TabsContent>

            {/* ======================= Store Tab ======================= */}
            <TabsContent value="store" className="space-y-4 pt-3">
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm font-semibold text-foreground">店舗追加</CardTitle>
                </CardHeader>
                <CardContent className="flex gap-2">
                  <Input
                    placeholder="コスモス"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    aria-label="店舗を追加"
                    onClick={handleAddStore}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </Button>
                </CardContent>
              </Card>

              <div className="space-y-2.5">
                {stores.map((store) => (
                  <div
                    key={store.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-border/90 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                  >
                    <span className="truncate text-sm font-semibold text-foreground">
                      {store.name}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${store.name}を削除`}
                      onClick={() => handleDeleteStore(store.id)}
                      className="shrink-0 text-muted-foreground hover:bg-negative-soft hover:text-negative-foreground"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </HouseholdDataGate>
      </main>
    </div>
  )
}

export default function MasterDataPage() {
  return (
    <AuthGuard>
      <MasterDataContent />
    </AuthGuard>
  )
}
