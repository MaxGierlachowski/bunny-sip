import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { pushesSettled } from '../src/push.ts'
import { fakePush, testApp } from './helpers.ts'

const HMAC = 'inbox-hmac-token'
const SECRET = 'webhook-secret'

/** A tiny in-memory Chatwoot client API: contacts, conversations and messages. */
function fakeChatwoot() {
  const contacts = new Map<string, { identifier: string; email?: string; custom_attributes?: Record<string, string> }>()
  const conversations: { id: number; source: string; status: string; messages: object[] }[] = []
  const calls: string[] = []
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const path = url.pathname.replace('/public/api/v1/inboxes/inbox-1', '')
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    calls.push(`${method} ${path}`)
    const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 })
    let m: RegExpMatchArray | null
    if (method === 'POST' && path === '/contacts') {
      if (body.identifier_hash !== createHmac('sha256', HMAC).update(body.identifier).digest('hex')) return new Response('{}', { status: 500 })
      const source = randomUUID()
      contacts.set(source, { identifier: body.identifier })
      return json({ source_id: source })
    }
    if ((m = path.match(/^\/contacts\/([^/]+)$/)) && method === 'PATCH') {
      Object.assign(contacts.get(m[1])!, body)
      return json({})
    }
    if ((m = path.match(/^\/contacts\/([^/]+)\/conversations$/))) {
      if (method === 'GET') return json(conversations.filter((c) => c.source === m![1]))
      const conversation = { id: conversations.length + 1, source: m[1], status: 'open', messages: [] }
      conversations.push(conversation)
      return json(conversation)
    }
    if ((m = path.match(/^\/contacts\/[^/]+\/conversations\/(\d+)\/messages$/))) {
      const conversation = conversations.find((c) => c.id === Number(m![1]))!
      if (method === 'GET') return json(conversation.messages)
      conversation.messages.push({ id: Date.now() + conversation.messages.length, content: body.content, message_type: 0, created_at: 100 })
      return json({})
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  return { fetchFn, contacts, conversations, calls }
}

async function supportApp() {
  const chatwoot = fakeChatwoot()
  const push = fakePush()
  const { app, db } = await testApp({
    push: push.sender,
    support: { url: 'https://chat.example', inbox: 'inbox-1', hmacToken: HMAC, webhookSecret: SECRET, fetch: chatwoot.fetchFn },
  })
  const device = randomUUID()
  const send = (method: string, path: string, body?: unknown) =>
    app.request(path, { method, headers: { 'content-type': 'application/json', 'x-support-device': device }, body: body ? JSON.stringify(body) : undefined })
  return { app, db, chatwoot, push, device, send }
}

test('support answers 503 when Chatwoot is not configured', async () => {
  const { app } = await testApp()
  const res = await app.request('/api/support/messages', { headers: { 'x-support-device': randomUUID() } })
  assert.equal(res.status, 503)
})

test('status is ok once Chatwoot is configured and creates no contact', async () => {
  const { send, chatwoot } = await supportApp()
  assert.equal((await send('GET', '/api/support/status')).status, 200)
  assert.equal(chatwoot.calls.length, 0)
})

test('support needs a device id', async () => {
  const { app } = await supportApp()
  assert.equal((await app.request('/api/support/messages')).status, 400)
  assert.equal((await app.request('/api/support/messages', { headers: { 'x-support-device': 'nope' } })).status, 400)
})

test('a message creates a signed contact and a conversation, the next one reuses it', async () => {
  const { send, chatwoot } = await supportApp()
  let res = await send('POST', '/api/support/messages', { text: 'Hallo Team', email: 'lena@example.com' })
  assert.equal(res.status, 200)
  res = await send('POST', '/api/support/messages', { text: 'Noch eine Frage' })
  const { messages } = (await res.json()) as { messages: { text: string; fromTeam: boolean }[] }
  assert.deepEqual(messages.map((m) => m.text), ['Hallo Team', 'Noch eine Frage'])
  assert.equal(messages[0].fromTeam, false)
  assert.equal(chatwoot.contacts.size, 1)
  assert.equal(chatwoot.conversations.length, 1)
  // Never the real e-mail field: Chatwoot joins contacts by it, and nobody checked that the address is theirs.
  const [contact] = chatwoot.contacts.values()
  assert.equal(contact.email, undefined)
  assert.deepEqual(contact.custom_attributes, { contact_email: 'lena@example.com' })
})

test('a resolved conversation starts a new one', async () => {
  const { send, chatwoot } = await supportApp()
  await send('POST', '/api/support/messages', { text: 'Erste' })
  chatwoot.conversations[0].status = 'resolved'
  await send('POST', '/api/support/messages', { text: 'Zweite' })
  assert.equal(chatwoot.conversations.length, 2)
})

test('empty messages are refused', async () => {
  const { send } = await supportApp()
  assert.equal((await send('POST', '/api/support/messages', { text: '   ' })).status, 400)
})

test('an agent reply pushes to the device, other events do not', async () => {
  const { app, send, push, device } = await supportApp()
  await send('POST', '/api/support/device', { pushToken: 'token-1' })
  const hook = (body: object, secret = SECRET) =>
    app.request(`/api/support/chatwoot/${secret}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const reply = { event: 'message_created', message_type: 'outgoing', content: 'Schau mal in den Einstellungen', sender: { available_name: 'Diana' }, conversation: { meta: { sender: { identifier: device } } } }
  assert.equal((await hook(reply, 'wrong')).status, 404)
  await hook({ ...reply, private: true })
  await hook({ ...reply, message_type: 'incoming' })
  assert.equal((await hook(reply)).status, 200)
  await pushesSettled()
  assert.equal(push.sent.length, 1)
  assert.equal(push.sent[0].token, 'token-1')
  assert.deepEqual(push.sent[0].message, { title: 'Diana', body: 'Schau mal in den Einstellungen', data: { kind: 'support' }, channel: 'support' })
})
