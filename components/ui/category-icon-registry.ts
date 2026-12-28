import {
  Apple,
  Baby,
  Bandage,
  Bath,
  BatteryFull,
  BatteryMedium,
  Box,
  Broom,
  BrushCleaning,
  Bubbles,
  Coffee,
  Cookie,
  CookingPot,
  CupSoda,
  Droplet,
  Droplets,
  Flame,
  FlaskConical,
  GlassWater,
  Hand,
  Lightbulb,
  Milk,
  PawPrint,
  Pill,
  PlantPot,
  Plug,
  Scroll,
  Shirt,
  ShoppingBag,
  ShowerHead,
  SoapDispenserDroplet,
  Sparkles,
  Spool,
  SprayCan,
  Toilet,
  Toothbrush,
  Trash,
  Utensils,
  WandSparkles,
  WashingMachine,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import {
  resolveCategoryIconMeta,
  type CategoryIconName,
  type CategoryIconPreset,
} from '@/lib/domain'

export const CATEGORY_ICON_COMPONENTS: Readonly<Record<CategoryIconName, LucideIcon>> = {
  // キッチン (7)
  Droplet,
  Droplets,
  Scroll,
  CookingPot,
  Utensils,
  FlaskConical,
  Trash,
  // 洗面・お風呂 (7)
  ShowerHead,
  Bath,
  SoapDispenserDroplet,
  Hand,
  Bubbles,
  Toothbrush,
  WandSparkles,
  // ランドリー (4)
  WashingMachine,
  Shirt,
  Spool,
  Wind,
  // トイレ・掃除 (5)
  Toilet,
  SprayCan,
  Sparkles,
  BrushCleaning,
  Broom,
  // 食品・飲料 (6)
  Coffee,
  Milk,
  GlassWater,
  CupSoda,
  Apple,
  Cookie,
  // 電池・家電・消耗品 (5)
  BatteryFull,
  BatteryMedium,
  Lightbulb,
  Plug,
  Flame,
  // ヘルス・ベビー・ペット・その他 (7)
  Pill,
  Bandage,
  Baby,
  PawPrint,
  PlantPot,
  ShoppingBag,
  Box,
}

export type ResolvedCategoryIcon = {
  readonly canonicalName: CategoryIconName
  readonly preset: CategoryIconPreset
  readonly component: LucideIcon
  readonly isFallback: boolean
}

export function resolveCategoryIcon(name: string | null | undefined): ResolvedCategoryIcon {
  const meta = resolveCategoryIconMeta(name)
  return {
    ...meta,
    component: CATEGORY_ICON_COMPONENTS[meta.canonicalName],
  }
}
