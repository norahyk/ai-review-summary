import { describe, expect, it } from 'bun:test'
import {
  CATEGORY_ICON_GROUPS,
  CATEGORY_ICON_NAMES,
  CATEGORY_ICON_PRESETS,
  DEFAULT_CATEGORY_ICON_NAME,
  filterCategoryIconGroups,
  normalizeCategoryIconName,
  resolveCategoryIconMeta,
  type CategoryIconName,
} from '../category-icons'

const EXPECTED_CANONICAL_ICONS: readonly CategoryIconName[] = [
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
]

const LEGACY_SEED_ICON_NAMES = [
  'Droplet',
  'Droplets',
  'Box',
  'FlaskConical',
  'Scroll',
  'ShowerHead',
  'Sparkles',
  'Bath',
  'Hand',
  'WashingMachine',
  'Shirt',
  'SprayCan',
  'Wand2',
  'BatteryFull',
  'BatteryMedium',
] as const

describe('category icon static registry metadata', () => {
  it('defines exactly 41 canonical icons across 7 Japanese groups with unique names and labels', () => {
    expect(DEFAULT_CATEGORY_ICON_NAME).toBe('Box')
    expect(CATEGORY_ICON_GROUPS.map((g) => g.label)).toEqual([
      'キッチン',
      '洗面・お風呂',
      'ランドリー',
      'トイレ・掃除',
      '食品・飲料',
      '電池・家電・消耗品',
      'ヘルス・ベビー・ペット・その他',
    ])
    expect(CATEGORY_ICON_GROUPS.map((g) => g.icons.length)).toEqual([7, 7, 4, 5, 6, 5, 7])
    expect(CATEGORY_ICON_PRESETS).toHaveLength(41)
    expect(CATEGORY_ICON_NAMES).toEqual([...EXPECTED_CANONICAL_ICONS])
    expect(CATEGORY_ICON_PRESETS.map((p) => p.name)).toEqual([...EXPECTED_CANONICAL_ICONS])

    const uniqueNames = new Set(CATEGORY_ICON_PRESETS.map((p) => p.name))
    expect(uniqueNames.size).toBe(41)

    for (const preset of CATEGORY_ICON_PRESETS) {
      expect(preset.label.trim().length).toBeGreaterThan(0)
      expect(preset.keywords.length).toBeGreaterThan(0)
    }
  })

  it('resolves all 41 canonical icons and all 15 legacy seed icons including Wand2 alias', () => {
    for (const name of EXPECTED_CANONICAL_ICONS) {
      const resolved = resolveCategoryIconMeta(name)
      expect(resolved.canonicalName).toBe(name)
      expect(resolved.isFallback).toBe(false)
      expect(resolved.preset.name).toBe(name)
    }

    for (const legacyName of LEGACY_SEED_ICON_NAMES) {
      const resolved = resolveCategoryIconMeta(legacyName)
      expect(resolved.isFallback).toBe(false)
      if (legacyName === 'Wand2') {
        expect(resolved.canonicalName).toBe('WandSparkles')
        expect(resolved.preset.label).toBe('浴室ケア')
      } else {
        expect(resolved.canonicalName).toBe(legacyName)
      }
    }
  })

  it('falls back to Box for null, undefined, blank, and unknown icon names', () => {
    for (const invalid of [null, undefined, '', '   ', 'UnknownIconName', 'HelpCircle']) {
      const resolved = resolveCategoryIconMeta(invalid)
      expect(resolved.canonicalName).toBe('Box')
      expect(resolved.preset.name).toBe('Box')
      expect(resolved.isFallback).toBe(true)
    }
  })

  it('normalizes icon names for persistence by trimming, nullifying blanks, and canonicalizing known aliases', () => {
    expect(normalizeCategoryIconName(null)).toBeNull()
    expect(normalizeCategoryIconName(undefined)).toBeNull()
    expect(normalizeCategoryIconName('')).toBeNull()
    expect(normalizeCategoryIconName('   ')).toBeNull()
    expect(normalizeCategoryIconName('  Droplet  ')).toBe('Droplet')
    expect(normalizeCategoryIconName('Wand2')).toBe('WandSparkles')
    expect(normalizeCategoryIconName('  Wand2 ')).toBe('WandSparkles')
    expect(normalizeCategoryIconName('CustomLegacyIcon')).toBe('CustomLegacyIcon')
  })

  it('handles Object.prototype keys safely without returning functions or throwing', () => {
    for (const protoKey of ['toString', 'constructor', 'valueOf', '__proto__', 'hasOwnProperty']) {
      const normalized = normalizeCategoryIconName(protoKey)
      expect(typeof normalized).toBe('string')
      expect(normalized).toBe(protoKey)

      const resolved = resolveCategoryIconMeta(protoKey)
      expect(resolved.canonicalName).toBe('Box')
      expect(resolved.preset.name).toBe('Box')
      expect(resolved.isFallback).toBe(true)
    }
  })

  it('filters grouped icon presets by Japanese label and keywords while preserving group order', () => {
    // Blank query returns all 7 groups with all 41 icons
    const all = filterCategoryIconGroups('   ')
    expect(all).toHaveLength(7)
    expect(all.reduce((sum, group) => sum + group.icons.length, 0)).toBe(41)

    // Japanese keyword searches from spec user stories
    const detergentGroups = filterCategoryIconGroups('洗剤')
    expect(detergentGroups.length).toBeGreaterThan(0)
    const detergentNames = detergentGroups.flatMap((g) => g.icons.map((i) => i.name))
    expect(detergentNames).toContain('Droplet')
    expect(detergentNames).toContain('WashingMachine')
    expect(detergentNames).toContain('SprayCan')

    const shampooNames = filterCategoryIconGroups('シャンプー').flatMap((g) =>
      g.icons.map((i) => i.name)
    )
    expect(shampooNames).toContain('ShowerHead')

    const batteryGroups = filterCategoryIconGroups('電池')
    expect(batteryGroups.map((g) => g.label)).toEqual(['電池・家電・消耗品'])
    expect(batteryGroups[0].icons.map((i) => i.name)).toEqual(['BatteryFull', 'BatteryMedium'])

    const trashNames = filterCategoryIconGroups('ゴミ').flatMap((g) => g.icons.map((i) => i.name))
    expect(trashNames).toEqual(['Trash'])

    // Hiragana / Katakana flexibility
    const trashHiraganaNames = filterCategoryIconGroups('ごみ').flatMap((g) =>
      g.icons.map((i) => i.name)
    )
    expect(trashHiraganaNames).toEqual(['Trash'])

    // No match returns empty array
    expect(filterCategoryIconGroups('存在しないキーワードxyz')).toEqual([])
  })
})
