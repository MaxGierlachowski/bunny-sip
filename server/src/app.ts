import { getConnInfo } from '@hono/node-server/conninfo'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { APP_ORIGINS, CLIENT_IP_HEADER, createAuth, migrateAuth, type AuthOptions } from './auth.ts'
import type { Db } from './db.ts'
import { deleteUserData, sync, syncRequestSchema } from './sync.ts'

export type AppOptions = AuthOptions & {
  /** Behind a reverse proxy (Traefik in Dokploy): take the client address from X-Real-IP / X-Forwarded-For. */
  trustProxy?: boolean
  log?: boolean
}

type Env = { Variables: { userId: string } }

/** The client address used for rate limits. Proxy headers only count when we sit behind a trusted proxy. */
function clientIp(c: Context, trustProxy: boolean) {
  if (trustProxy) {
    const ip = c.req.header('x-real-ip') ?? c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()
    if (ip) return ip
  }
  try {
    return getConnInfo(c).remote.address ?? '127.0.0.1'
  } catch {
    return '127.0.0.1' // app.request() in tests has no socket
  }
}

export async function createApp(db: Db, options: AppOptions = {}) {
  const auth = createAuth(db, options)
  await migrateAuth(auth)

  const app = new Hono<Env>()
  if (options.log !== false) app.use(logger())
  app.use(secureHeaders())
  app.use(
    '/api/*',
    cors({
      origin: [...APP_ORIGINS, ...(options.origins ?? [])],
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization', 'expo-origin'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['set-auth-token', 'X-Retry-After'],
      maxAge: 600,
    }),
  )

  app.get('/api/health', (c) => c.json({ ok: true, db: db.isOpen }))

  app.on(['GET', 'POST'], '/api/auth/*', (c) => {
    const headers = new Headers(c.req.raw.headers)
    headers.set(CLIENT_IP_HEADER, clientIp(c, options.trustProxy ?? false))
    return auth.handler(new Request(c.req.raw, { headers }))
  })

  const requireUser = async (c: Context<Env>, next: () => Promise<void>) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) throw new HTTPException(401, { message: 'Unauthorized' })
    c.set('userId', session.user.id)
    await next()
  }

  app.post('/api/sync', bodyLimit({ maxSize: 1024 * 1024, onError: (c) => c.json({ error: 'Request too large' }, 413) }), requireUser, async (c) => {
    const body = await c.req.json().catch(() => undefined)
    const parsed = syncRequestSchema.safeParse(body)
    if (!parsed.success) return c.json({ error: 'Invalid sync request', issues: parsed.error.issues.slice(0, 10) }, 400)
    return c.json(sync(db, c.get('userId'), parsed.data))
  })

  app.get('/api/me', requireUser, async (c) => {
    const user = db.prepare('SELECT id, email, name FROM "user" WHERE id = ?').get(c.get('userId'))
    return c.json(user)
  })

  app.delete('/api/me', requireUser, async (c) => {
    const userId = c.get('userId')
    deleteUserData(db, userId)
    db.prepare('DELETE FROM "deviceCode" WHERE "userId" = ?').run(userId)
    const ctx = await auth.$context
    await ctx.internalAdapter.deleteUser(userId)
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
