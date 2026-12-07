import { getRandomValues } from 'expo-crypto'

// Hermes has no Web Crypto; shared/sync.ts needs crypto.getRandomValues for UUID v7 ids.
if (!globalThis.crypto?.getRandomValues) {
  Object.assign(globalThis, { crypto: { ...globalThis.crypto, getRandomValues } })
}
