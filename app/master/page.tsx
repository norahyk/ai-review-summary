'use client'

import { useState } from 'react'
import { AuthGuard } from '@/components/auth/auth-guard'
import { useHouseholdData } from '@/app/providers/household-data-provider'
import { HouseholdDataGate } from '@/components/layout/household-data-gate'
import { ITEM_LOCATIONS, type Item } from '@/lib/domain'
import { AlertCircle, Loader2, Plus, ArrowLeft, Trash2, Pencil } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CategoryIconPicker } from '@/components/ui/category-icon-picker'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DynamicIcon } from '@/components/ui/dynamic-icon'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

function MasterDataContent() {
  const { items, brands, stores, loading, addItem, updateItem, deleteItem, addStore, deleteStore, addBrand, deleteBrand } =
    useHouseholdData()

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
    if (!newItemName.trim() || !newItemBaseUnitLabel.trim() || !Number.isFinite(parsedValue) || parsedValue <= 0) {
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
    const result = await addBrand({ name: newBrandName.trim(), item_id: selectedItemIdForBrand })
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
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="bg-background/95 backdrop-blur-md sticky top-0 z-30 border-b shadow-sm">
        <div className="px-5 py-4 flex items-center gap-3">
          <Link href="/" className="p-2 -ml-2 rounded-full hover:bg-muted">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <h1 className="text-xl font-bold">マスタデータ管理</h1>
        </div>
      </header>

      <main className="p-5 max-w-lg mx-auto w-full space-y-6">
        <HouseholdDataGate>
          {actionError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="item">カテゴリ</TabsTrigger>
              <TabsTrigger value="brand">ブランド</TabsTrigger>
              <TabsTrigger value="store">店舗</TabsTrigger>
            </TabsList>

            {/* ======================= Item Tab ======================= */}
            <TabsContent value="item" className="space-y-4 pt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">カテゴリ追加</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('100ml'); setNewItemBaseUnitValue('100') }}>100ml</Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('100g'); setNewItemBaseUnitValue('100') }}>100g</Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('1個'); setNewItemBaseUnitValue('1') }}>1個</Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('10m'); setNewItemBaseUnitValue('10') }}>10m</Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('100m'); setNewItemBaseUnitValue('100') }}>100m</Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewItemBaseUnitLabel('100カット'); setNewItemBaseUnitValue('100') }}>100カット</Button>
                  </div>
                  <div className="flex gap-2">
                    <Input placeholder="カテゴリ名" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} className="flex-1" />
                    <Input placeholder="単位" value={newItemBaseUnitLabel} onChange={(e) => setNewItemBaseUnitLabel(e.target.value)} className="w-24" />
                    <Input type="number" placeholder="基準値" value={newItemBaseUnitValue} onChange={(e) => setNewItemBaseUnitValue(e.target.value)} className="w-20" />
                    <Button type="button" aria-label="カテゴリを追加" onClick={handleAddItem}><Plus className="w-4 h-4" /></Button>
                  </div>
                  <div className="space-y-3 pt-1 border-t">
                    <div className="space-y-1">
                      <label htmlFor="new-item-icon" className="text-xs text-muted-foreground">
                        アイコン（任意）
                      </label>
                      <CategoryIconPicker
                        key={newItemIconPickerKey}
                        id="new-item-icon"
                        value={newItemIconName}
                        onChange={setNewItemIconName}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">場所</label>
                      <Select
                        value={newItemLocation}
                        onValueChange={(val) => setNewItemLocation(val as string)}
                        items={ITEM_LOCATIONS.map((loc) => ({ value: loc, label: loc }))}
                      >
                        <SelectTrigger><SelectValue placeholder="場所を選択" /></SelectTrigger>
                        <SelectContent>
                          {ITEM_LOCATIONS.map((loc) => (
                            <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={newItemPackInputEnabled}
                        onChange={(e) => setNewItemPackInputEnabled(e.target.checked)}
                      />
                      <span>入数入力をデフォルト表示</span>
                    </label>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">入数ラベル（任意）</label>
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

              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    className="flex justify-between items-center gap-3 p-3 border rounded-xl bg-card"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <DynamicIcon
                          name={item.icon_name}
                          className="size-5 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div>
                          <span className="font-medium">{item.name}</span>
                          <span className="text-xs text-muted-foreground ml-2">({item.base_unit_label} / 基準値: {item.base_unit_value})</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className="text-[10px] font-normal">
                            {item.location?.trim() || 'その他'}
                          </Badge>
                          {item.pack_input_enabled && (
                            <Badge variant="secondary" className="text-[10px] font-normal">
                              入数入力ON
                            </Badge>
                          )}
                          {item.pack_unit_label && (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              入数ラベル: {item.pack_unit_label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${item.name}の設定を編集`}
                        onClick={() => handleOpenEditItem(item)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" onClick={() => handleDeleteItem(item.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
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
                <DialogContent className="sm:max-w-md rounded-2xl">
                  <DialogHeader>
                    <DialogTitle>カテゴリ設定の編集</DialogTitle>
                  </DialogHeader>
                  {editingItem && (
                    <div className="space-y-4 mt-2">
                      <div className="p-3 bg-muted rounded-md text-sm">
                        <span className="font-medium">{editingItem.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">
                          ({editingItem.base_unit_label} / 基準値: {editingItem.base_unit_value})
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="edit-item-icon" className="text-sm font-medium">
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
                        <label className="text-sm font-medium">場所</label>
                        {(() => {
                          const locationOptions = (ITEM_LOCATIONS as readonly string[]).includes(editItemLocation)
                            ? [...ITEM_LOCATIONS]
                            : [...ITEM_LOCATIONS, editItemLocation]
                          return (
                            <Select
                              value={editItemLocation}
                              onValueChange={(val) => setEditItemLocation(val as string)}
                              items={locationOptions.map((loc) => ({ value: loc, label: loc }))}
                            >
                              <SelectTrigger><SelectValue placeholder="場所を選択" /></SelectTrigger>
                              <SelectContent>
                                {locationOptions.map((loc) => (
                                  <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )
                        })()}
                      </div>
                      <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary"
                          checked={editPackInputEnabled}
                          onChange={(e) => setEditPackInputEnabled(e.target.checked)}
                        />
                        <span>入数入力をデフォルト表示</span>
                      </label>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">入数ラベル（任意）</label>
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
                        <p className="text-sm text-destructive font-medium">{editItemError}</p>
                      )}
                      <div className="flex gap-2 justify-end pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleCloseEditItem}
                          disabled={isSavingItem}
                        >
                          キャンセル
                        </Button>
                        <Button type="button" onClick={handleSaveEditItem} disabled={isSavingItem}>
                          {isSavingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : '保存する'}
                        </Button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </TabsContent>

            {/* ======================= Brand Tab ======================= */}
            <TabsContent value="brand" className="space-y-4 pt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">ブランド追加</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Select value={selectedItemIdForBrand} onValueChange={(val) => setSelectedItemIdForBrand(val as string)} items={items.map((i) => ({ value: i.id, label: i.name }))}>
                    <SelectTrigger><SelectValue placeholder="属するカテゴリを選択" /></SelectTrigger>
                    <SelectContent>
                      {items.map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Input placeholder="キュキュット" value={newBrandName} onChange={(e) => setNewBrandName(e.target.value)} />
                    <Button onClick={handleAddBrand} disabled={!selectedItemIdForBrand}><Plus className="w-4 h-4" /></Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2">
                {brands.map((brand) => (
                  <div key={brand.id} className="flex justify-between items-center p-3 border rounded-xl bg-card">
                    <div>
                      <div className="text-xs text-muted-foreground">{items.find((i) => i.id === brand.item_id)?.name}</div>
                      <span className="font-medium">{brand.name}</span>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDeleteBrand(brand.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* ======================= Store Tab ======================= */}
            <TabsContent value="store" className="space-y-4 pt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">店舗追加</CardTitle>
                </CardHeader>
                <CardContent className="flex gap-2">
                  <Input placeholder="コスモス" value={newStoreName} onChange={(e) => setNewStoreName(e.target.value)} />
                  <Button onClick={handleAddStore}><Plus className="w-4 h-4" /></Button>
                </CardContent>
              </Card>

              <div className="space-y-2">
                {stores.map((store) => (
                  <div key={store.id} className="flex justify-between items-center p-3 border rounded-xl bg-card">
                    <span className="font-medium">{store.name}</span>
                    <Button variant="ghost" size="icon" onClick={() => handleDeleteStore(store.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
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
