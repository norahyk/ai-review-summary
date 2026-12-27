import { describe, expect, it } from 'bun:test'
import { buildFirestoreMigrationPlan, type SupabaseExportPayload } from '../migration-transform'

describe('buildFirestoreMigrationPlan', () => {
  it('maps Supabase relational rows into household subcollections while preserving UUIDs', () => {
    const now = new Date('2026-12-27T00:00:00.000Z')
    const payload: SupabaseExportPayload = {
      households: [{ id: 'hh-1', name: '山田家' }],
      items: [
        {
          id: 'item-1',
          household_id: 'hh-1',
          name: '食器洗剤',
          icon_name: 'Droplet',
          location: 'キッチン',
          base_unit_label: '100ml',
          base_unit_value: '100',
        },
      ],
      brands: [
        {
          id: 'brand-1',
          item_id: 'item-1',
          name: 'キュキュット',
          package_type: 'refill',
        },
      ],
      stores: [{ id: 'store-1', household_id: 'hh-1', name: 'コスモス' }],
      purchase_records: [
        {
          id: 'rec-1',
          household_id: 'hh-1',
          brand_id: 'brand-1',
          store_id: 'store-1',
          purchase_date: '2026-12-20T00:00:00Z',
          price_without_tax: '298',
          content_amount: '770',
          unit_price: '38.7',
          created_at: '2026-12-20T12:00:00.000Z',
        },
      ],
    }

    const plan = buildFirestoreMigrationPlan(payload, now)

    expect(plan.householdIds).toEqual(['hh-1'])
    expect(plan.summary).toEqual({
      households: 1,
      items: 1,
      brands: 1,
      stores: 1,
      purchase_records: 1,
      skippedBrands: 0,
      skippedRecords: 0,
    })

    const byPath = new Map(plan.writes.map((w) => [w.path, w.data]))
    expect(byPath.get('households/hh-1')).toEqual({
      name: '山田家',
      created_by: 'migrated',
      created_at: now,
    })
    expect(byPath.get('households/hh-1/items/item-1')).toEqual({
      name: '食器洗剤',
      icon_name: 'Droplet',
      location: 'キッチン',
      base_unit_label: '100ml',
      base_unit_value: 100,
    })
    expect(byPath.get('households/hh-1/brands/brand-1')).toEqual({
      item_id: 'item-1',
      name: 'キュキュット',
      package_type: 'refill',
    })
    expect(byPath.get('households/hh-1/stores/store-1')).toEqual({
      name: 'コスモス',
    })
    expect(byPath.get('households/hh-1/purchase_records/rec-1')).toEqual({
      brand_id: 'brand-1',
      store_id: 'store-1',
      purchase_date: '2026-12-20',
      price_without_tax: 298,
      content_amount: 770,
      unit_price: 38.7,
      created_at: new Date('2026-12-20T12:00:00.000Z'),
    })
  })

  it('skips orphan brands/records, guards empty names, and clamps out-of-range values', () => {
    const payload: SupabaseExportPayload = {
      households: [{ id: 'hh-1', name: '   ' }],
      items: [
        {
          id: 'item-1',
          household_id: 'hh-1',
          name: '  ',
          base_unit_label: '',
          base_unit_value: 10,
        },
      ],
      brands: [
        { id: 'brand-ok', item_id: 'item-1', name: 'サランラップ', package_type: 'invalid_val' },
        { id: 'brand-orphan', item_id: 'missing-item', name: '孤児ブランド', package_type: 'box' },
      ],
      stores: [{ id: 'store-1', household_id: 'hh-1', name: 'ツルハ' }],
      purchase_records: [
        {
          id: 'rec-invalid-amount',
          household_id: 'hh-1',
          brand_id: 'brand-ok',
          store_id: 'store-1',
          purchase_date: '2026-12-01',
          price_without_tax: 200,
          content_amount: 0,
          unit_price: 0,
        },
        {
          id: 'rec-orphan-brand',
          household_id: 'hh-1',
          brand_id: 'brand-orphan',
          store_id: 'store-1',
          purchase_date: '2026-12-01',
          price_without_tax: 200,
          content_amount: 10,
          unit_price: 20,
        },
        {
          id: 'rec-valid',
          household_id: 'hh-1',
          brand_id: 'brand-ok',
          store_id: 'store-1',
          purchase_date: '2026-12-02',
          price_without_tax: 999_999_999,
          content_amount: 50,
          unit_price: -5,
        },
      ],
    }

    const plan = buildFirestoreMigrationPlan(payload, new Date('2026-12-27T00:00:00.000Z'))

    expect(plan.summary.brands).toBe(1)
    expect(plan.summary.skippedBrands).toBe(1)
    expect(plan.summary.purchase_records).toBe(1)
    expect(plan.summary.skippedRecords).toBe(2)

    const byPath = new Map(plan.writes.map((w) => [w.path, w.data]))
    expect(byPath.get('households/hh-1')?.name).toBe('My Household')
    expect(byPath.get('households/hh-1/items/item-1')?.name).toBe('名称未設定')
    expect(byPath.get('households/hh-1/items/item-1')?.base_unit_label).toBe('1個')
    expect(byPath.get('households/hh-1/brands/brand-ok')?.package_type).toBeNull()
    expect(byPath.get('households/hh-1/purchase_records/rec-valid')?.price_without_tax).toBe(100_000_000)
    expect(byPath.get('households/hh-1/purchase_records/rec-valid')?.unit_price).toBe(0)
  })
})
