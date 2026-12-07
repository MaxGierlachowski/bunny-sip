import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entry, get, post, signUp, syncAs, testApp } from './helpers.ts'

const GRANT = 'urn:ietf:params:oauth:grant-type:device_code'

test('watch pairing: code, approve on the phone, poll, sync with the token', async () => {
  const { app } = await testApp()
  const phone = await signUp(app)
  await syncAs(app, phone.token, { cursor: 0, entries: [entry('from-phone')] })

  // 1. Watch asks for a code.
  const codeRes = await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })
  assert.equal(codeRes.status, 200)
  const code = (await codeRes.json()) as Record<string, string | number>
  assert.equal(typeof code.device_code, 'string')
  assert.match(String(code.user_code), /^[A-Z0-9]{8}$/)
  assert.equal(code.verification_uri, 'bunnysip://connect-watch')
  assert.equal(code.verification_uri_complete, `bunnysip://connect-watch?user_code=${code.user_code}`)
  assert.equal(code.interval, 5)
  assert.equal(code.expires_in, 600)

  // 2. Watch polls before approval.
  const poll = () => post(app, '/api/auth/device/token', { grant_type: GRANT, device_code: code.device_code, client_id: 'bunny-sip-wear' })
  const pending = await poll()
  assert.equal(pending.status, 400)
  assert.equal(((await pending.json()) as { error: string }).error, 'authorization_pending')

  // 3. Phone claims the code (GET /device) and approves it.
  const verify = await get(app, `/api/auth/device?user_code=${code.user_code}`, phone.token)
  assert.equal(verify.status, 200)
  assert.deepEqual(await verify.json(), { user_code: code.user_code, status: 'pending', client_id: 'bunny-sip-wear', scope: null })
  const approve = await post(app, '/api/auth/device/approve', { userCode: code.user_code }, phone.token)
  assert.equal(approve.status, 200)
  assert.deepEqual(await approve.json(), { success: true })

  // 4. Watch polls again (after the interval) and gets a session token.
  const original = Date.now
  Date.now = () => original() + 6000
  let tokenRes
  try {
    tokenRes = await poll()
  } finally {
    Date.now = original
  }
  assert.equal(tokenRes.status, 200)
  const token = (await tokenRes.json()) as { access_token: string; token_type: string; expires_in: number }
  assert.equal(token.token_type, 'Bearer')
  assert.ok(token.expires_in > 0)

  // 5. The watch syncs as the same user.
  const watch = await syncAs(app, token.access_token, { cursor: 0, entries: [entry('from-watch')] })
  assert.deepEqual(watch.entries.map((e) => e.id).sort(), ['from-phone', 'from-watch'])

  // The device code is single use.
  assert.equal((await poll()).status, 400)
})

test('unknown client ids are rejected', async () => {
  const { app } = await testApp()
  const res = await post(app, '/api/auth/device/code', { client_id: 'evil-tv' })
  assert.equal(res.status, 400)
  assert.equal(((await res.json()) as { error: string }).error, 'invalid_client')
})

test('approving needs a signed in user', async () => {
  const { app } = await testApp()
  const code = (await (await post(app, '/api/auth/device/code', { client_id: 'bunny-sip-wear' })).json()) as { user_code: string }
  const res = await post(app, '/api/auth/device/approve', { userCode: code.user_code })
  assert.equal(res.status, 401)
})
