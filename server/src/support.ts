import { createSupport, preview, readReply, secretMatches, type SupportConfig } from '@mxgi/app-kit/server'
import type { Context, Hono } from 'hono'
import * as z from 'zod'
import type { Env } from './app.ts'
import type { Db } from './db.ts'
import { background, type PushSender } from './push.ts'
import { Limiter, tooMany } from './security.ts'

/**
 * Support chat through a self-hosted Chatwoot (API inbox with identity validation). The app never talks to Chatwoot:
 * it sends a random device id per install (X-Support-Device) and this server proxies the Chatwoot client API, signs the
 * contact identifier with the inbox HMAC token and turns agent replies (account webhook) into pushes.
 */
export type SupportOptions = SupportConfig & {
  /** Secret path segment of the webhook URL. */
  webhookSecret?: string
}

const deviceHeader = z.string().uuid()
const deviceSchema = z.object({ pushToken: z.string().min(1).max(4096).nullable(), name: z.string().max(100).optional() })
const messageSchema = z.object({ text: z.string().trim().min(1).max(4000), email: z.string().email().max(200).optional() })

export function supportRoutes(app: Hono<Env>, db: Db, push: PushSender, options: SupportOptions) {
  const { webhookSecret } = options
  const support = createSupport(options)
  const calls = new Limiter(60, 60_000)

  /** Only used behind the middleware below, which answers 503 without Chatwoot. */
  const chat = () => support!

  /** The Chatwoot contact (source id) of a device, created on first use. */
  async function contactOf(device: string, name?: string) {
    const row = db.prepare('SELECT source_id FROM support_devices WHERE device_id = ?').get(device) as { source_id: string | null } | undefined
    if (row?.source_id) return row.source_id
    const source = await chat().createContact({ identifier: device, name: name || 'Bunny Sip Nutzer' })
    db.prepare(`INSERT INTO support_devices (device_id, source_id, updated_at) VALUES (?, ?, ?)
                ON CONFLICT (device_id) DO UPDATE SET source_id = excluded.source_id, updated_at = excluded.updated_at`)
      .run(device, source, new Date().toISOString())
    return source
  }

  /** The device id from the header, null when missing or malformed. */
  function deviceOf(c: Context<Env>) {
    const parsed = deviceHeader.safeParse(c.req.header('x-support-device'))
    if (!parsed.success) return null
    return parsed.data
  }

  app.use('/api/support/*', async (c, next) => {
    if (c.req.path.startsWith('/api/support/chatwoot/')) return next()
    if (!support) return c.json({ error: 'Support is not set up on this server' }, 503)
    const device = deviceOf(c)
    if (!device) return c.json({ error: 'Missing device' }, 400)
    const wait = calls.retryAfter(device)
    if (wait) return tooMany(c, wait)
    calls.hit(device)
    await next()
  })

  /** Lets the app hide the support rows on servers without Chatwoot (the middleware answers 503 there). */
  app.get('/api/support/status', (c) => c.json({ ok: true }))

  app.post('/api/support/device', async (c) => {
    const body = deviceSchema.safeParse(await c.req.json().catch(() => undefined))
    if (!body.success) return c.json({ error: 'Invalid request' }, 400)
    const device = deviceOf(c) as string
    await contactOf(device, body.data.name)
    db.prepare('UPDATE support_devices SET push_token = ?, updated_at = ? WHERE device_id = ?').run(body.data.pushToken, new Date().toISOString(), device)
    return c.json({ ok: true })
  })

  app.get('/api/support/messages', async (c) => {
    const source = await contactOf(deviceOf(c) as string)
    return c.json({ messages: await chat().messages(source) })
  })

  app.post('/api/support/messages', async (c) => {
    const body = messageSchema.safeParse(await c.req.json().catch(() => undefined))
    if (!body.success) return c.json({ error: 'Invalid message' }, 400)
    const device = deviceOf(c) as string
    const source = await contactOf(device)
    // Typed in and never verified, so it only becomes an attribute: Chatwoot joins contacts by their real e-mail field,
    // which would open the conversation of whoever owns that address.
    if (body.data.email) await chat().setAttributes(source, { contact_email: body.data.email }, device)
    await chat().send(source, body.data.text)
    return c.json({ messages: await chat().messages(source) })
  })

  /** Chatwoot account webhook: an agent's public reply becomes a push to that device. */
  app.post('/api/support/chatwoot/:secret', async (c) => {
    if (!secretMatches(c.req.param('secret'), webhookSecret)) return c.json({ error: 'Not found' }, 404)
    const reply = readReply(await c.req.json().catch(() => null))
    if (!reply) return c.json({ ok: true })
    const row = db
      .prepare('SELECT push_token FROM support_devices WHERE device_id = ? OR source_id = ?')
      .get(reply.identifier ?? '', reply.sourceId ?? '') as { push_token: string | null } | undefined
    if (row?.push_token) {
      background(push.send(row.push_token, { title: reply.author ?? 'Bunny Sip', body: preview(reply.text), data: { kind: 'support' }, channel: 'support' }))
    }
    return c.json({ ok: true })
  })
}
