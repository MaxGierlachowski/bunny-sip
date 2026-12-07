import assert from 'node:assert/strict'
import { mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'
import { DEV_ORIGINS, resolveSecret, trustedOrigins } from '../src/auth.ts'
import { openDb, purgeExpired } from '../src/db.ts'
import { clientIp, isPrivateAddress, Limiter } from '../src/security.ts'
import { MAX_ENTRIES_PER_USER } from '../src/sync.ts'
import { entry, get, post, signUp, syncAs, testApp, type App } from './helpers.ts'

const SECRET = 'test-secret-that-is-long-enough-1234567890'
const headers = (h: Record<string, string>) => new Headers(h)

/** A request as if it came over a socket from `peer` (app.request() alone has no socket). */
function from(app: App, peer: string, path: string, body: unknown, extra: Record<string, string> = {}) {
  const init = { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) }
  return app.request(path, init, { incoming: { socket: { remoteAddress: peer } } })
}

function withEnv<T>(name: string, value: string, fn: () => T): T {
  const old = process.env[name]
  process.env[name] = value
  try {
    return fn()
  } finally {
    if (old === undefined) delete process.env[name]
    else process.env[name] = old
  }
}

async function pairWatch(app: App, phoneToken: string) {
  const code = (await (await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })).json()) as { device_code: string; user_code: string }
  await get(app, `/api/auth/device?user_code=${code.user_code}`, phoneToken)
  await post(app, '/api/auth/device/approve', { userCode: code.user_code }, phoneToken)
  const res = await post(app, '/api/auth/device/token', {
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    device_code: code.device_code,
    client_id: 'bunny-sip-wear',
  })
  return ((await res.json()) as { access_token: string }).access_token
}

test('private addresses', () => {
  for (const ip of ['10.0.1.2', '172.18.0.5', '192.168.1.1', '127.0.0.1', '::1', '::ffff:10.0.0.3', 'fd00::1']) assert.ok(isPrivateAddress(ip), ip)
  for (const ip of ['203.0.113.5', '172.32.0.1', '2001:db8::1', '::ffff:8.8.8.8', 'garbage', '']) assert.ok(!isPrivateAddress(ip), ip)
})

test('proxy headers only count with TRUST_PROXY and a proxy on a private network', () => {
  const spoofed = headers({ 'x-real-ip': '198.51.100.7', 'x-forwarded-for': '1.1.1.1, 198.51.100.8' })
  assert.equal(clientIp('172.18.0.2', spoofed, true), '198.51.100.7')
  assert.equal(clientIp('172.18.0.2', headers({ 'x-forwarded-for': '1.1.1.1, 198.51.100.8' }), true), '198.51.100.8', 'last hop, not the client supplied one')
  assert.equal(clientIp('203.0.113.5', spoofed, true), '203.0.113.5', 'port exposed directly: ignore the headers')
  assert.equal(clientIp('172.18.0.2', spoofed, false), '172.18.0.2')
  assert.equal(clientIp('172.18.0.2', headers({ 'x-real-ip': 'not-an-ip' }), true), '172.18.0.2')
})

test('a directly exposed port cannot dodge the sign in limit with X-Real-IP', async () => {
  const app = await createApp(openDb(':memory:'), { secret: SECRET, log: false, trustProxy: true })
  const { email } = await signUp(app)
  const statuses = []
  for (let i = 0; i < 4; i++) {
    const res = await from(app, '203.0.113.5', '/api/auth/sign-in/email', { email, password: 'wrong-password' }, { 'x-real-ip': `198.51.100.${i}` })
    statuses.push(res.status)
  }
  assert.deepEqual(statuses, [401, 401, 401, 429])
})

test('an account is locked for a while after 10 failed sign ins, even from many addresses', async () => {
  const app = await createApp(openDb(':memory:'), { secret: SECRET, log: false, trustProxy: true })
  const { email, password } = await signUp(app)
  const attempt = (i: number, pw: string) => from(app, '172.18.0.2', '/api/auth/sign-in/email', { email: email.toUpperCase(), password: pw }, { 'x-real-ip': `198.51.100.${i}` })
  for (let i = 0; i < 10; i++) assert.equal((await attempt(i, 'wrong-password')).status, 401)
  const locked = await attempt(10, password)
  assert.equal(locked.status, 429)
  assert.ok(Number(locked.headers.get('x-retry-after')) > 0)
  // Other accounts are not affected.
  const other = await signUp(app)
  assert.equal((await from(app, '172.18.0.2', '/api/auth/sign-in/email', { email: other.email, password: other.password }, { 'x-real-ip': '198.51.100.99' })).status, 200)
})

test('limiter: counts per key, resets after the window', () => {
  const limiter = new Limiter(2, 1000)
  limiter.hit('a', 0)
  assert.equal(limiter.retryAfter('a', 10), 0)
  limiter.hit('a', 10)
  assert.equal(limiter.retryAfter('a', 10), 1)
  assert.equal(limiter.retryAfter('b', 10), 0)
  assert.equal(limiter.retryAfter('a', 1000), 0)
  limiter.reset('a')
  assert.equal(limiter.retryAfter('a', 20), 0)
})

test('API routes are rate limited per account', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  for (let i = 0; i < 120; i++) assert.equal((await get(app, '/api/me', token)).status, 200)
  const limited = await get(app, '/api/me', token)
  assert.equal(limited.status, 429)
  assert.ok(limited.headers.get('x-retry-after'))
  assert.equal((await get(app, '/api/me', (await signUp(app)).token)).status, 200)
})

test('watch tokens can sync and sign out, but not delete the account or approve other devices', async () => {
  const { app } = await testApp()
  const phone = await signUp(app)
  const watch = await pairWatch(app, phone.token)
  assert.ok(watch)
  await syncAs(app, watch, { cursor: 0, entries: [entry('from-watch')] })
  assert.equal((await get(app, '/api/me', watch)).status, 200)

  const del = await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${watch}` } })
  assert.equal(del.status, 403)
  assert.equal((await get(app, '/api/me', phone.token)).status, 200)

  const code = (await (await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })).json()) as { user_code: string }
  assert.equal((await get(app, `/api/auth/device?user_code=${code.user_code}`, watch)).status, 403)
  assert.equal((await post(app, '/api/auth/device/approve', { userCode: code.user_code }, watch)).status, 403)
  assert.equal((await post(app, '/api/auth/update-user', { name: 'Evil' }, watch)).status, 403)
  assert.equal((await get(app, '/api/auth/list-sessions', watch)).status, 403)

  assert.equal((await post(app, '/api/auth/sign-out', {}, watch)).status, 200)
  assert.equal((await get(app, '/api/me', watch)).status, 401)
})

test('cursors are per user: other accounts writing does not move them', async () => {
  const { app } = await testApp()
  const a = await signUp(app)
  const b = await signUp(app)
  const first = await syncAs(app, a.token, { cursor: 0, entries: [entry('a1')] })
  for (let i = 0; i < 3; i++) await syncAs(app, b.token, { cursor: 0, entries: [entry(`b${i}`, { updatedAt: `2026-12-07T09:0${i}:00.000Z` })] })
  const again = await syncAs(app, a.token, { cursor: first.cursor, entries: [] })
  assert.deepEqual(again, { cursor: first.cursor, entries: [], settings: null })
})

test('per user cursors start above the old server wide counter, so old cursors never skip rows', async () => {
  const { app, db } = await testApp()
  db.prepare('UPDATE sync_version SET value = 500 WHERE id = 1').run()
  const { token } = await signUp(app)
  const empty = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.equal(empty.cursor, 500)
  const res = await syncAs(app, token, { cursor: 400, entries: [entry('a')] })
  assert.equal(res.cursor, 501)
  assert.deepEqual(res.entries.map((e) => e.id), ['a'])
})

test('an account cannot store more than MAX_ENTRIES_PER_USER entries', async () => {
  const { app, db } = await testApp()
  const { token, body } = await signUp(app)
  const insert = db.prepare(`INSERT INTO entries VALUES (?, ?, 'water', 250, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL, 1)`)
  db.exec('BEGIN')
  for (let i = 0; i < MAX_ENTRIES_PER_USER; i++) insert.run(body.user.id, `old-${i}`)
  db.exec('COMMIT')
  const res = await post(app, '/api/sync', { cursor: 0, entries: [entry('one-too-many')] }, token)
  assert.equal(res.status, 413)
  const count = db.prepare('SELECT count(*) AS n FROM entries WHERE user_id = ?').get(body.user.id) as { n: number }
  assert.equal(count.n, MAX_ENTRIES_PER_USER, 'rolled back')
  // Updating existing rows still works.
  const update = await post(app, '/api/sync', { cursor: 0, entries: [entry('old-1', { updatedAt: '2026-12-07T08:00:00.000Z' })] }, token)
  assert.equal(update.status, 200)
})

test('absurd cursors are rejected', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  assert.equal((await post(app, '/api/sync', { cursor: 1e300, entries: [] }, token)).status, 400)
})

test('cookie sessions from an untrusted origin cannot change data (CSRF)', async () => {
  const { app } = await testApp()
  const res = await post(app, '/api/auth/sign-up/email', { email: 'csrf@example.com', password: 'carrots123', name: 'C' })
  const cookie = res.headers.get('set-cookie')!.split(';')[0]
  const call = (method: string, origin?: string) =>
    app.request(method === 'DELETE' ? '/api/me' : '/api/sync', {
      method,
      headers: { cookie, 'content-type': 'text/plain', ...(origin && { origin }) },
      body: method === 'POST' ? JSON.stringify({ cursor: 0, entries: [entry('x')] }) : undefined,
    })
  assert.equal((await call('POST', 'https://evil.example')).status, 403)
  assert.equal((await call('DELETE', 'https://evil.example')).status, 403)
  assert.equal((await call('POST')).status, 403, 'a browser request without Origin is refused too')
  assert.equal((await call('POST', 'http://localhost:8081')).status, 200)
})

test('auth bodies are capped at 16 KB', async () => {
  const { app } = await testApp()
  const res = await post(app, '/api/auth/sign-up/email', { email: 'big@example.com', password: 'carrots123', name: 'x'.repeat(20_000) })
  assert.equal(res.status, 413)
})

test('expired sessions and device codes are purged', async () => {
  const { app, db } = await testApp()
  const { token } = await signUp(app)
  await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })
  const count = (table: string) => (db.prepare(`SELECT count(*) AS n FROM "${table}"`).get() as { n: number }).n
  purgeExpired(db)
  assert.equal(count('deviceCode'), 1)
  assert.equal(count('session'), 1)
  purgeExpired(db, new Date(Date.now() + 91 * 24 * 3600_000))
  assert.equal(count('deviceCode'), 0)
  assert.equal(count('session'), 0)
  assert.equal((await get(app, '/api/me', token)).status, 401)
})

test('device codes are rate limited per address', async () => {
  const { app } = await testApp()
  const statuses = []
  for (let i = 0; i < 11; i++) statuses.push((await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })).status)
  assert.equal(statuses.at(-2), 200)
  assert.equal(statuses.at(-1), 429)
})

test('production: the secret is required and long, localhost origins are not trusted', () => {
  withEnv('NODE_ENV', 'production', () => {
    assert.throws(() => resolveSecret(undefined), /required/)
    assert.throws(() => resolveSecret('dev-secret'), /32 characters/)
    assert.equal(resolveSecret(SECRET), SECRET)
    assert.deepEqual(trustedOrigins(['https://web.example']), ['bunnysip://', 'https://web.example'])
  })
  assert.deepEqual(trustedOrigins(), ['bunnysip://', ...DEV_ORIGINS])
})

test('the database file is readable by the server user only', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'bunny-')), 'data')
  openDb(dir).close()
  assert.equal(statSync(join(dir, 'bunny-sip.db')).mode & 0o777, 0o600)
  assert.equal(statSync(dir).mode & 0o777, 0o700)
})
