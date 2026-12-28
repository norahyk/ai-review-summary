export const CATEGORY_ICON_NAMES = [
  // キッチン (7)
  'Droplet',
  'Droplets',
  'Scroll',
  'CookingPot',
  'Utensils',
  'FlaskConical',
  'Trash',
  // 洗面・お風呂 (7)
  'ShowerHead',
  'Bath',
  'SoapDispenserDroplet',
  'Hand',
  'Bubbles',
  'Toothbrush',
  'WandSparkles',
  // ランドリー (4)
  'WashingMachine',
  'Shirt',
  'Spool',
  'Wind',
  // トイレ・掃除 (5)
  'Toilet',
  'SprayCan',
  'Sparkles',
  'BrushCleaning',
  'Broom',
  // 食品・飲料 (6)
  'Coffee',
  'Milk',
  'GlassWater',
  'CupSoda',
  'Apple',
  'Cookie',
  // 電池・家電・消耗品 (5)
  'BatteryFull',
  'BatteryMedium',
  'Lightbulb',
  'Plug',
  'Flame',
  // ヘルス・ベビー・ペット・その他 (7)
  'Pill',
  'Bandage',
  'Baby',
  'PawPrint',
  'PlantPot',
  'ShoppingBag',
  'Box',
] as const

export type CategoryIconName = (typeof CATEGORY_ICON_NAMES)[number]

export const DEFAULT_CATEGORY_ICON_NAME: CategoryIconName = 'Box'

export const DEFAULT_CATEGORY_ICON_LABEL = 'デフォルト（箱）'

export type CategoryIconPreset = {
  readonly name: CategoryIconName
  readonly label: string
  readonly keywords: readonly string[]
}

export type CategoryIconGroup = {
  readonly id: string
  readonly label: string
  readonly icons: readonly CategoryIconPreset[]
}

export type ResolvedCategoryIconMeta = {
  readonly canonicalName: CategoryIconName
  readonly preset: CategoryIconPreset
  readonly isFallback: boolean
}

export const CATEGORY_ICON_GROUPS: readonly CategoryIconGroup[] = [
  {
    id: 'kitchen',
    label: 'キッチン',
    icons: [
      {
        name: 'Droplet',
        label: '食器洗剤',
        keywords: ['食器洗剤', '台所洗剤', '洗剤', 'キュキュット', 'ジョイ', 'キッチン'],
      },
      {
        name: 'Droplets',
        label: '液体洗剤',
        keywords: ['液体洗剤', '液体', '洗剤', 'しずく', '詰め替え'],
      },
      {
        name: 'Scroll',
        label: 'ラップ・ロール',
        keywords: ['ラップ', 'アルミホイル', 'クッキングシート', 'キッチンペーパー', 'ロール'],
      },
      {
        name: 'CookingPot',
        label: '調理',
        keywords: ['調理', '鍋', '料理', 'キッチン', '調味料', '油'],
      },
      {
        name: 'Utensils',
        label: 'キッチン雑貨',
        keywords: ['キッチン雑貨', '食器', 'カトラリー', '割り箸', 'スポンジ', '台所'],
      },
      {
        name: 'FlaskConical',
        label: '漂白剤',
        keywords: ['漂白剤', 'ハイター', '除菌', '塩素', '洗剤', 'キッチンハイター'],
      },
      {
        name: 'Trash',
        label: 'ゴミ袋',
        keywords: ['ゴミ袋', 'ごみ袋', 'ゴミ', 'ごみ', 'ポリ袋', '水切りネット'],
      },
    ],
  },
  {
    id: 'bath',
    label: '洗面・お風呂',
    icons: [
      {
        name: 'ShowerHead',
        label: 'シャンプー',
        keywords: ['シャンプー', 'コンディショナー', 'リンス', 'トリートメント', 'シャワー', 'お風呂', '髪'],
      },
      {
        name: 'Bath',
        label: 'ボディソープ',
        keywords: ['ボディソープ', '入浴剤', 'お風呂', 'バス', '石鹸', 'せっけん'],
      },
      {
        name: 'SoapDispenserDroplet',
        label: 'ソープボトル',
        keywords: ['ソープボトル', 'ハンドソープ', 'ボディソープ', 'シャンプー', 'ポンプ', 'ボトル', '石鹸'],
      },
      {
        name: 'Hand',
        label: 'ハンドソープ',
        keywords: ['ハンドソープ', '手洗い', 'ハンドクリーム', '洗面', '石鹸', 'せっけん'],
      },
      {
        name: 'Bubbles',
        label: '洗顔・泡',
        keywords: ['洗顔', '泡', 'フォーム', 'スキンケア', 'クレンジング', '洗面'],
      },
      {
        name: 'Toothbrush',
        label: '歯ブラシ',
        keywords: ['歯ブラシ', '歯磨き粉', 'デンタル', 'オーラル', 'フロス', 'マウスウォッシュ', '洗面'],
      },
      {
        name: 'WandSparkles',
        label: '浴室ケア',
        keywords: ['浴室ケア', 'お風呂掃除', 'バスマジックリン', '防カビ', '掃除', 'ケア', '浴室'],
      },
    ],
  },
  {
    id: 'laundry',
    label: 'ランドリー',
    icons: [
      {
        name: 'WashingMachine',
        label: '洗濯洗剤',
        keywords: ['洗濯洗剤', '洗濯', '洗剤', 'ランドリー', 'アタック', 'アリエール', 'ジェルボール'],
      },
      {
        name: 'Shirt',
        label: '衣類・柔軟剤',
        keywords: ['衣類', '柔軟剤', '洗濯', 'ランドリー', 'おしゃれ着', '香り'],
      },
      {
        name: 'Spool',
        label: '裁縫・糸',
        keywords: ['裁縫', '糸', 'ミシン', '洗濯ネット', '衣類ケア'],
      },
      {
        name: 'Wind',
        label: '消臭・乾燥',
        keywords: ['消臭', '乾燥', 'ファブリーズ', 'リセッシュ', '芳香剤', '除湿'],
      },
    ],
  },
  {
    id: 'toilet-cleaning',
    label: 'トイレ・掃除',
    icons: [
      {
        name: 'Toilet',
        label: 'トイレ',
        keywords: ['トイレ', 'トイレットペーパー', 'トイレ洗剤', '消臭', '流せるシート'],
      },
      {
        name: 'SprayCan',
        label: 'スプレー洗剤',
        keywords: ['スプレー洗剤', 'スプレー', '洗剤', 'マジックリン', '掃除', '除菌'],
      },
      {
        name: 'Sparkles',
        label: '洗浄・ツヤ',
        keywords: ['洗浄', 'ツヤ', 'ピカピカ', 'クリーナー', '掃除', '洗剤', '食洗機'],
      },
      {
        name: 'BrushCleaning',
        label: '掃除ブラシ',
        keywords: ['掃除ブラシ', 'ブラシ', '掃除', 'たわし', 'スポンジ', 'トイレブラシ'],
      },
      {
        name: 'Broom',
        label: '掃除・ほうき',
        keywords: ['掃除', 'ほうき', 'ワイパー', 'クイックル', 'フローリング', 'シート', 'コロコロ'],
      },
    ],
  },
  {
    id: 'food-drink',
    label: '食品・飲料',
    icons: [
      {
        name: 'Coffee',
        label: 'コーヒー・お茶',
        keywords: ['コーヒー', 'お茶', '紅茶', 'カフェ', '茶葉', '飲料'],
      },
      {
        name: 'Milk',
        label: '牛乳・乳製品',
        keywords: ['牛乳', '乳製品', 'ミルク', '豆乳', 'ヨーグルト', '飲料'],
      },
      {
        name: 'GlassWater',
        label: '水・飲料',
        keywords: ['水', 'ミネラルウォーター', '炭酸水', '飲料', 'ドリンク', 'ペットボトル'],
      },
      {
        name: 'CupSoda',
        label: 'ジュース',
        keywords: ['ジュース', '炭酸', 'ソフトドリンク', '飲料', 'ドリンク'],
      },
      {
        name: 'Apple',
        label: '食品',
        keywords: ['食品', '食材', '食料品', 'フルーツ', '食べ物'],
      },
      {
        name: 'Cookie',
        label: 'お菓子',
        keywords: ['お菓子', 'おやつ', 'スナック', 'チョコ', 'クッキー', '食品'],
      },
    ],
  },
  {
    id: 'battery-appliances',
    label: '電池・家電・消耗品',
    icons: [
      {
        name: 'BatteryFull',
        label: '電池大',
        keywords: ['電池大', '電池', '単1', '単2', '単3', '乾電池', 'バッテリー'],
      },
      {
        name: 'BatteryMedium',
        label: '電池中',
        keywords: ['電池中', '電池', '単4', 'ボタン電池', '乾電池', 'バッテリー'],
      },
      {
        name: 'Lightbulb',
        label: '電球',
        keywords: ['電球', 'LED', '蛍光灯', '照明', 'ライト'],
      },
      {
        name: 'Plug',
        label: '電源・家電',
        keywords: ['電源', '家電', 'コード', 'ケーブル', 'タップ', '消耗品'],
      },
      {
        name: 'Flame',
        label: 'ガス・カイロ',
        keywords: ['ガス', 'カセットボンベ', 'カイロ', 'ライター', '火', 'コンロ'],
      },
    ],
  },
  {
    id: 'health-baby-pet-other',
    label: 'ヘルス・ベビー・ペット・その他',
    icons: [
      {
        name: 'Pill',
        label: '薬・サプリ',
        keywords: ['薬', 'サプリ', 'サプリメント', '常備薬', 'ビタミン', 'ヘルス'],
      },
      {
        name: 'Bandage',
        label: '衛生・救急',
        keywords: ['衛生', '救急', '絆創膏', 'マスク', 'ティッシュ', '綿棒', 'ウェットティッシュ'],
      },
      {
        name: 'Baby',
        label: 'ベビー',
        keywords: ['ベビー', 'おむつ', 'オムツ', 'おしりふき', 'ミルク', '赤ちゃん'],
      },
      {
        name: 'PawPrint',
        label: 'ペット',
        keywords: ['ペット', '犬', '猫', 'ペットフード', 'ペットシーツ', '猫砂'],
      },
      {
        name: 'PlantPot',
        label: '園芸',
        keywords: ['園芸', '植物', 'ガーデニング', '肥料', '土', '花'],
      },
      {
        name: 'ShoppingBag',
        label: '日用品',
        keywords: ['日用品', '買い物', 'レジ袋', 'エコバッグ', '雑貨', 'その他'],
      },
      {
        name: 'Box',
        label: '箱・粉末',
        keywords: ['箱', '粉末', 'ティッシュ', 'ボックス', '粉洗剤', 'デフォルト', 'その他'],
      },
    ],
  },
]

export const CATEGORY_ICON_PRESETS: readonly CategoryIconPreset[] = CATEGORY_ICON_GROUPS.flatMap(
  (group) => group.icons
)

export const CATEGORY_ICON_ALIASES: Readonly<Record<string, CategoryIconName>> = {
  Wand2: 'WandSparkles',
}

const PRESET_BY_NAME: ReadonlyMap<string, CategoryIconPreset> = new Map(
  CATEGORY_ICON_PRESETS.map((preset) => [preset.name, preset])
)

const DEFAULT_PRESET: CategoryIconPreset = PRESET_BY_NAME.get(DEFAULT_CATEGORY_ICON_NAME)!

export function normalizeCategoryIconName(name: string | null | undefined): string | null {
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  if (!trimmed) return null
  return CATEGORY_ICON_ALIASES[trimmed] ?? trimmed
}

export function resolveCategoryIconMeta(
  name: string | null | undefined
): ResolvedCategoryIconMeta {
  const normalized = normalizeCategoryIconName(name)
  if (normalized) {
    const preset = PRESET_BY_NAME.get(normalized)
    if (preset) {
      return {
        canonicalName: preset.name,
        preset,
        isFallback: false,
      }
    }
  }
  return {
    canonicalName: DEFAULT_PRESET.name,
    preset: DEFAULT_PRESET,
    isFallback: true,
  }
}

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
}

export function filterCategoryIconGroups(query: string): readonly CategoryIconGroup[] {
  const normalizedQuery = normalizeSearchText(query.trim())
  if (!normalizedQuery) {
    return CATEGORY_ICON_GROUPS
  }

  const filtered: CategoryIconGroup[] = []
  for (const group of CATEGORY_ICON_GROUPS) {
    const icons = group.icons.filter((preset) => {
      if (normalizeSearchText(preset.label).includes(normalizedQuery)) {
        return true
      }
      return preset.keywords.some((kw) => normalizeSearchText(kw).includes(normalizedQuery))
    })
    if (icons.length > 0) {
      filtered.push({
        ...group,
        icons,
      })
    }
  }
  return filtered
}
