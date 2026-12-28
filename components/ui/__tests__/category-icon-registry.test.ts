import { describe, expect, it } from 'bun:test'
import { Box, Droplet, WandSparkles } from 'lucide-react'
import { CATEGORY_ICON_PRESETS } from '@/lib/domain'
import {
  CATEGORY_ICON_COMPONENTS,
  resolveCategoryIcon,
} from '../category-icon-registry'

describe('category icon UI registry', () => {
  it('maps all 41 canonical category icon names to distinct Lucide icon components', () => {
    expect(Object.keys(CATEGORY_ICON_COMPONENTS)).toHaveLength(41)

    const resolvedComponents = new Set(
      CATEGORY_ICON_PRESETS.map((preset) => {
        const resolved = resolveCategoryIcon(preset.name)
        expect(resolved.canonicalName).toBe(preset.name)
        expect(resolved.isFallback).toBe(false)
        expect(resolved.component).toBeDefined()
        return resolved.component
      })
    )

    expect(resolvedComponents.size).toBe(41)
    expect(resolveCategoryIcon('Droplet').component).toBe(Droplet)
    expect(resolveCategoryIcon('Box').component).toBe(Box)
  })

  it('resolves legacy Wand2 alias to the WandSparkles component', () => {
    const resolved = resolveCategoryIcon('Wand2')
    expect(resolved.canonicalName).toBe('WandSparkles')
    expect(resolved.preset.label).toBe('浴室ケア')
    expect(resolved.isFallback).toBe(false)
    expect(resolved.component).toBe(WandSparkles)
  })

  it('falls back to Box component for null, undefined, blank, and unknown icon names', () => {
    for (const invalid of [null, undefined, '', '   ', 'UnknownIcon', 'HelpCircle']) {
      const resolved = resolveCategoryIcon(invalid)
      expect(resolved.canonicalName).toBe('Box')
      expect(resolved.isFallback).toBe(true)
      expect(resolved.component).toBe(Box)
    }
  })
})
