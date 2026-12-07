import assert from 'node:assert/strict'
import { createVerify, generateKeyPairSync } from 'node:crypto'
import { test } from 'node:test'
import { fcmSender, noPush, pushBody, pushSenderFromEnv, type PushMessage } from '../src/push.ts'

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
const ACCOUNT = JSON.stringify({ type: 'service_account', project_id: 'bunny-sip-test', client_email: 'push@bunny-sip-test.iam.gserviceaccount.com', private_key: privateKey })
const MESSAGE: PushMessage = { title: 'Ann', body: 'Just drank 250 ml. Join in!', data: { kind: 'drink', friendId: 'ann-id' } }

type Call = { url: string; init: RequestInit }

/** A fetch that answers the token exchange with `token` and FCM sends with `send()`. */
function fakeFetch(send: () => Response = () => Response.json({ name: 'projects/bunny-sip-test/messages/1' }), expiresIn = 3600) {
  const calls: Call[] = []
  let issued = 0
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: `access-${++issued}`, expires_in: expiresIn, token_type: 'Bearer' })
    return send()
  }) as typeof fetch
  const exchanges = () => calls.filter((c) => c.url.includes('oauth2'))
  return { fetchFn, calls, exchanges }
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString()) as Record<string, unknown>

test('FCM: signs an RS256 JWT, exchanges it once and sends the message', async () => {
  const { fetchFn, calls, exchanges } = fakeFetch()
  const sender = fcmSender(ACCOUNT, fetchFn)
  assert.equal(await sender.send('device-token', MESSAGE), 'ok')
  assert.equal(await sender.send('other-token', MESSAGE), 'ok')

  assert.equal(exchanges().length, 1, 'the access token is cached')
  const form = new URLSearchParams(exchanges()[0].init.body as URLSearchParams)
  assert.equal(form.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer')
  const [header, claims, signature] = form.get('assertion')!.split('.')
  assert.deepEqual(decode(header), { alg: 'RS256', typ: 'JWT' })
  const body = decode(claims)
  assert.equal(body.iss, 'push@bunny-sip-test.iam.gserviceaccount.com')
  assert.equal(body.scope, 'https://www.googleapis.com/auth/firebase.messaging')
  assert.equal(body.aud, 'https://oauth2.googleapis.com/token')
  assert.equal(Number(body.exp) - Number(body.iat), 3600)
  assert.ok(Math.abs(Number(body.iat) - Date.now() / 1000) < 5)
  assert.ok(createVerify('RSA-SHA256').update(`${header}.${claims}`).verify(publicKey, signature, 'base64url'), 'signed with the private key')

  const sends = calls.filter((c) => !c.url.includes('oauth2'))
  assert.equal(sends.length, 2)
  assert.equal(sends[0].url, 'https://fcm.googleapis.com/v1/projects/bunny-sip-test/messages:send')
  assert.equal((sends[0].init.headers as Record<string, string>).authorization, 'Bearer access-1')
  assert.deepEqual(JSON.parse(sends[0].init.body as string), {
    message: {
      token: 'device-token',
      notification: { title: 'Ann', body: 'Just drank 250 ml. Join in!' },
      data: { kind: 'drink', friendId: 'ann-id' },
      android: { priority: 'HIGH', notification: { channel_id: 'friends' } },
    },
  })
})

test('FCM: a token about to expire is renewed', async () => {
  const { fetchFn, calls, exchanges } = fakeFetch(undefined, 30)
  const sender = fcmSender(ACCOUNT, fetchFn)
  await sender.send('a', MESSAGE)
  await sender.send('b', MESSAGE)
  assert.equal(exchanges().length, 2)
  assert.equal((calls.at(-1)!.init.headers as Record<string, string>).authorization, 'Bearer access-2')
})

test('FCM: unknown tokens are invalid, other failures are errors', async () => {
  const answers: [Response, string][] = [
    [Response.json({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }, { status: 404 }), 'invalid'],
    [Response.json({ error: { status: 'INVALID_ARGUMENT', details: [{ errorCode: 'UNREGISTERED' }] } }, { status: 400 }), 'invalid'],
    [Response.json({ error: { status: 'INVALID_ARGUMENT', message: 'The registration token is not a valid FCM registration token' } }, { status: 400 }), 'invalid'],
    [Response.json({ error: { status: 'INVALID_ARGUMENT', message: 'Invalid value at message.data' } }, { status: 400 }), 'error'],
    [Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 }), 'error'],
  ]
  for (const [answer, expected] of answers) {
    const { fetchFn } = fakeFetch(() => answer)
    assert.equal(await fcmSender(ACCOUNT, fetchFn).send('t', MESSAGE), expected)
  }
})

test('FCM: a failed token exchange is an error and is retried on the next send', async () => {
  let fail = true
  const calls: string[] = []
  const fetchFn = (async (url: string) => {
    calls.push(url)
    if (url.includes('oauth2')) return fail ? new Response('nope', { status: 500 }) : Response.json({ access_token: 'ok', expires_in: 3600 })
    return Response.json({})
  }) as typeof fetch
  const sender = fcmSender(ACCOUNT, fetchFn)
  assert.equal(await sender.send('t', MESSAGE), 'error')
  fail = false
  assert.equal(await sender.send('t', MESSAGE), 'ok')
  assert.equal(calls.filter((u) => u.includes('oauth2')).length, 2)
})

test('a broken service account is refused without echoing it; no account means push is off', () => {
  assert.throws(() => fcmSender('{"private_key": "-----BEGIN secret'), (error: Error) => !error.message.includes('secret'))
  assert.throws(() => fcmSender(JSON.stringify({ project_id: 'x' })), /FIREBASE_SERVICE_ACCOUNT/)
  assert.equal(pushSenderFromEnv(''), noPush)
})

test('push texts in both languages', () => {
  assert.equal(pushBody('drink', 'de', 250), 'Hat gerade 250 ml getrunken. Trink doch mit!')
  assert.equal(pushBody('gift', 'de', 1), 'Hat dir 1 Münze geschenkt.')
  assert.equal(pushBody('gift', 'en', 12), 'Sent you 12 coins.')
  assert.equal(pushBody('goal', 'en'), "Reached today's goal!")
})
