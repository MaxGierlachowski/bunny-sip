import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, post, signUp, syncAs, testApp, entry } from './helpers.ts'

test('sign up returns a bearer token in set-auth-token (signed) and in the body (raw), both work', async () => {
  const { app } = await testApp()
  const { token, body, email } = await signUp(app)
  assert.equal(body.user.email, email)
  assert.ok(token.startsWith(`${body.token}.`))
  assert.equal((await get(app, '/api/me', token)).status, 200)
  assert.equal((await get(app, '/api/me', body.token)).status, 200)
})

test('short passwords are rejected', async () => {
  const { app } = await testApp()
  const res = await post(app, '/api/auth/sign-up/email', { email: 'a@example.com', password: 'short', name: 'A' })
  assert.equal(res.status, 400)
})

test('sign in with the right password gives a working token', async () => {
  const { app } = await testApp()
  const { email, password } = await signUp(app)
  const res = await post(app, '/api/auth/sign-in/email', { email, password })
  assert.equal(res.status, 200)
  const token = res.headers.get('set-auth-token')
  assert.ok(token)
  const me = await get(app, '/api/me', token)
  assert.equal(me.status, 200)
  assert.equal(((await me.json()) as { email: string }).email, email)
})

test('wrong password is rejected', async () => {
  const { app } = await testApp()
  const { email } = await signUp(app)
  const res = await post(app, '/api/auth/sign-in/email', { email, password: 'not-my-password' })
  assert.equal(res.status, 401)
  assert.equal(res.headers.get('set-auth-token'), null)
})

test('protected routes need a valid bearer token', async () => {
  const { app } = await testApp()
  assert.equal((await get(app, '/api/me')).status, 401)
  assert.equal((await get(app, '/api/me', 'garbage')).status, 401)
  assert.equal((await post(app, '/api/sync', { cursor: 0, entries: [] })).status, 401)
  const body = await (await get(app, '/api/me')).json()
  assert.deepEqual(body, { error: 'Unauthorized' })
})

test('GET /api/me returns id, email and name', async () => {
  const { app } = await testApp()
  const { token, body } = await signUp(app)
  const me = await (await get(app, '/api/me', token)).json()
  assert.deepEqual(me, { id: body.user.id, email: body.user.email, name: 'Bunny' })
})

test('sign out revokes the token', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const res = await app.request('/api/auth/sign-out', { method: 'POST', headers: { authorization: `Bearer ${token}` } })
  assert.equal(res.status, 200)
  assert.equal((await get(app, '/api/me', token)).status, 401)
})

test('repeated failed sign ins are rate limited', async () => {
  const { app } = await testApp()
  const { email } = await signUp(app)
  const statuses = []
  for (let i = 0; i < 5; i++) {
    statuses.push((await post(app, '/api/auth/sign-in/email', { email, password: 'wrong-password' })).status)
  }
  assert.deepEqual(statuses.slice(0, 3), [401, 401, 401])
  assert.equal(statuses.at(-1), 429)
})

test('DELETE /api/me removes the account and all its data', async () => {
  const { app, db } = await testApp()
  const { token, email, password, body } = await signUp(app)
  await syncAs(app, token, { cursor: 0, entries: [entry('e1')] })
  const res = await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${token}` } })
  assert.equal(res.status, 200)
  assert.equal((await get(app, '/api/me', token)).status, 401)
  assert.equal((await post(app, '/api/auth/sign-in/email', { email, password })).status, 401)
  const count = (table: string, column: string) =>
    (db.prepare(`SELECT count(*) AS n FROM "${table}" WHERE "${column}" = ?`).get(body.user.id) as { n: number }).n
  assert.equal(count('entries', 'user_id'), 0)
  assert.equal(count('user', 'id'), 0)
  assert.equal(count('session', 'userId'), 0)
  assert.equal(count('account', 'userId'), 0)
})
