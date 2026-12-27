import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

const EMULATOR_FLAG_KEY = '__firebaseEmulatorsConnected' as const

type GlobalWithEmulatorFlag = typeof globalThis & {
  [EMULATOR_FLAG_KEY]?: boolean
}

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain)
}

export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp()
  }
  return initializeApp(firebaseConfig)
}

function parsePositivePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback
  const parsed = Number(raw.trim())
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback
}

function connectEmulatorsIfEnabled(auth: Auth, db: Firestore): void {
  const globalObj = globalThis as GlobalWithEmulatorFlag
  if (
    globalObj[EMULATOR_FLAG_KEY] ||
    typeof window === 'undefined' ||
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR !== 'true'
  ) {
    return
  }
  globalObj[EMULATOR_FLAG_KEY] = true
  const authEmulatorUrl =
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099'
  const firestoreEmulatorHost =
    process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1'
  const firestoreEmulatorPort = parsePositivePort(
    process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT,
    8080
  )
  connectAuthEmulator(auth, authEmulatorUrl, { disableWarnings: true })
  connectFirestoreEmulator(db, firestoreEmulatorHost, firestoreEmulatorPort)
}

export function getFirebaseAuth(): Auth {
  const app = getFirebaseApp()
  const auth = getAuth(app)
  if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true') {
    const db = getFirestore(app)
    connectEmulatorsIfEnabled(auth, db)
  }
  return auth
}

export function getFirebaseDb(): Firestore {
  const app = getFirebaseApp()
  const db = getFirestore(app)
  if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true') {
    const auth = getAuth(app)
    connectEmulatorsIfEnabled(auth, db)
  }
  return db
}
