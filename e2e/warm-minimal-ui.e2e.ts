import { expect, test, type Page } from '@playwright/test'
import {
  clearEmulators,
  createEmulatorUser,
  E2E_PROJECT_ID,
  seedHousehold,
  type SeedBrand,
  type SeedItem,
  type SeedPurchaseRecord,
  type SeedStore,
} from './helpers/firebase-emulator'

const TEST_EMAIL = 'e2e-warm-ui@example.com'
const TEST_PASSWORD = 'password1234'
const HOUSEHOLD_ID = 'hh-e2e-warm-ui-0001'

const SHORT_NAME = '洗剤'
const LONG_NAME = 'キッチンまわりの食器用洗剤とスポンジ類まとめて詰替えパック'

const ITEMS: readonly SeedItem[] = [
  {
    id: 'item-short',
    name: SHORT_NAME,
    location: 'キッチン',
    base_unit_label: '100ml',
    base_unit_value: 100,
    pack_input_enabled: false,
    pack_unit_label: null,
  },
  {
    id: 'item-long',
    name: LONG_NAME,
    location: 'キッチン',
    base_unit_label: '1枚',
    base_unit_value: 1,
    pack_input_enabled: false,
    pack_unit_label: null,
  },
]

const BRANDS: readonly SeedBrand[] = [
  { id: 'brand-alpha', item_id: 'item-short', name: 'アルファソープ', package_type: null },
  { id: 'brand-beta', item_id: 'item-short', name: 'ベータクリーン', package_type: null },
  { id: 'brand-long', item_id: 'item-long', name: 'ロングブランド', package_type: null },
]

const STORES: readonly SeedStore[] = [{ id: 'store-a', name: 'ウエルシア' }]

const RECORDS: readonly SeedPurchaseRecord[] = [
  {
    id: 'rec-mar',
    brand_id: 'brand-alpha',
    store_id: 'store-a',
    purchase_date: '2026-03-10',
    price_without_tax: 200,
    content_amount: 400,
    unit_price: 50,
  },
  {
    id: 'rec-feb',
    brand_id: 'brand-alpha',
    store_id: 'store-a',
    purchase_date: '2026-02-10',
    price_without_tax: 1280,
    content_amount: 2000,
    unit_price: 64,
  },
  {
    id: 'rec-jan',
    brand_id: 'brand-long',
    store_id: 'store-a',
    purchase_date: '2026-01-05',
    price_without_tax: 300,
    content_amount: 30,
    unit_price: 10,
  },
]

async function seed(): Promise<void> {
  const user = await createEmulatorUser({ email: TEST_EMAIL, password: TEST_PASSWORD })
  await seedHousehold({
    projectId: E2E_PROJECT_ID,
    householdId: HOUSEHOLD_ID,
    user: { uid: user.localId, email: user.email },
    items: ITEMS,
    brands: BRANDS,
    stores: STORES,
    records: RECORDS,
  })
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('メールアドレス').fill(TEST_EMAIL)
  await page.getByLabel('パスワード').fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'ログイン', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'カテゴリを選択' })).toBeVisible()
}

async function calculate(page: Page, price: string, amount: string): Promise<void> {
  await page.getByLabel('税抜価格').fill(price)
  await page.getByLabel('総内容量').fill(amount)
  await page.getByRole('button', { name: '計算して比較' }).click()
}

function expectNoEmoji(text: string): void {
  expect(text).not.toContain('✨')
  expect(text).not.toContain('⚠️')
  expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
}

test.describe('Warm minimal UI (Issue #9)', () => {
  test.beforeEach(async () => {
    await clearEmulators(E2E_PROJECT_ID)
    await seed()
  })

  test('1. ホーム: 短い/長いカテゴリ名でもアイコンバッジが同寸で縮まず、基準単位が表示される', async ({
    page,
  }) => {
    await signIn(page)

    const shortCard = page.locator('a[href="/items/item-short"]')
    const longCard = page.locator('a[href="/items/item-long"]')
    await expect(shortCard).toContainText(SHORT_NAME)
    await expect(longCard).toContainText(LONG_NAME)
    await expect(shortCard).toContainText('100ml')
    await expect(longCard).toContainText('1枚')

    // Long name really wraps (taller name block than the short one)
    const shortName = shortCard.getByText(SHORT_NAME, { exact: true })
    const longName = longCard.getByText(LONG_NAME, { exact: true })
    const shortNameBox = await shortName.boundingBox()
    const longNameBox = await longName.boundingBox()
    expect(shortNameBox).not.toBeNull()
    expect(longNameBox).not.toBeNull()
    expect(longNameBox!.height).toBeGreaterThan(shortNameBox!.height * 1.5)

    // Same-row category cards keep matching heights within 1px tolerance
    const shortCardBox = await shortCard.boundingBox()
    const longCardBox = await longCard.boundingBox()
    expect(shortCardBox).not.toBeNull()
    expect(longCardBox).not.toBeNull()
    expect(Math.abs(longCardBox!.y - shortCardBox!.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(longCardBox!.height - shortCardBox!.height)).toBeLessThanOrEqual(1)

    const shortSvg = await shortCard.locator('svg').first().boundingBox()
    const longSvg = await longCard.locator('svg').first().boundingBox()
    const shortBadge = await shortCard.locator('svg').first().locator('xpath=..').boundingBox()
    const longBadge = await longCard.locator('svg').first().locator('xpath=..').boundingBox()
    expect(shortSvg).not.toBeNull()
    expect(longSvg).not.toBeNull()
    expect(shortBadge).not.toBeNull()
    expect(longBadge).not.toBeNull()

    expect(longSvg!.width).toBeCloseTo(shortSvg!.width, 1)
    expect(longSvg!.height).toBeCloseTo(shortSvg!.height, 1)
    expect(longBadge!.width).toBeCloseTo(shortBadge!.width, 1)
    expect(longBadge!.height).toBeCloseTo(shortBadge!.height, 1)
    // Not shrunk: size-5 icon (20px) in size-10 badge (40px)
    expect(longSvg!.width).toBeGreaterThanOrEqual(19)
    expect(longBadge!.width).toBeGreaterThanOrEqual(39)
    expect(longBadge!.height).toBeGreaterThanOrEqual(39)
  })

  test('2. ヘッダー検索シート: ブランド検索→結果タップで /items/<id> に遷移しブランドが事前選択される', async ({
    page,
  }) => {
    await signIn(page)

    await page.getByRole('button', { name: 'カテゴリ・ブランドを検索' }).click()
    await page.getByRole('searchbox', { name: 'カテゴリ・ブランドを検索' }).fill('アルファ')
    const result = page.getByRole('link', { name: /アルファソープ/ })
    await expect(result).toBeVisible()
    await result.click()

    await expect(page).toHaveURL(/\/items\/item-short(\?|$)/)
    await expect(page.getByPlaceholder('検索または新規登録...')).toHaveValue(
      /アルファソープ/
    )

    // Unknown ?brand= query falls back cleanly without error
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.goto('/items/item-short?brand=non-existent-brand')
    await expect(page.getByRole('heading', { name: SHORT_NAME })).toBeVisible()
    await expect(page.getByPlaceholder('検索または新規登録...')).toHaveValue('')
    await expect(page.getByRole('heading', { name: 'カテゴリ全体の相場' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('3. ボトムナビ: /items/<id> で「判定・記録」が aria-current=page', async ({ page }) => {
    await signIn(page)
    await page.goto('/items/item-short')
    await expect(page.getByRole('heading', { name: SHORT_NAME })).toBeVisible()

    const nav = page.getByRole('navigation', { name: 'メインナビゲーション' })
    await expect(nav.getByRole('link', { name: '判定・記録' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    await expect(nav.getByRole('link', { name: '履歴' })).not.toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  test('4. 買い時判定: cheaper / same / more_expensive / first_record の表示と絵文字なし', async ({
    page,
  }) => {
    await signIn(page)

    // Latest unit price for アルファソープ is 50円 / 100ml (2026-03-10)
    await page.goto('/items/item-short?brand=brand-alpha')
    await expect(page.getByLabel('税抜価格')).toBeVisible()

    await calculate(page, '150', '400')
    await expect(page.getByText(/前回より実質 \d+円 お得/)).toBeVisible()
    expectNoEmoji(await page.locator('body').innerText())

    await calculate(page, '200', '400')
    await expect(page.getByText('差額なし')).toBeVisible()
    await expect(page.getByText('前回と同じ価格水準です')).toBeVisible()
    expectNoEmoji(await page.locator('body').innerText())

    await calculate(page, '300', '400')
    await expect(page.getByText(/前回より実質 \d+円 割高/)).toBeVisible()
    expectNoEmoji(await page.locator('body').innerText())

    // Brand without any record -> first_record
    await page.goto('/items/item-short?brand=brand-beta')
    await expect(page.getByLabel('税抜価格')).toBeVisible()
    await calculate(page, '200', '400')
    await expect(page.getByText('初回登録')).toBeVisible()
    await expect(page.getByText('相場の基準として記録しましょう')).toBeVisible()
    expectNoEmoji(await page.locator('body').innerText())
  })

  test('5. 履歴: 複数月が月見出しで表示され、1,000円以上は桁区切りになる', async ({ page }) => {
    await signIn(page)
    await page.getByRole('link', { name: '履歴' }).click()
    await expect(page.getByRole('heading', { name: '最近の購入履歴' })).toBeVisible()

    await expect(page.getByText('2026年3月', { exact: true })).toBeVisible()
    await expect(page.getByText('2026年2月', { exact: true })).toBeVisible()
    await expect(page.getByText('2026年1月', { exact: true })).toBeVisible()
    await expect(page.getByText('¥1,280')).toBeVisible()
    await expect(page.getByText('¥1280')).toHaveCount(0)
  })

  test('6. メタデータとサブページ: lang/title が正しく、各ページがエラーなく表示される', async ({
    page,
  }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    // Unauthenticated pages
    await page.goto('/error')
    await expect(page.getByRole('heading', { name: 'エラーが発生しました' })).toBeVisible()
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: /ログイン|買い時/ }).first()).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page).toHaveTitle('買い時チェッカー')

    await signIn(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page).toHaveTitle('買い時チェッカー')

    await page.goto('/settings')
    await expect(page.getByRole('heading', { name: '設定' })).toBeVisible()
    await expect(page.locator('body')).not.toContainText('shadcn/ui')

    await page.goto('/master')
    await expect(page.getByRole('heading', { name: 'マスタデータ管理' })).toBeVisible()

    await page.goto('/account')
    await expect(page.locator('body')).toBeVisible()
    await expect(page).toHaveURL(/\/account/)
    await expect(page.locator('body')).not.toContainText('Application error')

    expect(pageErrors).toEqual([])
  })
})
