import { getConnInfo } from '@hono/node-server/conninfo'
import { Hono, type Context, type Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { CLIENT_IP_HEADER, WATCH_CLIENT, createAuth, migrateAuth, trustedOrigins, type AuthOptions } from './auth.ts'
import type { Db } from './db.ts'
import { announceActivity, friendRoutes } from './friends.ts'
import { noPush, type PushSender } from './push.ts'
import { Limiter, clientIp, tooMany } from '@mxgi/app-kit/server'
import { storeRoutes, type StoreOptions } from './store.ts'
import { supportRoutes, type SupportOptions } from './support.ts'
import { EntryLimitError, deleteUserData, sync, syncRequestSchema } from './sync.ts'

export type AppOptions = AuthOptions & {
  /** Behind a reverse proxy (Traefik in Dokploy): take the client address from X-Real-IP / X-Forwarded-For. */
  trustProxy?: boolean
  log?: boolean
  /** Push notifications to friends (FCM in production, a recorder in tests); off when missing. */
  push?: PushSender
  /** RevenueCat webhook secret and REST key; the webhook answers 503 without a secret. */
  store?: StoreOptions
  /** Chatwoot support chat; the routes answer 503 without it. */
  support?: SupportOptions
}

export type Env = { Variables: { userId: string; client: string | null } }

/** Auth routes a watch token may use. Everything else (approving other devices, profile, sessions) needs the phone. */
const WATCH_AUTH_PATHS = new Set(['/api/auth/sign-out', '/api/auth/get-session'])

function peerAddress(c: Context) {
  try {
    return getConnInfo(c).remote.address ?? '127.0.0.1'
  } catch {
    return '127.0.0.1' // app.request() in tests has no socket
  }
}

const tooLarge = (c: Context) => c.json({ error: 'Request too large' }, 413)

export async function createApp(db: Db, options: AppOptions = {}) {
  const auth = createAuth(db, options)
  await migrateAuth(auth)
  const authContext = await auth.$context
  const push = options.push ?? noPush
  // Per account brake on password guessing from many addresses (Better Auth limits per address only).
  const signInFailures = new Limiter(10, 15 * 60_000)
  // Per account limit for the API routes (Better Auth's limiter only covers /api/auth/*).
  const apiCalls = new Limiter(120, 60_000)

  const app = new Hono<Env>()
  if (options.log !== false) app.use(logger())
  app.use(secureHeaders())
  app.use(
    '/api/*',
    cors({
      origin: trustedOrigins(options.origins),
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization', 'expo-origin', 'x-support-device'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['set-auth-token', 'X-Retry-After'],
      maxAge: 600,
    }),
  )

  app.get('/api/health', (c) => c.json({ ok: true, db: db.isOpen }))

  app.use('/api/auth/*', bodyLimit({ maxSize: 16 * 1024, onError: tooLarge }))

  app.post('/api/auth/sign-in/email', async (c, next) => {
    const body = await c.req.raw.clone().json().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const wait = signInFailures.retryAfter(email)
    if (wait) return tooMany(c, wait)
    await next()
    if (c.res.status === 401) signInFailures.hit(email)
    else if (c.res.ok) signInFailures.reset(email)
  })

  app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
    if (c.req.header('authorization') && !WATCH_AUTH_PATHS.has(c.req.path)) {
      const session = await auth.api.getSession({ headers: c.req.raw.headers })
      if (session?.session.client === WATCH_CLIENT) return c.json({ error: 'Not allowed for a watch' }, 403)
    }
    const headers = new Headers(c.req.raw.headers)
    headers.set(CLIENT_IP_HEADER, clientIp(peerAddress(c), c.req.raw.headers, options.trustProxy ?? false))
    return auth.handler(new Request(c.req.raw, { headers }))
  })

  const requireUser = async (c: Context<Env>, next: Next) => {
    // Cookie sessions from a browser: the same origin (CSRF) check Better Auth does on its own routes.
    if (c.req.method !== 'GET' && !c.req.header('authorization') && c.req.header('cookie')) {
      const origin = c.req.header('origin') ?? c.req.header('expo-origin')
      if (!origin || !authContext.isTrustedOrigin(origin)) throw new HTTPException(403, { message: 'Invalid origin' })
    }
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) throw new HTTPException(401, { message: 'Unauthorized' })
    const wait = apiCalls.retryAfter(session.user.id)
    if (wait) return tooMany(c, wait)
    apiCalls.hit(session.user.id)
    c.set('userId', session.user.id)
    c.set('client', session.session.client ?? null)
    await next()
  }

  /** Signed in on the phone: watch tokens may only sync. */
  const requirePhone = (c: Context<Env>, next: Next) =>
    requireUser(c, async () => {
      if (c.get('client') === WATCH_CLIENT) throw new HTTPException(403, { message: 'Not allowed for a watch' })
      await next()
    })

  app.post('/api/sync', bodyLimit({ maxSize: 1024 * 1024, onError: tooLarge }), requireUser, async (c) => {
    const body = await c.req.json().catch(() => undefined)
    const parsed = syncRequestSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Invalid sync request', issues: parsed.error.issues.slice(0, 10) }, 400)
    let result
    try {
      result = sync(db, c.get('userId'), parsed.data)
    } catch (error) {
      if (error instanceof EntryLimitError) return c.json({ error: error.message }, 413)
      throw error
    }
    try {
      announceActivity(db, push, c.get('userId'), result.activity)
    } catch (error) {
      console.error('friend push failed', error) // never fails the sync
    }
    return c.json(result.response)
  })

  app.use('/api/friends/*', bodyLimit({ maxSize: 16 * 1024, onError: tooLarge }))
  app.use('/api/push/*', bodyLimit({ maxSize: 16 * 1024, onError: tooLarge }))
  friendRoutes(app, db, push, requirePhone)

  app.use('/api/store/*', bodyLimit({ maxSize: 64 * 1024, onError: tooLarge }))
  app.use('/api/shop/*', bodyLimit({ maxSize: 16 * 1024, onError: tooLarge }))
  storeRoutes(app, db, options.store ?? {}, requireUser, requirePhone)

  app.use('/api/support/*', bodyLimit({ maxSize: 64 * 1024, onError: tooLarge }))
  supportRoutes(app, db, push, options.support ?? {})

  app.get('/api/me', requireUser, async (c) => {
    const user = db.prepare('SELECT id, email, name FROM "user" WHERE id = ?').get(c.get('userId'))
    return c.json(user)
  })

  app.delete('/api/me', requireUser, async (c) => {
    if (c.get('client') === WATCH_CLIENT) return c.json({ error: 'Not allowed for a watch' }, 403)
    const userId = c.get('userId')
    deleteUserData(db, userId)
    db.prepare('DELETE FROM "deviceCode" WHERE "userId" = ?').run(userId)
    await authContext.internalAdapter.deleteUser(userId)
    return c.json({ ok: true })
  })

  app.notFound((c) => c.json({ error: 'Not found' }, 404))
  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
    console.error(error)
    return c.json({ error: 'Internal server error' }, 500)
  })

  return app
}
