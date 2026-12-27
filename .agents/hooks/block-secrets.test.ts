import { describe, expect, it } from 'bun:test'
import { evaluateToolCall, isSecretPathOrToken } from './block-secrets'

describe('block-secrets hook', () => {
  it('detects secret filenames and allows public env templates', () => {
    expect(isSecretPathOrToken('.env')).toBe(true)
    expect(isSecretPathOrToken('/path/to/.env.local')).toBe(true)
    expect(isSecretPathOrToken('.env.production')).toBe(true)
    expect(isSecretPathOrToken('./firebase-service-account.json')).toBe(true)
    expect(isSecretPathOrToken('my-project-service-account-123.json')).toBe(true)
    expect(isSecretPathOrToken('./supabase-export.json')).toBe(true)
    expect(isSecretPathOrToken('cert.pem')).toBe(true)

    expect(isSecretPathOrToken('.env.example')).toBe(false)
    expect(isSecretPathOrToken('/Users/hayaki/dev/ai-review-summary/.env.example')).toBe(false)
    expect(isSecretPathOrToken('README.md')).toBe(false)
    expect(isSecretPathOrToken('package.json')).toBe(false)
  })

  it('denies read_file and write_file targeting .env.local or service account json', () => {
    const envRes = evaluateToolCall({
      toolCall: {
        name: 'read_file',
        args: { Path: '/Users/hayaki/dev/ai-review-summary/.env.local' },
      },
    })
    expect(envRes).toMatchObject({ decision: 'deny' })

    const keyRes = evaluateToolCall({
      toolCall: {
        name: 'write_file',
        args: {
          Path: '/Users/hayaki/dev/ai-review-summary/firebase-service-account.json',
          Content: '{}',
        },
      },
    })
    expect(keyRes).toMatchObject({ decision: 'deny' })
  })

  it('denies run_command inspecting secret files', () => {
    const cmdRes = evaluateToolCall({
      toolCall: {
        name: 'run_command',
        args: { CommandLine: 'cat .env.local' },
      },
    })
    expect(cmdRes).toMatchObject({ decision: 'deny' })

    const exportRes = evaluateToolCall({
      toolCall: {
        name: 'run_command',
        args: { CommandLine: 'head -n 20 ./supabase-export.json' },
      },
    })
    expect(exportRes).toMatchObject({ decision: 'deny' })
  })

  it('allows reading .env.example and mentioning .env.local in README content', () => {
    expect(
      evaluateToolCall({
        toolCall: {
          name: 'read_file',
          args: { Path: '/Users/hayaki/dev/ai-review-summary/.env.example' },
        },
      })
    ).toEqual({})

    expect(
      evaluateToolCall({
        toolCall: {
          name: 'write_file',
          args: {
            Path: '/Users/hayaki/dev/ai-review-summary/README.md',
            Content: 'cp .env.example .env.local',
          },
        },
      })
    ).toEqual({})

    expect(
      evaluateToolCall({
        toolCall: {
          name: 'run_command',
          args: { CommandLine: 'bun run build' },
        },
      })
    ).toEqual({})
  })
})
