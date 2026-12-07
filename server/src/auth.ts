import { randomBytes } from 'node:crypto'
import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { bearer, deviceAuthorization } from 'better-auth/plugins'
import type { Db } from './db.ts'

export const WEAR_CLIENT_ID = 'bunny-sip-wear'
/** Sessions created by the watch pairing (device authorization) carry this in `session.client`. */
export const WATCH_CLIENT = 'watch'
export const APP_ORIGINS = ['bunnysip://']
/** Expo dev server and the e2e web build. Not trusted in production (Better Auth: no localhost there). */
export const DEV_ORIGINS = ['http://localhost:8081', 'http://localhost:4173', 'http://127.0.0.1:4173']
/** Header our own middleware sets to the real client address (never trusted from the client). */
export const CLIENT_IP_HEADER = 'x-bunny-client-ip'

const production = () => process.env.NODE_ENV === 'production'

export type AuthOptions = {
  secret?: string
  baseURL?: string
  /** Extra trusted origins (web deployments), on top of APP_ORIGINS (and DEV_ORIGINS outside production). */
  origins?: string[]
}

/** Origins allowed for CORS and by Better Auth's origin (CSRF) check. */
export function trustedOrigins(extra: string[] = []) {
  return [...APP_ORIGINS, ...(production() ? [] : DEV_ORIGINS), ...extra]
}

export function resolveSecret(secret: string | undefined) {
  if (production()) {
    if (!secret) throw new Error('BETTER_AUTH_SECRET is required in production')
    if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters (openssl rand -hex 32)')
    return secret
  }
  if (secret) return secret
  console.warn('BETTER_AUTH_SECRET is not set, using a random secret. Sessions end when the server restarts.')
  return randomBytes(32).toString('hex')
}

export function createAuth(db: Db, options: AuthOptions = {}) {
  return betterAuth({
    database: db,
    secret: resolveSecret(options.secret),
    baseURL: options.baseURL ?? 'http://localhost:8787',
    trustedOrigins: trustedOrigins(options.origins),
    // Sliding 90 day sessions: phone and watch stay signed in while they are used.
    session: {
      expiresIn: 60 * 60 * 24 * 90,
      updateAge: 60 * 60 * 24,
      additionalFields: { client: { type: 'string', required: false, input: false } },
    },
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
      // Every code is a row until it is polled or purged: a watch needs one per pairing attempt.
      customRules: { '/device/code': { window: 60, max: 10 } },
    },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    telemetry: { enabled: false },
    databaseHooks: {
      session: {
        create: {
          // Watch tokens get a narrower scope (see app.ts): sync, sign out, nothing else.
          before: async (session, ctx) => (ctx?.path === '/device/token' ? { data: { ...session, client: WATCH_CLIENT } } : undefined),
        },
      },
    },
    plugins: [
      bearer(),
      expo(),
      deviceAuthorization({
        verificationUri: 'bunnysip://connect-watch',
        expiresIn: '10m',
        interval: '5s',
        validateClient: (clientId) => clientId === WEAR_CLIENT_ID,
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>

/** Creates or updates the Better Auth tables, so a fresh volume just works. */
export async function migrateAuth(auth: Auth) {
  const { runMigrations } = await getMigrations(auth.options)
  await runMigrations()
}
