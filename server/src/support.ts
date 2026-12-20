import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Context, Hono } from 'hono'
import * as z from 'zod'
import type { SupportMessage } from '../../shared/types.ts'
import type { Env } from './app.ts'
import type { Db } from './db.ts'
import { background, type PushSender } from './push.ts'
import { Limiter, tooMany } from './security.ts'

/**
 * Support chat through a self-hosted Chatwoot (API inbox with identity validation). The app never talks to Chatwoot:
 * it sends a random device id per install (X-Support-Device) and this server proxies the Chatwoot client API, signs the
 * contact identifier with the inbox HMAC token and turns agent replies (account webhook) into pushes.
 */
export type SupportOptions = {
  /** Chatwoot base URL, e.g. https://bunny-sip-support.hosting.home.mxgi.io */
  url?: string
  /** Inbox identifier of the API inbox. */
  inbox?: string
  /** HMAC token of the API inbox (identity validation). */
  hmacToken?: string
  /** Secret path segment of the webhook URL. */
  webhookSecret?: string
  fetch?: typeof fetch
}

type ChatwootMessage = { id: number; content: string | null; message_type: number; created_at: number; private?: boolean; sender?: { available_name?: string; name?: string } }
type ChatwootConversation = { id: number; status: string }

const deviceHeader = z.string().uuid()
const deviceSchema = z.object({ pushToken: z.string().min(1).max(4096).nullable(), name: z.string().max(100).optional() })
const messageSchema = z.object({ text: z.string().trim().min(1).max(4000), email: z.string().email().max(200).optional() })

const INCOMING = 0
const OUTGOING = 1

export function supportRoutes(app: Hono<Env>, db: Db, push: PushSender, options: SupportOptions) {
  const { url, inbox, hmacToken, webhookSecret } = options
  const fetchFn = options.fetch ?? fetch
  const enabled = Boolean(url && inbox && hmacToken)
  const calls = new Limiter(60, 60_000)

  const base = `${url}/public/api/v1/inboxes/${inbox}`

  async function chatwoot<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const res = await fetchFn(`${base}${path}`, {
      method: init.method ?? 'GET',
      headers: { 'content-type': 'application/json' },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`Chatwoot ${init.method ?? 'GET'} ${path.split('/')[1]} failed: ${res.status}`)
    return (await res.json()) as T
  }

  const sign = (identifier: string) => createHmac('sha256', hmacToken ?? '').update(identifier).digest('hex')

  /** The Chatwoot contact (source id) of a device, created on first use. */
  async function contactOf(device: string, name?: string) {
    const row = db.prepare('SELECT source_id FROM support_devices WHERE device_id = ?').get(device) as { source_id: string | null } | undefined
    if (row?.source_id) return row.source_id
    const contact = await chatwoot<{ source_id: string }>('/contacts', {
      method: 'POST',
      body: { identifier: device, identifier_hash: sign(device), name: name || 'Bunny Sip Nutzer' },
    })
    db.prepare(`INSERT INTO support_devices (device_id, source_id, updated_at) VALUES (?, ?, ?)
                ON CONFLICT (device_id) DO UPDATE SET source_id = excluded.source_id, updated_at = excluded.updated_at`)
      .run(device, contact.source_id, new Date().toISOString())
    return contact.source_id
  }

  async function messages(source: string): Promise<SupportMessage[]> {
    const conversations = await chatwoot<ChatwootConversation[]>(`/contacts/${source}/conversations`)
    const lists = await Promise.all(conversations.map((c) => chatwoot<ChatwootMessage[]>(`/contacts/${source}/conversations/${c.id}/messages`)))
    return lists
      .flat()
      .filter((m) => !m.private && m.content && (m.message_type === INCOMING || m.message_type === OUTGOING))
      .map((m) => ({
        id: m.id,
        text: m.content ?? '',
        fromTeam: m.message_type === OUTGOING,
        author: m.message_type === OUTGOING ? (m.sender?.available_name ?? m.sender?.name ?? null) : null,
        at: m.created_at * 1000,
      }))
      .sort((a, b) => a.at - b.at || a.id - b.id)
  }

  /** The device id from the header, null when missing or malformed. */
  function deviceOf(c: Context<Env>) {
    const parsed = deviceHeader.safeParse(c.req.header('x-support-device'))
    if (!parsed.success) return null
    return parsed.data
  }

  app.use('/api/support/*', async (c, next) => {
    if (c.req.path.startsWith('/api/support/chatwoot/')) return next()
    if (!enabled) return c.json({ error: 'Support is not set up on this server' }, 503)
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
    return c.json({ messages: await messages(source) })
  })

  app.post('/api/support/messages', async (c) => {
    const body = messageSchema.safeParse(await c.req.json().catch(() => undefined))
    if (!body.success) return c.json({ error: 'Invalid message' }, 400)
    const device = deviceOf(c) as string
    const source = await contactOf(device)
    if (body.data.email) {
      await chatwoot(`/contacts/${source}`, { method: 'PATCH', body: { email: body.data.email, identifier: device, identifier_hash: sign(device) } })
    }
    const conversations = await chatwoot<ChatwootConversation[]>(`/contacts/${source}/conversations`)
    const open = conversations.filter((conv) => conv.status !== 'resolved').sort((a, b) => b.id - a.id)[0]
    const conversation = open ?? (await chatwoot<ChatwootConversation>(`/contacts/${source}/conversations`, { method: 'POST', body: {} }))
    await chatwoot(`/contacts/${source}/conversations/${conversation.id}/messages`, { method: 'POST', body: { content: body.data.text } })
    return c.json({ messages: await messages(source) })
  })

  /** Chatwoot account webhook: an agent's public reply becomes a push to that device. */
  app.post('/api/support/chatwoot/:secret', async (c) => {
    const secret = Buffer.from(c.req.param('secret'))
    const expected = Buffer.from(webhookSecret ?? '')
    if (!webhookSecret || secret.length !== expected.length || !timingSafeEqual(secret, expected)) return c.json({ error: 'Not found' }, 404)
    const event = (await c.req.json().catch(() => null)) as WebhookEvent | null
    if (event?.event !== 'message_created' || event.message_type !== 'outgoing' || event.private || !event.content) return c.json({ ok: true })
    const contact = event.conversation?.meta?.sender
    const row = db
      .prepare('SELECT push_token FROM support_devices WHERE device_id = ? OR source_id = ?')
      .get(contact?.identifier ?? '', event.conversation?.contact_inbox?.source_id ?? '') as { push_token: string | null } | undefined
    if (row?.push_token) {
      const body = event.content.length > 140 ? `${event.content.slice(0, 139)}…` : event.content
      const title = event.sender?.available_name ?? event.sender?.name ?? 'Bunny Sip'
      background(push.send(row.push_token, { title, body, data: { kind: 'support' }, channel: 'support' }))
    }
    return c.json({ ok: true })
  })
}

type WebhookEvent = {
  event?: string
  message_type?: string
  private?: boolean
  content?: string | null
  sender?: { name?: string; available_name?: string }
  conversation?: { meta?: { sender?: { identifier?: string | null } }; contact_inbox?: { source_id?: string } }
}
