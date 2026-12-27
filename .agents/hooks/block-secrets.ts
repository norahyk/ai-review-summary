const ALLOWED_ENV_FILENAMES = new Set(['.env.example', '.env.sample', '.env.template'])

const SECRET_FILENAME_PATTERNS: readonly RegExp[] = [
  /^\.env(\..+)?$/i,
  /service-account.*\.json$/i,
  /^supabase-export\.json$/i,
  /\.(pem|key|p12|pfx)$/i,
  /^id_(rsa|ed25519|ecdsa)(\.pub)?$/i,
]

const INSPECTED_ARG_KEY_PATTERN =
  /^(path|filepath|file_path|targetfile|absolutepath|commandline|command|searchpath|searchdirectory|directory|cwd|includes|pattern|query)$/i

type ToolCallPayload = {
  toolCall?: {
    name?: string
    args?: Record<string, unknown>
  }
}

export type HookDecision =
  | Record<string, never>
  | {
      decision: 'deny'
      reason: string
    }

function getBasename(rawPath: string): string {
  const cleaned = rawPath.replace(/^["'`]|["'`;,|&()<>]+$/g, '')
  const segments = cleaned.split(/[\\/]/)
  return segments[segments.length - 1] ?? ''
}

export function isSecretPathOrToken(token: string): boolean {
  const base = getBasename(token)
  if (!base) return false
  if (ALLOWED_ENV_FILENAMES.has(base.toLowerCase())) {
    return false
  }
  return SECRET_FILENAME_PATTERNS.some((pattern) => pattern.test(base))
}

function findSecretReferenceInString(text: string): string | null {
  const tokens = text.split(/[\s"'`=:,;|&()<>]+/).filter(Boolean)
  for (const token of tokens) {
    if (isSecretPathOrToken(token)) {
      return getBasename(token)
    }
  }
  return null
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectStrings(item, out)
    }
  }
}

export function evaluateToolCall(payload: ToolCallPayload): HookDecision {
  const toolName = payload.toolCall?.name ?? ''
  const args = payload.toolCall?.args
  if (!args) return {}

  const strings: string[] = []
  for (const [key, value] of Object.entries(args)) {
    if (INSPECTED_ARG_KEY_PATTERN.test(key)) {
      collectStrings(value, strings)
    }
  }

  for (const str of strings) {
    const matched = findSecretReferenceInString(str)
    if (matched) {
      return {
        decision: 'deny',
        reason: `セキュリティポリシーにより機密ファイル（${matched}）へのアクセス（${toolName}）はブロックされました。テンプレートが必要な場合は .env.example を参照してください。`,
      }
    }
  }

  return {}
}

if (import.meta.main) {
  const stdinText = await Bun.stdin.text()
  try {
    const payload = stdinText.trim() ? (JSON.parse(stdinText) as ToolCallPayload) : {}
    const result = evaluateToolCall(payload)
    process.stdout.write(JSON.stringify(result))
  } catch {
    process.stdout.write('{}')
  }
}
