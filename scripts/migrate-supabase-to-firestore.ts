#!/usr/bin/env bun
/**
 * Supabase -> Cloud Firestore データ移行スクリプト
 *
 * 使い方 (方法A: Supabase REST API から直接エクスポートして投入):
 *   SUPABASE_URL=https://xxx.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
 *   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json \
 *   bun run scripts/migrate-supabase-to-firestore.ts --dry-run
 *
 * 使い方 (方法B: 既存の JSON ファイルから投入):
 *   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json \
 *   bun run scripts/migrate-supabase-to-firestore.ts --input ./supabase-export.json --dry-run
 *
 * オプション:
 *   --dry-run             Firestore へ書き込まずに変換結果と件数のみ表示
 *   --input <path>        Supabase から直接取得せず、ローカル JSON を読み込む
 *   --export <path>       Supabase から取得した生データを JSON ファイルに保存
 */

import { readFile, writeFile } from 'node:fs/promises'
import {
  buildFirestoreMigrationPlan,
  type SupabaseExportPayload,
} from '../lib/firebase/migration-transform'

const TABLES = ['households', 'items', 'brands', 'stores', 'purchase_records'] as const
const PAGE_SIZE = 1000
const BATCH_SIZE = 450

function parseArgs(argv: string[]) {
  let dryRun = false
  let inputPath: string | null = null
  let exportPath: string | null = null

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') {
      dryRun = true
    } else if (arg === '--input' && argv[i + 1]) {
      inputPath = argv[++i]
    } else if (arg === '--export' && argv[i + 1]) {
      exportPath = argv[++i]
    }
  }

  return { dryRun, inputPath, exportPath }
}

async function fetchAllRowsFromSupabase<T>(
  supabaseUrl: string,
  serviceRoleKey: string,
  table: string
): Promise<T[]> {
  const rows: T[] = []
  let offset = 0

  while (true) {
    const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/${table}?select=*`
    const response = await fetch(endpoint, {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        'Range-Unit': 'items',
      },
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`Supabase fetch failed for table "${table}" (${response.status}): ${body}`)
    }

    const batch = (await response.json()) as T[]
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) {
      break
    }
    offset += PAGE_SIZE
  }

  return rows
}

async function loadPayload(inputPath: string | null, exportPath: string | null): Promise<SupabaseExportPayload> {
  if (inputPath) {
    console.log(`Loading Supabase export from ${inputPath}...`)
    const raw = await readFile(inputPath, 'utf-8')
    return JSON.parse(raw) as SupabaseExportPayload
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY を環境変数に指定するか、--input <json-path> を指定してください。'
    )
  }

  console.log(`Fetching tables from Supabase (${supabaseUrl})...`)
  const [households, items, brands, stores, purchase_records] = await Promise.all(
    TABLES.map((table) => fetchAllRowsFromSupabase(supabaseUrl, serviceRoleKey, table))
  )

  const payload: SupabaseExportPayload = {
    households: households as SupabaseExportPayload['households'],
    items: items as SupabaseExportPayload['items'],
    brands: brands as SupabaseExportPayload['brands'],
    stores: stores as SupabaseExportPayload['stores'],
    purchase_records: purchase_records as SupabaseExportPayload['purchase_records'],
  }

  if (exportPath) {
    await writeFile(exportPath, JSON.stringify(payload, null, 2), 'utf-8')
    console.log(`Saved raw export backup to ${exportPath}`)
  }

  return payload
}

async function commitToFirestore(
  writes: ReturnType<typeof buildFirestoreMigrationPlan>['writes']
) {
  const { cert, getApps, initializeApp } = await import('firebase-admin/app')
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore')

  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  if (!credPath) {
    throw new Error(
      'GOOGLE_APPLICATION_CREDENTIALS に Firebase サービスアカウント鍵 JSON のパスを指定してください。'
    )
  }

  const serviceAccount = JSON.parse(await readFile(credPath, 'utf-8'))
  if (getApps().length === 0) {
    initializeApp({ credential: cert(serviceAccount) })
  }

  const db = getFirestore()
  let committed = 0

  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const batch = db.batch()
    const slice = writes.slice(i, i + BATCH_SIZE)
    for (const op of slice) {
      const normalizedData: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(op.data)) {
        normalizedData[k] = v instanceof Date ? Timestamp.fromDate(v) : v
      }
      batch.set(db.doc(op.path), normalizedData)
    }
    await batch.commit()
    committed += slice.length
    console.log(`Committed ${committed}/${writes.length} documents...`)
  }
}

async function main() {
  const { dryRun, inputPath, exportPath } = parseArgs(process.argv.slice(2))
  const payload = await loadPayload(inputPath, exportPath)
  const plan = buildFirestoreMigrationPlan(payload)

  console.log('\n=== Migration Summary ===')
  console.table(plan.summary)
  console.log('Total Firestore documents to write:', plan.writes.length)
  console.log('Migrated household_id(s):')
  plan.householdIds.forEach((id) => console.log(`  - ${id}`))

  if (dryRun) {
    console.log('\n[DRY RUN] Firestore への書き込みは行われませんでした。')
    console.log('本番実行するには --dry-run を外して再実行してください。')
    return
  }

  await commitToFirestore(plan.writes)

  console.log('\n移行が完了しました！')
  console.log('次の手順:')
  console.log('  1. アプリに Google ログインする')
  console.log('  2. /account 画面の「招待コード (共有グループID)」に上記の household_id を入力して更新する')
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
