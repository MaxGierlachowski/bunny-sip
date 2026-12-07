import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const env = process.env
const port = Number(env.PORT ?? 8787)
const app = await createApp(openDb(), {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.PUBLIC_URL ?? `http://localhost:${port}`,
  origins: env.TRUSTED_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY === 'true',
})

serve({ fetch: app.fetch, port }, () => console.log(`Bunny Sip API on :${port}`))
