// Sync and watch pairing against a running server, the way the app does it (Node 24, no Jest).
// Start the server first:  cd server && DATA_DIR=/tmp/bunny-e2e PORT=8787 node src/index.ts
// Then:                    node app/e2e/sync.mjs   (API_URL overrides http://127.0.0.1:8787)
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { changedSince, defaultSettings, editEntry, mergeEntries, mergeSettings, newEntry, softDelete } from '../../shared/index.ts'

const BASE = process.env.API_URL ?? 'http://127.0.0.1:8787'

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    // Like the native app (src/lib/api.ts): no Origin, the Expo plugin header instead.
    headers: { 'Content-Type': 'application/json', 'expo-origin': 'bunnysip://', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, headers: res.headers, data: text ? JSON.parse(text) : null }
}

/** A phone: local store plus the same sync steps as app/src/lib/sync.ts. */
function device(name, token) {
  return {
    name,
    token,
    entries: [],
    settings: defaultSettings(new Date(), 'en'),
    sync: { cursor: 0, lastSyncedAt: null },
    async syncNow() {
      const startedAt = new Date(Date.now() - 1).toISOString()
      // The first sync never pushes settings: it takes the account's (or pushes its own next time if there are none).
      const first = !this.sync.lastSyncedAt
      const settingsChanged = !first && Date.parse(this.settings.updatedAt) > Date.parse(this.sync.lastSyncedAt)
      const body = { cursor: this.sync.cursor, entries: changedSince(this.entries, this.sync.lastSyncedAt), settings: settingsChanged ? this.settings : null }
      const { status, data } = await call('/api/sync', { method: 'POST', body, token: this.token })
      assert.equal(status, 200, `${name} sync: ${JSON.stringify(data)}`)
      this.entries = mergeEntries(this.entries, data.entries)
      this.settings = first
        ? (data.settings ?? { ...this.settings, updatedAt: new Date().toISOString() })
        : (mergeSettings(this.settings, data.settings) ?? this.settings)
      this.sync = { cursor: data.cursor, lastSyncedAt: startedAt }
      return { pushed: body.entries.length, pulled: data.entries.length }
    },
  }
}

const step = (text) => console.log(`✓ ${text}`)
const later = (ms) => new Date(Date.now() + ms)

const health = await call('/api/health').catch(() => null)
assert.ok(health?.data?.ok, `server not reachable on ${BASE}`)

// Account: sign up once, then sign in on two "devices".
const email = `e2e-${Date.now()}@example.com`
const password = 'carrots123'
const signUp = await call('/api/auth/sign-up/email', { method: 'POST', body: { email, password, name: 'E2E' } })
assert.equal(signUp.status, 200, JSON.stringify(signUp.data))
assert.ok(signUp.headers.get('set-auth-token'), 'set-auth-token header')
step('sign up')

const signIn = async () => {
  const res = await call('/api/auth/sign-in/email', { method: 'POST', body: { email, password } })
  assert.equal(res.status, 200, JSON.stringify(res.data))
  return res.headers.get('set-auth-token') ?? res.data.token
}
const phone = device('phone', await signIn())
const tablet = device('tablet', await signIn())
assert.notEqual(phone.token, tablet.token)
const wrong = await call('/api/auth/sign-in/email', { method: 'POST', body: { email, password: 'nope-nope' } })
assert.equal(wrong.status, 401)
step('sign in twice (two sessions), wrong password is 401')

// Phone logs offline-first, then its first sync uploads everything.
const now = new Date()
phone.entries.push(newEntry({ drink: 'water', amountMl: 250 }, now), newEntry({ drink: 'tea', amountMl: 300 }, now), newEntry({ drink: 'coffee', amountMl: 200 }, now))
phone.settings = { ...phone.settings, goalMl: 2400, fur: 'cocoa', wardrobe: ['party-hat', 'bird'], companion: 'bird', scene: 'night', updatedAt: now.toISOString() }
const first = await phone.syncNow()
assert.equal(first.pushed, 3)
assert.ok(phone.sync.cursor > 0)
assert.equal((await phone.syncNow()).pushed, 0, 'nothing changed: nothing pushed')
step('phone pushes 3 entries, next sync pushes nothing')

const phoneSettings = await phone.syncNow().then(() => phone.settings)
assert.equal(phoneSettings.goalMl, 2400, 'a new account gets the first device settings')

// Tablet pulls everything. Its own settings are newer (a fresh onboarding), but the account's settings still win.
tablet.settings = { ...tablet.settings, goalMl: 1500, updatedAt: later(0).toISOString() }
await tablet.syncNow()
assert.equal(tablet.entries.length, 3)
assert.equal(tablet.settings.goalMl, 2400)
assert.deepEqual([tablet.settings.fur, tablet.settings.wardrobe, tablet.settings.companion, tablet.settings.scene], ['cocoa', ['party-hat', 'bird'], 'bird', 'night'], 'bought items sync')
await phone.syncNow()
assert.equal(phone.settings.goalMl, 2400)
step('tablet pulls 3 entries and the account settings, its own fresh settings do not overwrite them')

// Phone deletes one: the tablet gets the tombstone.
const gone = phone.entries[1]
phone.entries = phone.entries.map((e) => (e.id === gone.id ? softDelete(e, later(1000)) : e))
assert.equal((await phone.syncNow()).pushed, 1)
await tablet.syncNow()
const tomb = tablet.entries.find((e) => e.id === gone.id)
assert.ok(tomb?.deletedAt, 'tombstone synced')
step('delete on phone shows up as a tombstone on the tablet')

// Tablet edits one: last write wins on the phone.
const edited = tablet.entries[0]
tablet.entries = tablet.entries.map((e) => (e.id === edited.id ? editEntry(e, { amountMl: 500 }, later(2000)) : e))
await tablet.syncNow()
await phone.syncNow()
assert.equal(phone.entries.find((e) => e.id === edited.id).amountMl, 500)
step('edit on tablet wins on the phone')

// Watch pairing (RFC 8628), the phone approves like connect-watch.tsx.
const codeRes = await call('/api/auth/device/code', { method: 'POST', body: { client_id: 'bunny-sip-wear' } })
assert.equal(codeRes.status, 200, JSON.stringify(codeRes.data))
const { device_code, user_code, verification_uri_complete } = codeRes.data
assert.match(verification_uri_complete, /^bunnysip:\/\/connect-watch\?user_code=/)
const poll = () =>
  call('/api/auth/device/token', {
    method: 'POST',
    body: { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code, client_id: 'bunny-sip-wear' },
  })
const pending = await poll()
assert.equal(pending.data.error, 'authorization_pending')

const bad = await call('/api/auth/device?user_code=AAAAAAAA', { token: phone.token })
assert.equal(bad.status, 400)
// The app normalises "xq6h-lv8w" to "XQ6HLV8W" (normalizeUserCode in src/lib/auth.ts).
const typed = `${user_code.slice(0, 4)}-${user_code.slice(4)}`.toLowerCase()
const userCode = typed.toUpperCase().replace(/[^A-Z0-9]/g, '')
const claim = await call(`/api/auth/device?user_code=${userCode}`, { token: phone.token })
assert.equal(claim.status, 200, JSON.stringify(claim.data))
assert.equal(claim.data.status, 'pending')
const approve = await call('/api/auth/device/approve', { method: 'POST', body: { userCode }, token: phone.token })
assert.equal(approve.status, 200, JSON.stringify(approve.data))
step('phone claims and approves the watch code')

await sleep(5200) // the watch polls at the server's interval
const granted = await poll()
assert.equal(granted.status, 200, JSON.stringify(granted.data))
const watch = device('watch', granted.data.access_token)
const me = await call('/api/me', { token: watch.token })
assert.equal(me.data.email, email)
await watch.syncNow()
assert.equal(watch.entries.filter((e) => !e.deletedAt).length, 2)
step('watch gets a token and syncs the same account')

// Delete the account: every token stops working.
assert.equal((await call('/api/me', { method: 'DELETE', token: phone.token })).status, 200)
assert.equal((await call('/api/me', { token: tablet.token })).status, 401)
assert.equal((await call('/api/sync', { method: 'POST', body: { cursor: 0, entries: [] }, token: watch.token })).status, 401)
step('delete account: all sessions get 401')

console.log('\nAll sync e2e checks passed.')
