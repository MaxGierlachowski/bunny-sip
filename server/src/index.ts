import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { openDb, purgeExpired } from './db.ts'
import { pushSenderFromEnv } from './push.ts'

const env = process.env
const port = Number(env.PORT ?? 8787)
const publicUrl = env.PUBLIC_URL ?? `http://localhost:${port}`
if (env.NODE_ENV === 'production' && !publicUrl.startsWith('https://')) {
  console.warn(`PUBLIC_URL is ${publicUrl}: use the public https:// address in production (secure cookies, trusted origin).`)
}

const db = openDb()
const app = await createApp(db, {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: publicUrl,
  origins: env.TRUSTED_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY === 'true',
  push: pushSenderFromEnv(env.FIREBASE_SERVICE_ACCOUNT),
  store: { webhookSecret: env.REVENUECAT_WEBHOOK_SECRET || undefined, apiKey: env.REVENUECAT_API_KEY || undefined },
})

purgeExpired(db)
setInterval(() => purgeExpired(db), 60 * 60_000).unref()

serve({ fetch: app.fetch, port }, () => console.log(`Bunny Sip API on :${port}`))
