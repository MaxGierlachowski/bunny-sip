import { randomBytes } from 'node:crypto'
import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { bearer, deviceAuthorization } from 'better-auth/plugins'
import type { Db } from './db.ts'

export const WEAR_CLIENT_ID = 'bunny-sip-wear'
export const APP_ORIGINS = ['bunnysip://', 'http://localhost:8081', 'http://localhost:4173', 'http://127.0.0.1:4173']
/** Header our own middleware sets to the real client address (never trusted from the client). */
export const CLIENT_IP_HEADER = 'x-bunny-client-ip'

export type AuthOptions = {
  secret?: string
  baseURL?: string
  /** Extra trusted origins (web deployments), on top of APP_ORIGINS. */
  origins?: string[]
}

function resolveSecret(secret: string | undefined) {
  if (secret) return secret
  if (process.env.NODE_ENV === 'production') throw new Error('BETTER_AUTH_SECRET is required in production')
  console.warn('BETTER_AUTH_SECRET is not set, using a random secret. Sessions end when the server restarts.')
  return randomBytes(32).toString('hex')
}

export function createAuth(db: Db, options: AuthOptions = {}) {
  return betterAuth({
    database: db,
    secret: resolveSecret(options.secret),
    baseURL: options.baseURL ?? 'http://localhost:8787',
    trustedOrigins: [...APP_ORIGINS, ...(options.origins ?? [])],
    // Sliding 90 day sessions: phone and watch stay signed in while they are used.
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 100 },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    telemetry: { enabled: false },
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
