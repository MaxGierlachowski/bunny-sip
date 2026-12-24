import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { test } from 'node:test'
import { fcmSender, noPush, pushBody, pushSenderFromEnv } from '../src/push.ts'

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
const ACCOUNT = JSON.stringify({ project_id: 'bunny-sip-test', client_email: 'push@bunny-sip-test.iam.gserviceaccount.com', private_key: privateKey })

// Signing in, expiry and errors are tested in app-kit.
test('FCM: the message has the title, the data and the notification channel', async () => {
  const sent: unknown[] = []
  const fetchFn = (async (url: string, init: RequestInit) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'access', expires_in: 3600 })
    sent.push(JSON.parse(init.body as string))
    return Response.json({})
  }) as typeof fetch
  const sender = fcmSender(ACCOUNT, fetchFn)
  const text = { title: 'Ann', body: 'Just drank 250 ml. Join in!' }
  assert.equal(await sender.send('device-token', { ...text, data: { kind: 'drink', friendId: 'ann-id' } }), 'ok')
  assert.equal(await sender.send('device-token', { ...text, data: { kind: 'support' }, channel: 'support' }), 'ok')
  assert.deepEqual(sent, [
    { message: { token: 'device-token', notification: text, data: { kind: 'drink', friendId: 'ann-id' }, android: { priority: 'HIGH', notification: { channel_id: 'friends' } } } },
    { message: { token: 'device-token', notification: text, data: { kind: 'support' }, android: { priority: 'HIGH', notification: { channel_id: 'support' } } } },
  ])
})

test('no service account means push is off', () => {
  assert.equal(pushSenderFromEnv(''), noPush)
})

test('push texts in both languages', () => {
  assert.equal(pushBody('drink', 'de', 250), 'Hat gerade 250 ml getrunken. Trink doch mit!')
  assert.equal(pushBody('gift', 'de', 1), 'Hat dir 1 Münze geschenkt.')
  assert.equal(pushBody('gift', 'en', 12), 'Sent you 12 coins.')
  assert.equal(pushBody('goal', 'en'), "Reached today's goal!")
})
