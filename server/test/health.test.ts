import assert from 'node:assert/strict'
import { test } from 'node:test'
import { testApp } from './helpers.ts'

test('health answers ok', async () => {
  const { app } = await testApp()
  const res = await app.request('/api/health')
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true, db: true })
})

test('unknown routes answer JSON 404', async () => {
  const { app } = await testApp()
  const res = await app.request('/api/nope')
  assert.equal(res.status, 404)
  assert.deepEqual(await res.json(), { error: 'Not found' })
})

test('CORS allows the app origins only, secure headers are set', async () => {
  const { app } = await testApp()
  const preflight = (origin: string) =>
    app.request('/api/sync', {
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' },
    })
  const ok = await preflight('http://localhost:8081')
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:8081')
  assert.match(ok.headers.get('access-control-allow-headers') ?? '', /Authorization/)
  const evil = await preflight('https://evil.example')
  assert.equal(evil.headers.get('access-control-allow-origin'), null)

  const res = await app.request('/api/health', { headers: { origin: 'http://localhost:4173' } })
  assert.equal(res.headers.get('access-control-expose-headers'), 'set-auth-token,X-Retry-After')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
})
