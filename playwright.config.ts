import { defineConfig } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3100'
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9199'
const firestoreEmulatorHostPort = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8180'
const [defaultFirestoreHost = '127.0.0.1', defaultFirestorePort = '8180'] =
  firestoreEmulatorHostPort.split(':')
const authEmulatorUrl =
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL ?? `http://${authEmulatorHost}`
const firestoreEmulatorHost =
  process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST ?? defaultFirestoreHost
const firestoreEmulatorPort =
  process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT ?? defaultFirestorePort

export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.e2e\.ts/,
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: 'bun --bun ./node_modules/next/dist/bin/next dev --webpack -p 3100',
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NEXT_DIST_DIR: '.next-e2e',
      NEXT_PUBLIC_USE_FIREBASE_EMULATOR: 'true',
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: authEmulatorUrl,
      NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST: firestoreEmulatorHost,
      NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT: firestoreEmulatorPort,
      NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-kaidoki-checker.firebaseapp.com',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-kaidoki-checker',
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'demo-kaidoki-checker.appspot.com',
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123456789012',
      NEXT_PUBLIC_FIREBASE_APP_ID: '1:123456789012:web:abcdef123456',
    },
  },
})
