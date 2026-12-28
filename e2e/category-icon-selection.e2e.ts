import { expect, test, type Page } from '@playwright/test'
import {
  clearEmulators,
  createEmulatorUser,
  E2E_PROJECT_ID,
  getDocument,
  isNullField,
  listDocuments,
  readStringField,
  seedHousehold,
  type SeedItem,
} from './helpers/firebase-emulator'

const TEST_EMAIL = 'e2e-icons@example.com'
const TEST_PASSWORD = 'password1234'
const HOUSEHOLD_ID = 'hh-e2e-icons-0001'

async function setupSeededHousehold(items: readonly SeedItem[]): Promise<void> {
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
    items,
    brands: [],
    stores: [],
    records: [],
  })
}

async function signInAndOpenMaster(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('メールアドレス').fill(TEST_EMAIL)
  await page.getByLabel('パスワード').fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'ログイン', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
  await page.goto('/master')
  await expect(page.getByRole('heading', { name: 'マスタデータ管理' })).toBeVisible()
}

function masterCategoryRow(page: Page, categoryName: string) {
  return page.locator('[data-item-id]').filter({ hasText: categoryName }).first()
}

test.describe('カテゴリアイコン選択・編集 (Issue #7)', () => {
  test.beforeEach(async () => {
    await clearEmulators(E2E_PROJECT_ID)
  })

  test('1. 日本語キーワード検索でアイコンを選択してカテゴリ追加・未選択時のデフォルト保存・一覧とトップ画面への即時反映と永続化', async ({
    page,
  }) => {
    await setupSeededHousehold([])
    await signInAndOpenMaster(page)

    const addIconTrigger = page.getByLabel('アイコン（任意）', { exact: true })
    await expect(addIconTrigger).toContainText('デフォルト（箱）')
    await expect(addIconTrigger).toHaveAttribute('aria-expanded', 'false')

    // Expand inline icon picker and search with Japanese keywords
    await addIconTrigger.click()
    await expect(addIconTrigger).toHaveAttribute('aria-expanded', 'true')

    const searchInput = page.getByLabel('アイコンを検索')
    await expect(searchInput).toBeVisible()

    // Non-matching search shows empty-state feedback
    await searchInput.fill('該当しないキーワード')
    await expect(page.getByText(/一致するアイコンが見つかりません/)).toBeVisible()

    // Search by Japanese keyword '歯ブラシ' and select Toothbrush
    await searchInput.fill('歯ブラシ')
    const toothbrushOption = page.getByRole('button', { name: '歯ブラシ', exact: true })
    await expect(toothbrushOption).toBeVisible()
    await toothbrushOption.click()

    // Picker auto-collapses, restores focus to trigger, and shows selected label
    await expect(addIconTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(addIconTrigger).toBeFocused()
    await expect(addIconTrigger).toContainText('歯ブラシ')
    await expect(addIconTrigger.locator('svg.lucide-toothbrush')).toBeVisible()

    // Reopening the picker without submitting starts with a cleared search input
    await addIconTrigger.click()
    await expect(addIconTrigger).toHaveAttribute('aria-expanded', 'true')
    await expect(searchInput).toHaveValue('')
    await expect(page.getByRole('group', { name: 'キッチン' })).toBeVisible()
    await addIconTrigger.click()
    await expect(addIconTrigger).toHaveAttribute('aria-expanded', 'false')

    // Add category with selected icon
    await page.getByPlaceholder('カテゴリ名').fill('デンタルケア')
    await page.getByRole('button', { name: 'カテゴリを追加' }).click()

    // Picker resets to default after creation
    await expect(addIconTrigger).toContainText('デフォルト（箱）')
    await expect(addIconTrigger.locator('svg.lucide-box')).toBeVisible()

    // Master list displays the chosen icon
    const dentalRow = masterCategoryRow(page, 'デンタルケア')
    await expect(dentalRow).toBeVisible()
    await expect(dentalRow.locator('svg.lucide-toothbrush')).toBeVisible()

    // Add second category without selecting an icon -> default Box & icon_name: null
    await page.getByPlaceholder('カテゴリ名').fill('ラップ類')
    await page.getByRole('button', { name: 'カテゴリを追加' }).click()

    const wrapRow = masterCategoryRow(page, 'ラップ類')
    await expect(wrapRow).toBeVisible()
    await expect(wrapRow.locator('svg.lucide-box')).toBeVisible()

    // Navigate back to top screen without reload to confirm immediate PriceBook reflection
    await page.locator('header a[href="/"]').click()
    await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()

    const dentalCard = page.getByRole('link', { name: 'デンタルケア' })
    const wrapCard = page.getByRole('link', { name: 'ラップ類' })
    await expect(dentalCard.locator('svg.lucide-toothbrush')).toBeVisible()
    await expect(wrapCard.locator('svg.lucide-box')).toBeVisible()

    // Reload top screen to verify Firestore persistence
    await page.reload()
    await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'デンタルケア' }).locator('svg.lucide-toothbrush')).toBeVisible()
    await expect(page.getByRole('link', { name: 'ラップ類' }).locator('svg.lucide-box')).toBeVisible()

    // Verify Firestore documents directly
    const itemDocs = await listDocuments(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/items`
    )
    const dentalDoc = itemDocs.find((d) => readStringField(d, 'name') === 'デンタルケア') ?? null
    const wrapDoc = itemDocs.find((d) => readStringField(d, 'name') === 'ラップ類') ?? null

    expect(dentalDoc).not.toBeNull()
    expect(readStringField(dentalDoc, 'icon_name')).toBe('Toothbrush')
    expect(wrapDoc).not.toBeNull()
    expect(isNullField(wrapDoc, 'icon_name')).toBe(true)
  })

  test('2. 編集モーダルでのアイコン変更・デフォルトに戻す・モバイル画面でのスクロール到達性', async ({
    page,
  }) => {
    await setupSeededHousehold([
      {
        id: 'item-detergent',
        name: '食器洗剤',
        icon_name: null,
        location: 'キッチン',
        base_unit_label: '100ml',
        base_unit_value: 100,
        pack_input_enabled: false,
        pack_unit_label: null,
      },
    ])

    await signInAndOpenMaster(page)

    const detergentRow = masterCategoryRow(page, '食器洗剤')
    await expect(detergentRow.locator('svg.lucide-box')).toBeVisible()

    // Open edit modal on mobile viewport (390x844)
    await page.getByRole('button', { name: '食器洗剤の設定を編集' }).click()
    const dialog = page.getByRole('dialog', { name: 'カテゴリ設定の編集' })
    await expect(dialog).toBeVisible()

    const editIconTrigger = dialog.getByLabel('アイコン', { exact: true })
    await expect(editIconTrigger).toContainText('デフォルト（箱）')

    // Expand inline picker inside modal and verify Save button remains reachable by scrolling
    await editIconTrigger.click()
    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'true')
    const saveButton = dialog.getByRole('button', { name: '保存する' })
    await saveButton.scrollIntoViewIfNeeded()
    await expect(saveButton).toBeInViewport()

    // Search for '洗剤' and pick '食器洗剤' (Droplet)
    const dialogSearch = dialog.getByLabel('アイコンを検索')
    await dialogSearch.scrollIntoViewIfNeeded()
    await dialogSearch.fill('洗剤')
    await dialog.getByRole('button', { name: '食器洗剤', exact: true }).click()

    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(editIconTrigger).toBeFocused()
    await expect(editIconTrigger).toContainText('食器洗剤')
    await expect(editIconTrigger.locator('svg.lucide-droplet')).toBeVisible()

    // Reopening the picker without saving shows an empty search input, and Escape closes ONLY the picker
    await editIconTrigger.click()
    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'true')
    await dialogSearch.scrollIntoViewIfNeeded()
    await expect(dialogSearch).toHaveValue('')
    await dialogSearch.fill('シャンプー')
    await page.keyboard.press('Escape')
    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(editIconTrigger).toBeFocused()
    await expect(dialog).toBeVisible()

    await saveButton.click()
    await expect(dialog).toBeHidden()

    // Master list and top page immediately reflect Droplet
    await expect(detergentRow.locator('svg.lucide-droplet')).toBeVisible()
    await page.locator('header a[href="/"]').click()
    await expect(page.getByRole('link', { name: '食器洗剤' }).locator('svg.lucide-droplet')).toBeVisible()

    const afterSetDoc = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/items/item-detergent`
    )
    expect(readStringField(afterSetDoc, 'icon_name')).toBe('Droplet')

    // Go back to /master, reopen edit modal, and reset icon to default (null)
    await page.goto('/master')
    await page.getByRole('button', { name: '食器洗剤の設定を編集' }).click()
    await expect(dialog).toBeVisible()
    await expect(editIconTrigger).toContainText('食器洗剤')

    await editIconTrigger.click()
    await expect(dialog.getByRole('button', { name: '食器洗剤', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await dialogSearch.scrollIntoViewIfNeeded()
    await dialogSearch.fill('洗剤')
    await dialog.getByRole('button', { name: 'デフォルトに戻す' }).click()

    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(editIconTrigger).toBeFocused()
    await expect(editIconTrigger).toContainText('デフォルト（箱）')

    // Reopening after reset also starts with an empty search input; Escape closes only the picker
    await editIconTrigger.click()
    await dialogSearch.scrollIntoViewIfNeeded()
    await expect(dialogSearch).toHaveValue('')
    await dialogSearch.focus()
    await page.keyboard.press('Escape')
    await expect(editIconTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(editIconTrigger).toBeFocused()
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: '保存する' }).click()
    await expect(dialog).toBeHidden()

    // Master list, reload, top screen, and Firestore all reflect reset to null / Box
    await expect(detergentRow.locator('svg.lucide-box')).toBeVisible()
    await page.reload()
    await expect(masterCategoryRow(page, '食器洗剤').locator('svg.lucide-box')).toBeVisible()

    await page.locator('header a[href="/"]').click()
    await expect(page.getByRole('link', { name: '食器洗剤' }).locator('svg.lucide-box')).toBeVisible()

    const afterResetDoc = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/items/item-detergent`
    )
    expect(isNullField(afterResetDoc, 'icon_name')).toBe(true)
  })

  test('3. 旧エイリアス（Wand2）の互換表示と、未知アイコン名を編集時に触らず保存した場合の元値保持', async ({
    page,
  }) => {
    await setupSeededHousehold([
      {
        id: 'item-bath-care',
        name: '浴室ケア用品',
        icon_name: 'Wand2',
        location: 'お風呂',
        base_unit_label: '100ml',
        base_unit_value: 100,
        pack_input_enabled: false,
        pack_unit_label: null,
      },
      {
        id: 'item-unknown-icon',
        name: '特殊日用品',
        icon_name: 'CustomLegacyIcon',
        location: 'その他',
        base_unit_label: '1個',
        base_unit_value: 1,
        pack_input_enabled: false,
        pack_unit_label: null,
      },
    ])

    await signInAndOpenMaster(page)

    // Master list renders WandSparkles for Wand2 and Box fallback for unknown icon
    const bathRow = masterCategoryRow(page, '浴室ケア用品')
    const unknownRow = masterCategoryRow(page, '特殊日用品')
    await expect(bathRow.locator('svg.lucide-wand-sparkles')).toBeVisible()
    await expect(unknownRow.locator('svg.lucide-box')).toBeVisible()

    // Edit modal shows canonical 浴室ケア selected for legacy Wand2
    await page.getByRole('button', { name: '浴室ケア用品の設定を編集' }).click()
    const dialog = page.getByRole('dialog', { name: 'カテゴリ設定の編集' })
    await expect(dialog).toBeVisible()
    const editIconTrigger = dialog.getByLabel('アイコン', { exact: true })
    await expect(editIconTrigger).toContainText('浴室ケア')
    await editIconTrigger.click()
    await expect(dialog.getByRole('button', { name: '浴室ケア', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await dialog.getByRole('button', { name: 'キャンセル' }).click()
    await expect(dialog).toBeHidden()

    // Open unknown icon category, change another setting (pack_unit_label) WITHOUT touching icon picker, and save
    await page.getByRole('button', { name: '特殊日用品の設定を編集' }).click()
    await expect(dialog).toBeVisible()
    await expect(editIconTrigger).toContainText('デフォルト（箱）')

    await dialog.getByPlaceholder('例: ロール、箱').fill('袋')
    await dialog.getByRole('button', { name: '保存する' }).click()
    await expect(dialog).toBeHidden()

    await expect(unknownRow).toContainText('入数ラベル: 袋')
    await expect(unknownRow.locator('svg.lucide-box')).toBeVisible()

    // Firestore MUST preserve the original unknown icon_name
    const persistedUnknown = await getDocument(
      E2E_PROJECT_ID,
      `households/${HOUSEHOLD_ID}/items/item-unknown-icon`
    )
    expect(readStringField(persistedUnknown, 'icon_name')).toBe('CustomLegacyIcon')
    expect(readStringField(persistedUnknown, 'pack_unit_label')).toBe('袋')

    // Top screen also displays WandSparkles and Box fallback cleanly
    await page.locator('header a[href="/"]').click()
    await expect(page.getByRole('link', { name: '浴室ケア用品' }).locator('svg.lucide-wand-sparkles')).toBeVisible()
    await expect(page.getByRole('link', { name: '特殊日用品' }).locator('svg.lucide-box')).toBeVisible()
  })
})
