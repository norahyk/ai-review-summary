import { expect, test, type Page } from '@playwright/test'
import {
  clearEmulators,
  createEmulatorUser,
  deleteDocument,
  E2E_PROJECT_ID,
  getDocument,
  readNumberField,
  readStringField,
  readTimestampField,
  seedHousehold,
  type SeedBrand,
  type SeedItem,
  type SeedPurchaseRecord,
  type SeedStore,
} from './helpers/firebase-emulator'

const TEST_EMAIL = 'e2e-member@example.com'
const TEST_PASSWORD = 'password1234'
const HOUSEHOLD_ID = 'hh-e2e-household-0001'

const DEFAULT_ITEMS: readonly SeedItem[] = [
  {
    id: 'item-detergent',
    name: '食器用洗剤',
    location: 'キッチン',
    base_unit_label: '100ml',
    base_unit_value: 100,
    pack_input_enabled: false,
    pack_unit_label: null,
  },
  {
    id: 'item-tissue',
    name: 'トイレットペーパー',
    location: 'トイレ',
    base_unit_label: '100m',
    base_unit_value: 100,
    pack_input_enabled: true,
    pack_unit_label: 'ロール',
  },
]

const DEFAULT_BRANDS: readonly SeedBrand[] = [
  {
    id: 'brand-cucute-refill',
    item_id: 'item-detergent',
    name: 'キュキュット',
    package_type: 'refill',
  },
  {
    id: 'brand-cucute-bottle',
    item_id: 'item-detergent',
    name: 'キュキュット',
    package_type: 'bottle',
  },
  {
    id: 'brand-joy-refill',
    item_id: 'item-detergent',
    name: 'ジョイ',
    package_type: 'refill',
  },
  {
    id: 'brand-nepia',
    item_id: 'item-tissue',
    name: 'ネピア',
    package_type: null,
  },
]

const DEFAULT_STORES: readonly SeedStore[] = [
  { id: 'store-welcia', name: 'ウエルシア' },
  { id: 'store-aeon', name: 'イオン' },
]

async function setupSeededUser(records: readonly SeedPurchaseRecord[]): Promise<void> {
  const user = await createEmulatorUser({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  })
  await seedHousehold({
    projectId: E2E_PROJECT_ID,
    householdId: HOUSEHOLD_ID,
    user: {
      uid: user.localId,
      email: user.email,
    },
    items: DEFAULT_ITEMS,
    brands: DEFAULT_BRANDS,
    stores: DEFAULT_STORES,
    records,
  })
}

async function signInAndOpenHistory(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('メールアドレス').fill(TEST_EMAIL)
  await page.getByLabel('パスワード').fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'ログイン', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
  await page.getByRole('link', { name: '履歴' }).click()
  await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()
}

function recordCard(page: Page, recordId: string) {
  return page.locator(`button[data-record-id="${recordId}"]`)
}

async function getDisplayedRecordIds(page: Page): Promise<string[]> {
  return page
    .locator('button[data-record-id]')
    .evaluateAll((elements) =>
      elements.map((el) => el.getAttribute('data-record-id') ?? '')
    )
}

test.describe('購入記録の編集・削除 (Issue #3)', () => {
  test.beforeEach(async () => {
    await clearEmulators(E2E_PROJECT_ID)
  })

  test('1. 購入履歴一覧の表示・タップ/キーボードでのダイアログ開閉・バリデーション・同一カテゴリ内ブランド絞り込み', async ({
    page,
  }) => {
    await setupSeededUser([
      {
        id: 'rec-older',
        brand_id: 'brand-cucute-bottle',
        store_id: 'store-aeon',
        purchase_date: '2026-02-10',
        price_without_tax: 240,
        content_amount: 240,
        unit_price: 100,
      },
      {
        id: 'rec-newer',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-welcia',
        purchase_date: '2026-03-01',
        price_without_tax: 385,
        content_amount: 770,
        unit_price: 50,
      },
      {
        id: 'rec-other-cat',
        brand_id: 'brand-nepia',
        store_id: 'store-welcia',
        purchase_date: '2026-02-20',
        price_without_tax: 450,
        content_amount: 300,
        unit_price: 150,
      },
    ])

    await signInAndOpenHistory(page)

    // Descending purchase_date order
    await expect.poll(() => getDisplayedRecordIds(page)).toEqual([
      'rec-newer',
      'rec-other-cat',
      'rec-older',
    ])

    // Package type suffixes and edit icon are visible
    await expect(recordCard(page, 'rec-newer')).toContainText('キュキュット (詰替)')
    await expect(recordCard(page, 'rec-older')).toContainText('キュキュット (本体)')
    await expect(recordCard(page, 'rec-newer').locator('svg.lucide-pencil')).toBeVisible()

    // Tap/click card opens edit dialog with initial values
    await recordCard(page, 'rec-newer').click()
    const dialog = page.getByRole('dialog', { name: '購入記録の編集' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByTestId('edit-record-category')).toContainText('食器用洗剤')
    await expect(dialog.getByTestId('edit-record-category')).toContainText('基準単位: 100ml')
    await expect(dialog.getByLabel('ブランド')).toContainText('キュキュット (詰替)')
    await expect(dialog.getByLabel('店舗')).toContainText('ウエルシア')
    await expect(dialog.getByLabel('購入日')).toHaveValue('2026-03-01')
    await expect(dialog.getByLabel('税抜価格')).toHaveValue('385')
    await expect(dialog.getByLabel('総内容量')).toHaveValue('770')
    await expect(dialog.getByTestId('unit-price-preview')).toHaveText('50円 / 100ml')

    // Unchanged form keeps 保存する disabled
    const saveButton = dialog.getByRole('button', { name: '保存する' })
    await expect(saveButton).toBeDisabled()

    // Same-category brand filter: brands from other categories do NOT appear
    await dialog.getByLabel('ブランド').click()
    await expect(page.getByRole('option', { name: 'キュキュット (詰替)' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'キュキュット (本体)' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'ジョイ (詰替)' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'ネピア' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('option', { name: 'キュキュット (詰替)' })).toBeHidden()
    await expect(dialog).toBeVisible()

    // Invalid values disable 保存する and show validation feedback
    const priceInput = dialog.getByLabel('税抜価格')
    const amountInput = dialog.getByLabel('総内容量')

    await priceInput.fill('-10')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText('税抜価格は0以上の数値で入力してください。')
    await expect(dialog.getByTestId('unit-price-preview')).toHaveText('---')

    await priceInput.fill('100000001')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText('税抜価格は100,000,000円以下で入力してください。')

    await priceInput.fill('385')
    await amountInput.fill('0')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText('総内容量は0より大きい数値で入力してください。')

    await amountInput.fill('100000001')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText('総内容量は100,000,000以下で入力してください。')

    // Unit-price overflow (> 100,000,000) while price & contentAmount are individually in bounds
    await priceInput.fill('10000000')
    await amountInput.fill('0.001')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText(
      '算出される単価が上限（100,000,000円）を超えています。'
    )

    // Empty purchase date disables 保存する and shows validation feedback
    await priceInput.fill('385')
    await amountInput.fill('770')
    await dialog.getByLabel('購入日').fill('')
    await expect(saveButton).toBeDisabled()
    await expect(dialog).toContainText(
      '購入日は正しい日付（YYYY-MM-DD）で入力してください。'
    )

    // Cancel closes dialog
    await dialog.getByRole('button', { name: 'キャンセル' }).click()
    await expect(dialog).toBeHidden()

    // Keyboard focus + Enter opens dialog; Escape closes dialog
    await recordCard(page, 'rec-older').focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('ブランド')).toContainText('キュキュット (本体)')
    await expect(dialog.getByLabel('購入日')).toHaveValue('2026-02-10')

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('2. 編集保存・リアルタイム単価プレビュー・再読み込み永続化・created_at不変・カテゴリ詳細相場反映', async ({
    page,
  }) => {
    const originalCreatedAt = '2026-02-01T09:30:00.000Z'

    await setupSeededUser([
      {
        id: 'rec-target',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-welcia',
        purchase_date: '2026-02-01',
        price_without_tax: 385,
        content_amount: 770,
        unit_price: 50,
        created_at: originalCreatedAt,
      },
      {
        id: 'rec-mid',
        brand_id: 'brand-cucute-bottle',
        store_id: 'store-aeon',
        purchase_date: '2026-02-15',
        price_without_tax: 240,
        content_amount: 240,
        unit_price: 100,
        created_at: '2026-02-15T12:00:00.000Z',
      },
    ])

    await signInAndOpenHistory(page)
    await expect.poll(() => getDisplayedRecordIds(page)).toEqual(['rec-mid', 'rec-target'])

    await recordCard(page, 'rec-target').click()
    const dialog = page.getByRole('dialog', { name: '購入記録の編集' })
    await expect(dialog).toBeVisible()

    // Edit brand (same category), store, purchaseDate, priceWithoutTax, contentAmount
    await dialog.getByLabel('ブランド').click()
    await page.getByRole('option', { name: 'ジョイ (詰替)' }).click()

    await dialog.getByLabel('店舗').click()
    await page.getByRole('option', { name: 'イオン' }).click()

    await dialog.getByLabel('購入日').fill('2026-03-10')
    await dialog.getByLabel('税抜価格').fill('360')
    await dialog.getByLabel('総内容量').fill('900')

    // Realtime unit price preview updates before saving: 360 / (900 / 100) = 40
    await expect(dialog.getByTestId('unit-price-preview')).toHaveText('40円 / 100ml')

    const saveButton = dialog.getByRole('button', { name: '保存する' })
    await expect(saveButton).toBeEnabled()
    await saveButton.click()

    // Dialog closes and history list updates immediately with purchase_date re-sort
    await expect(dialog).toBeHidden()
    await expect.poll(() => getDisplayedRecordIds(page)).toEqual(['rec-target', 'rec-mid'])
    const updatedCard = recordCard(page, 'rec-target')
    await expect(updatedCard).toContainText('ジョイ (詰替)')
    await expect(updatedCard).toContainText('2026-03-10')
    await expect(updatedCard).toContainText('イオン • 900ml')
    await expect(updatedCard).toContainText('¥360')
    await expect(updatedCard).toContainText('単価 40円')

    // Immediately navigate to category detail page WITHOUT reloading to verify in-memory benchmark (相場) sync
    await page.getByRole('link', { name: '判定・記録' }).click()
    await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
    await page.getByRole('link', { name: '食器用洗剤' }).click()
    await expect(page.getByRole('heading', { name: '食器用洗剤' })).toBeVisible()

    await expect(page.getByText('直近 (2026-03-10)')).toBeVisible()
    await expect(page.getByText('最安 (2026-03-10)')).toBeVisible()
    await expect(page.getByText('¥360 / 900ml').first()).toBeVisible()
    await expect(page.getByText('単価: 40.0円').first()).toBeVisible()

    // Navigate back to history, reload page, and confirm persistence
    await page.getByRole('link', { name: '履歴' }).click()
    await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()
    await expect.poll(() => getDisplayedRecordIds(page)).toEqual(['rec-target', 'rec-mid'])
    await expect(recordCard(page, 'rec-target')).toContainText('ジョイ (詰替)')
    await expect(recordCard(page, 'rec-target')).toContainText('¥360')
    await expect(recordCard(page, 'rec-target')).toContainText('単価 40円')

    // Verify persisted Firestore document and created_at immutability
    const persisted = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/purchase_records/rec-target`
    )
    expect(persisted).not.toBeNull()
    expect(readStringField(persisted, 'brand_id')).toBe('brand-joy-refill')
    expect(readStringField(persisted, 'store_id')).toBe('store-aeon')
    expect(readStringField(persisted, 'purchase_date')).toBe('2026-03-10')
    expect(readNumberField(persisted, 'price_without_tax')).toBe(360)
    expect(readNumberField(persisted, 'content_amount')).toBe(900)
    expect(readNumberField(persisted, 'unit_price')).toBe(40)
    const persistedCreatedAt = readTimestampField(persisted, 'created_at')
    expect(persistedCreatedAt).toBeDefined()
    expect(new Date(persistedCreatedAt!).toISOString()).toBe(originalCreatedAt)
  })

  test('3. 内訳付き購入記録の編集互換性 (firestore.rules isValidPackBreakdown)', async ({
    page,
  }) => {
    await setupSeededUser([
      {
        id: 'rec-pack',
        brand_id: 'brand-nepia',
        store_id: 'store-welcia',
        purchase_date: '2026-03-05',
        price_without_tax: 450,
        content_amount: 300,
        unit_amount: 25,
        pack_count: 12,
        unit_price: 150,
      },
    ])

    await signInAndOpenHistory(page)
    await expect(recordCard(page, 'rec-pack')).toContainText('25m × 12ロール（計300m）')

    // Edit only price: preserves pack breakdown and passes firestore.rules
    await recordCard(page, 'rec-pack').click()
    const dialog = page.getByRole('dialog', { name: '購入記録の編集' })
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('税抜価格').fill('420')
    await expect(dialog.getByTestId('unit-price-preview')).toHaveText('140円 / 100m')
    await dialog.getByRole('button', { name: '保存する' }).click()

    await expect(dialog).toBeHidden()
    await expect(recordCard(page, 'rec-pack')).toContainText('25m × 12ロール（計300m）')
    await expect(recordCard(page, 'rec-pack')).toContainText('¥420')
    await expect(recordCard(page, 'rec-pack')).toContainText('単価 140円')

    const afterPriceEdit = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/purchase_records/rec-pack`
    )
    expect(readNumberField(afterPriceEdit, 'unit_amount')).toBe(25)
    expect(readNumberField(afterPriceEdit, 'pack_count')).toBe(12)
    expect(readNumberField(afterPriceEdit, 'content_amount')).toBe(300)

    // Edit content_amount to 400: clears breakdown via deleteField() and passes firestore.rules
    await recordCard(page, 'rec-pack').click()
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('総内容量').fill('400')
    await expect(dialog.getByTestId('unit-price-preview')).toHaveText('105円 / 100m')
    await dialog.getByRole('button', { name: '保存する' }).click()

    await expect(dialog).toBeHidden()
    await expect(recordCard(page, 'rec-pack')).toContainText('ウエルシア • 400m')
    await expect(recordCard(page, 'rec-pack')).not.toContainText('12ロール')
    await expect(recordCard(page, 'rec-pack')).toContainText('単価 105円')

    const afterAmountEdit = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/purchase_records/rec-pack`
    )
    expect(readNumberField(afterAmountEdit, 'content_amount')).toBe(400)
    expect(afterAmountEdit?.fields?.unit_amount).toBeUndefined()
    expect(afterAmountEdit?.fields?.pack_count).toBeUndefined()
  })

  test('4. インライン2段階削除確認（キャンセル維持・確定削除・再読み込み永続化・相場反映）', async ({
    page,
  }) => {
    await setupSeededUser([
      {
        id: 'rec-newest',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-welcia',
        purchase_date: '2026-03-10',
        price_without_tax: 300,
        content_amount: 1000,
        unit_price: 30,
      },
      {
        id: 'rec-older',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-aeon',
        purchase_date: '2026-02-01',
        price_without_tax: 400,
        content_amount: 800,
        unit_price: 50,
      },
    ])

    await signInAndOpenHistory(page)
    await expect.poll(() => getDisplayedRecordIds(page)).toEqual(['rec-newest', 'rec-older'])

    // Open dialog -> click 削除 -> inline confirmation appears -> click キャンセル preserves record
    await recordCard(page, 'rec-newest').click()
    const dialog = page.getByRole('dialog', { name: '購入記録の編集' })
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: '削除' }).click()
    await expect(dialog).toContainText('本当に削除しますか？')
    await expect(dialog.getByRole('button', { name: '削除確定' })).toBeVisible()

    await dialog.getByRole('button', { name: 'キャンセル' }).click()
    await expect(dialog).not.toContainText('本当に削除しますか？')
    await expect(dialog.getByRole('button', { name: '保存する' })).toBeVisible()

    // Confirm deletion
    await dialog.getByRole('button', { name: '削除' }).click()
    await dialog.getByRole('button', { name: '削除確定' }).click()

    await expect(dialog).toBeHidden()
    await expect(recordCard(page, 'rec-newest')).toHaveCount(0)
    await expect(recordCard(page, 'rec-older')).toBeVisible()

    // Immediately verify category detail benchmarks (相場) updated to rec-older WITHOUT reloading
    await page.getByRole('link', { name: '判定・記録' }).click()
    await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
    await page.getByRole('link', { name: '食器用洗剤' }).click()
    await expect(page.getByRole('heading', { name: '食器用洗剤' })).toBeVisible()
    await expect(page.getByText('直近 (2026-02-01)')).toBeVisible()
    await expect(page.getByText('最安 (2026-02-01)')).toBeVisible()
    await expect(page.getByText('¥400 / 800ml').first()).toBeVisible()
    await expect(page.getByText('単価: 50.0円').first()).toBeVisible()

    // Navigate back to history, reload, and confirm persistence + Firestore deletion
    await page.getByRole('link', { name: '履歴' }).click()
    await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()
    await expect(recordCard(page, 'rec-older')).toBeVisible()
    await expect(recordCard(page, 'rec-newest')).toHaveCount(0)

    const deletedDoc = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/purchase_records/rec-newest`
    )
    expect(deletedDoc).toBeNull()
  })

  test('5. 同時削除エラーと自動再同期・参照欠損レコード（ブランド欠損/店舗欠損）の挙動', async ({
    page,
  }) => {
    await setupSeededUser([
      {
        id: 'rec-concurrent',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-welcia',
        purchase_date: '2026-03-10',
        price_without_tax: 385,
        content_amount: 770,
        unit_price: 50,
      },
      {
        id: 'rec-missing-brand',
        brand_id: 'brand-deleted-orphan',
        store_id: 'store-welcia',
        purchase_date: '2026-03-05',
        price_without_tax: 200,
        content_amount: 500,
        unit_price: 40,
      },
      {
        id: 'rec-missing-store',
        brand_id: 'brand-cucute-refill',
        store_id: 'store-deleted-orphan',
        purchase_date: '2026-03-01',
        price_without_tax: 350,
        content_amount: 700,
        unit_price: 50,
      },
    ])

    await signInAndOpenHistory(page)
    const dialog = page.getByRole('dialog', { name: '購入記録の編集' })

    await test.step('別端末による同時削除時のエラー表示・幽霊ドキュメント非生成・一覧再同期', async () => {
      await recordCard(page, 'rec-concurrent').click()
      await expect(dialog).toBeVisible()

      // Simulate concurrent deletion on another device
      await deleteDocument(
        E2E_PROJECT_ID,
        `households/${HOUSEHOLD_ID}/purchase_records/rec-concurrent`
      )

      await dialog.getByLabel('税抜価格').fill('350')
      await dialog.getByRole('button', { name: '保存する' }).click()

      // Dialog stays open with red alert error
      const alert = dialog.getByRole('alert')
      await expect(alert).toBeVisible()
      await expect(alert).toContainText('削除')

      // Ghost document must NOT be recreated in Firestore
      const ghost = await getDocument(
        E2E_PROJECT_ID,
        `households/${HOUSEHOLD_ID}/purchase_records/rec-concurrent`
      )
      expect(ghost).toBeNull()

      // Closing dialog shows reconciled list (deleted record gone)
      await dialog.getByRole('button', { name: '閉じる' }).click()
      await expect(dialog).toBeHidden()
      await expect(recordCard(page, 'rec-concurrent')).toHaveCount(0)
    })

    await test.step('ブランド/カテゴリ欠損レコードは編集保存不可だがインライン2段階削除できる', async () => {
      await expect(recordCard(page, 'rec-missing-brand')).toContainText('不明なブランド')
      await recordCard(page, 'rec-missing-brand').click()
      await expect(dialog).toBeVisible()

      await expect(
        dialog.getByRole('status').filter({
          hasText: '参照先のブランドまたはカテゴリが見つからないため',
        })
      ).toBeVisible()
      await expect(dialog.getByRole('button', { name: '保存する' })).toBeDisabled()

      await dialog.getByRole('button', { name: '削除' }).click()
      await dialog.getByRole('button', { name: '削除確定' }).click()

      await expect(dialog).toBeHidden()
      await expect(recordCard(page, 'rec-missing-brand')).toHaveCount(0)

      const deletedBroken = await getDocument(
        E2E_PROJECT_ID,
        `households/${HOUSEHOLD_ID}/purchase_records/rec-missing-brand`
      )
      expect(deletedBroken).toBeNull()
    })

    await test.step('店舗欠損レコードは有効な店舗を選び直して保存できる', async () => {
      await expect(recordCard(page, 'rec-missing-store')).toContainText('不明 • 700ml')
      await recordCard(page, 'rec-missing-store').click()
      await expect(dialog).toBeVisible()

      const storeTrigger = dialog.getByLabel('店舗')
      await expect(storeTrigger).toContainText('登録済みの店舗を選択してください')
      await expect(dialog.getByRole('button', { name: '保存する' })).toBeDisabled()

      await storeTrigger.click()
      await page.getByRole('option', { name: 'イオン' }).click()

      const saveButton = dialog.getByRole('button', { name: '保存する' })
      await expect(saveButton).toBeEnabled()
      await saveButton.click()

      await expect(dialog).toBeHidden()
      await expect(recordCard(page, 'rec-missing-store')).toContainText('イオン • 700ml')

      const recovered = await getDocument(
        E2E_PROJECT_ID,
        `households/${HOUSEHOLD_ID}/purchase_records/rec-missing-store`
      )
      expect(readStringField(recovered, 'store_id')).toBe('store-aeon')
    })

    await test.step('保存時の通信エラーでダイアログが開いたままエラー表示され、復帰後に再試行で保存できる', async () => {
      await recordCard(page, 'rec-missing-store').click()
      await expect(dialog).toBeVisible()

      await dialog.getByLabel('税抜価格').fill('280')
      await expect(dialog.getByTestId('unit-price-preview')).toHaveText('40円 / 100ml')

      const commitRoutePattern = '**/documents:commit*'
      await page.route(commitRoutePattern, (route) => route.abort('failed'))
      try {
        await dialog.getByRole('button', { name: '保存する' }).click()

        // Firestore transaction runner retries transient network errors before surfacing failure
        const alert = dialog.getByRole('alert')
        await expect(alert).toBeVisible({ timeout: 25_000 })
        await expect(alert).toContainText('購入記録の更新に失敗しました')
        await expect(dialog).toBeVisible()
        await expect(dialog.getByLabel('税抜価格')).toHaveValue('280')
      } finally {
        await page.unroute(commitRoutePattern)
      }

      // Retry after network recovery succeeds
      await dialog.getByRole('button', { name: '保存する' }).click()
      await expect(dialog).toBeHidden()
      await expect(recordCard(page, 'rec-missing-store')).toContainText('¥280')
      await expect(recordCard(page, 'rec-missing-store')).toContainText('単価 40円')

      const retried = await getDocument(
        E2E_PROJECT_ID,
        `households/${HOUSEHOLD_ID}/purchase_records/rec-missing-store`
      )
      expect(readNumberField(retried, 'price_without_tax')).toBe(280)
      expect(readNumberField(retried, 'unit_price')).toBe(40)
    })
  })
})
