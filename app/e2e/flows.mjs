// End to end flows of the web build against the real API (Node 24 + Playwright, no test runner).
// 1. Server:  cd server && DATA_DIR=/tmp/bunny-qa PORT=8787 REVENUECAT_WEBHOOK_SECRET=test node src/index.ts
// 2. Build:   EXPO_PUBLIC_PURCHASES=on EXPO_PUBLIC_API_URL=http://127.0.0.1:8787 npx expo export -p web       (from app/)
// 3. Run:     NODE_PATH=$(npm root -g) node e2e/flows.mjs                             (or: npm run e2e)
// Env: API_URL (default http://127.0.0.1:8787, must match the build), DIST (default dist/), OUT (failure screenshots),
// WEBHOOK_SECRET (default test, the server's REVENUECAT_WEBHOOK_SECRET; flow 19 credits store purchases through it).
// The page is served from an origin the server allows (http://127.0.0.1:4173, else http://localhost:8081).
// Every flow fails on console errors or warnings and on uncaught page errors.
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = loadPlaywright()
const here = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(process.env.DIST ?? join(here, '../dist'))
const API = (process.env.API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '')
const OUT = resolve(process.env.OUT ?? join(tmpdir(), 'bunny-sip-e2e'))
const PASSWORD = 'carrots-123'
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? 'test'
const EMAIL = `flows-${Date.now()}@example.com`
// Chromium's GPU driver chatter from the Skia (WebGL) glass in headless mode, not from the app.
const IGNORED = [/GL Driver Message/, /GPU stall due to ReadPixels/]

function loadPlaywright() {
  try {
    return require('playwright')
  } catch {
    return require(join(execSync('npm root -g').toString().trim(), 'playwright'))
  }
}

// ---------- static server ----------

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' }

function listen(server, port, host) {
  return new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(port, host, () => ok())
  })
}

/** Serves dist/ (SPA fallback) on the first free allowed origin. */
async function serve() {
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    const file = path.startsWith(DIST) && existsSync(path) && statSync(path).isFile() ? path : join(DIST, 'index.html')
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  for (const [host, port, origin] of [['127.0.0.1', 4173, 'http://127.0.0.1:4173'], [undefined, 8081, 'http://localhost:8081']]) {
    try {
      await listen(server, port, host)
      return { server, origin }
    } catch {
      // Port busy, try the next allowed origin.
    }
  }
  throw new Error('Ports 4173 and 8081 are busy; stop the other static server first.')
}

// ---------- API helpers (the watch and server-side checks) ----------

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'expo-origin': 'bunnysip://', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null }
}

/** A store purchase as RevenueCat reports it to the server (NON_RENEWING_PURCHASE of a coin or box pack). */
async function credit(userId, product) {
  const id = `e2e-${product}-${Date.now()}`
  const res = await fetch(`${API}/api/store/revenuecat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: WEBHOOK_SECRET },
    body: JSON.stringify({ api_version: '1.0', event: { id, type: 'NON_RENEWING_PURCHASE', app_user_id: userId, product_id: product, transaction_id: id, event_timestamp_ms: Date.now() } }),
  })
  assert.equal(res.status, 200, `webhook ${res.status}: start the server with REVENUECAT_WEBHOOK_SECRET=${WEBHOOK_SECRET}`)
}

/** Monday of this week (UTC), the bonus box key. */
function weekKey() {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

/** Everything the account holds on the server. */
async function serverState(token) {
  const { status, data } = await call('/api/sync', { method: 'POST', body: { cursor: 0, entries: [], settings: null }, token })
  assert.equal(status, 200, `server sync: ${JSON.stringify(data)}`)
  return data
}

async function until(check, what, timeout = 15_000) {
  const end = Date.now() + timeout
  let last
  while (Date.now() < end) {
    try {
      last = await check()
      if (last) return last
    } catch (e) {
      last = e
    }
    await sleep(250)
  }
  throw new Error(`Timed out waiting for ${what}${last instanceof Error ? `: ${last.message}` : ''}`)
}

// ---------- page helpers ----------

const consoleProblems = []
let allowedNow = []

async function newDevice(browser, name, { reducedMotion = 'no-preference', storage } = {}) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, locale: 'en-US', timezoneId: 'Europe/Berlin', reducedMotion })
  if (storage) await context.addInitScript((value) => localStorage.getItem('bunny-sip') ?? localStorage.setItem('bunny-sip', value), storage)
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return
    const text = m.text()
    if ([...IGNORED, ...allowedNow].some((r) => r.test(text))) return
    consoleProblems.push(`${name} console.${m.type()}: ${text.slice(0, 300)}`)
  })
  page.on('pageerror', (e) => consoleProblems.push(`${name} page error: ${e.message}`))
  return page
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const radio = (page, name) => page.getByRole('radio', { name, exact: true })
const tab = (page, name) => page.getByRole('tab', { name }).click()
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bunny-sip')).state)
const session = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bunny-sip.session') ?? '{}'))
const active = (entries) => entries.filter((e) => !e.deletedAt)
const total = (page) => page.getByTestId('today-total').innerText()

async function expectTotal(page, text) {
  await page.getByTestId('today-total').filter({ hasText: new RegExp(`^${text.replace(/[.,]/g, '\\$&')}$`) }).waitFor()
}

/** Value of a Stepper (role slider, aria-valuetext). */
const stepperValue = (page, name) => page.getByRole('slider', { name, exact: true }).getAttribute('aria-valuetext')

async function addDrink(page, ml) {
  await button(page, `Add ${ml} ml water`).click()
}

async function onboard(page, origin, name, goalClicks) {
  await page.goto(origin)
  await page.getByText('Hello!', { exact: true }).waitFor()
  await page.getByLabel('What should I be called?').fill(name)
  await button(page, 'Let’s go').click()
  await page.getByText('Your daily goal').waitFor()
  const step = button(page, goalClicks > 0 ? 'More' : 'Less')
  for (let i = 0; i < Math.abs(goalClicks); i++) await step.click()
  const goal = await stepperValue(page, 'Daily goal')
  await button(page, 'Continue').click()
  await page.getByText('Your rhythm').waitFor()
  await button(page, 'Continue').click()
  await page.getByText('Gentle reminders?').waitFor()
  await button(page, 'Not now').click()
  await page.getByText('Your plan is ready').waitFor()
  await button(page, 'Continue').click()
  // The web build buys through the fake store, so the Plus paywall follows "Your plan"; Not now ends onboarding.
  await page.getByText(`${name} has more to show`).waitFor()
  await button(page, 'Not now').click()
  await page.getByTestId('today-total').waitFor()
  return goal
}

async function openSettingsRow(page, name) {
  await tab(page, 'Settings')
  await page.getByRole('button', { name }).first().click()
}

async function syncNowInSettings(page) {
  await tab(page, 'Settings')
  await button(page, 'Sync now').click()
  await page.getByText(/^Last synced today/).waitFor()
}

// ---------- runner ----------

const results = []

async function flow(name, pages, fn) {
  const started = Date.now()
  const before = consoleProblems.length
  allowedNow = []
  try {
    await fn()
    const problems = consoleProblems.slice(before)
    if (problems.length) throw new Error(`console problems:\n    ${problems.join('\n    ')}`)
    results.push({ name, ok: true, ms: Date.now() - started })
    console.log(`PASS  ${name}  (${Date.now() - started} ms)`)
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - started, error: e })
    console.log(`FAIL  ${name}\n      ${String(e.message ?? e).split('\n').join('\n      ')}`)
    mkdirSync(OUT, { recursive: true })
    for (const [i, page] of pages().entries()) {
      await page.screenshot({ path: join(OUT, `${name.replace(/\W+/g, '-')}-${i + 1}.png`) }).catch(() => undefined)
      // Back to Today, so one failure does not take the next flows down with it.
      await page.goto(origin).catch(() => undefined)
    }
  }
}

// ---------- preflight ----------

assert.ok(existsSync(join(DIST, 'index.html')), `No web build in ${DIST}. Run: EXPO_PUBLIC_API_URL=${API} npx expo export -p web`)
const jsDir = join(DIST, '_expo/static/js/web')
const baked = readdirSync(jsDir).some((f) => readFileSync(join(jsDir, f), 'utf8').includes(API))
assert.ok(baked, `The web build does not use ${API}. Rebuild with EXPO_PUBLIC_API_URL=${API} npx expo export -p web`)
const health = await call('/api/health').catch(() => null)
assert.ok(health?.data?.ok, `API not reachable on ${API}. Start it: cd server && DATA_DIR=/tmp/bunny-qa PORT=8787 node src/index.ts`)

const { server, origin } = await serve()
console.log(`Web build ${DIST} on ${origin}, API ${API}\n`)
const browser = await chromium.launch()
let phone, tablet
let goal = ''
const metrics = {}

try {
  phone = await newDevice(browser, 'phone')

  await flow('1 onboarding lands on Today with name and goal', () => [phone], async () => {
    goal = await onboard(phone, origin, 'Clover', 2)
    assert.match(goal, /^[\d,]+ ml$/)
    await expectTotal(phone, '0')
    await phone.getByText(/^Clover /).first().waitFor()
    await phone.getByText(`/ ${goal}`, { exact: true }).waitFor()
    const s = await store(phone)
    assert.equal(s.onboarded, true)
    assert.equal(s.settings.bunnyName, 'Clover')
    assert.equal(`${s.settings.goalMl.toLocaleString('en-US')} ml`, goal)
  })

  await flow('2 quick add logs, undo removes it', () => [phone], async () => {
    await addDrink(phone, 250)
    await expectTotal(phone, '250')
    await phone.getByText('Added 250 ml water').waitFor()
    await button(phone, 'Undo').last().click()
    await expectTotal(phone, '0')
    const [entry] = (await store(phone)).entries
    assert.ok(entry.deletedAt, 'undo leaves a tombstone so it syncs')
    await phone.getByText('No sips yet today').waitFor()
  })

  await flow('3 drink sheet logs tea with the chosen amount', () => [phone], async () => {
    await button(phone, 'Log another drink').click()
    await phone.getByText('Add drink', { exact: true }).waitFor()
    await radio(phone, 'Tea').click()
    await radio(phone, 'Mug 300 ml').click()
    await button(phone, 'More').last().click()
    assert.equal(await stepperValue(phone, 'Amount'), '350 ml')
    await button(phone, 'Add 350 ml tea').click()
    await expectTotal(phone, '350')
    await phone.getByRole('button', { name: /^350 ml tea, / }).waitFor()
    const tea = active((await store(phone)).entries)
    assert.deepEqual(tea.map((e) => [e.drink, e.amountMl]), [['tea', 350]])
  })

  await flow('4 edit an amount, delete in the UI and undo', () => [phone], async () => {
    await phone.getByRole('button', { name: /^350 ml tea, / }).click()
    await phone.getByText('Edit drink').waitFor()
    await button(phone, 'Less').last().click()
    await button(phone, 'Save').click()
    await expectTotal(phone, '300')
    await phone.getByRole('button', { name: /^300 ml tea, / }).click()
    await button(phone, 'Delete drink').click()
    await expectTotal(phone, '0')
    await phone.getByText('Deleted 300 ml tea').waitFor()
    await button(phone, 'Undo').last().click()
    await expectTotal(phone, '300')
    await phone.getByRole('button', { name: /^300 ml tea, / }).waitFor()
  })

  await flow('5 goal reached: celebration once, short, and none with Reduce Motion', () => [phone], async () => {
    const goalMl = (await store(phone)).settings.goalMl
    const pieces = phone.getByTestId('confetti-piece')
    while (true) {
      const left = goalMl - Number((await total(phone)).replace(/,/g, ''))
      if (left <= 500) break
      await addDrink(phone, 500)
      await sleep(150)
    }
    assert.equal(await pieces.count(), 0, 'no confetti before the goal')
    await addDrink(phone, 500)
    await pieces.first().waitFor({ timeout: 2000 })
    const shown = Date.now()
    await pieces.first().waitFor({ state: 'detached', timeout: 2500 })
    metrics.celebrationMs = Date.now() - shown
    assert.ok(metrics.celebrationMs <= 2000, `celebration took ${metrics.celebrationMs} ms`)
    await phone.getByText(/^Goal reached/).waitFor()
    await phone.getByText('Clover is celebrating with you!').waitFor()
    const day = (await store(phone)).celebratedDay
    assert.match(day ?? '', /^\d{4}-\d{2}-\d{2}$/)

    await addDrink(phone, 250)
    await sleep(800)
    assert.equal(await pieces.count(), 0, 'no second celebration on the same day')
    assert.equal((await store(phone)).celebratedDay, day)
    await phone.reload()
    await phone.getByTestId('today-total').waitFor()
    await sleep(800)
    assert.equal(await pieces.count(), 0, 'no celebration after a reload')

    // Reduce Motion: same day, not yet celebrated: text and state, no confetti.
    const snapshot = await phone.evaluate(() => localStorage.getItem('bunny-sip'))
    const calm = await newDevice(browser, 'reduce-motion', { reducedMotion: 'reduce', storage: snapshot.replace(/"celebratedDay":"[^"]+"/, '"celebratedDay":null') })
    await calm.goto(origin)
    await calm.getByText(/^Goal reached/).waitFor()
    await until(async () => (await store(calm)).celebratedDay === day, 'celebratedDay with Reduce Motion')
    await sleep(500)
    assert.equal(await calm.getByTestId('confetti-piece').count(), 0, 'no confetti with Reduce Motion')
    await calm.context().close()
  })

  await flow('6 History shows the day and the stats', () => [phone], async () => {
    const shown = await total(phone)
    await tab(phone, 'History')
    await phone.getByText('This week').waitFor()
    await phone.getByLabel(/^Avg a day: /).waitFor()
    await phone.getByLabel(/^Goal rate: 100 %$/).waitFor()
    await phone.getByLabel(/^Favourite: Water$/).waitFor()
    await phone.getByLabel(/^Current streak 1 day/).waitFor()
    const todayBar = phone.getByRole('button', { name: /, goal reached$/ }).first()
    await todayBar.click()
    await phone.getByText('Goal reached, one carrot!').waitFor()
    await phone.getByRole('button', { name: /^300 ml tea, / }).waitFor()
    assert.ok(shown.length > 0)
    await button(phone, 'Back').click()
    await phone.getByText('This week').waitFor()
  })

  await flow('7 Burrow: an unlocked outfit is selectable, a locked one is not', () => [phone], async () => {
    await tab(phone, 'Burrow')
    await phone.getByRole('heading', { name: 'Wardrobe' }).waitFor()
    const scarf = radio(phone, 'Scarf')
    await scarf.click()
    await until(async () => (await scarf.getAttribute('aria-checked')) === 'true', 'scarf selected')
    assert.equal((await store(phone)).settings.outfit, 'scarf')
    // Locked tiles stay tappable (they explain how to unlock), so the lock is in the name, not aria-disabled.
    const crown = phone.getByRole('radio', { name: /^Crown, locked\./ })
    await crown.click()
    await phone.getByText('Crown: Reach your goal 100 days in a row').waitFor()
    assert.equal(await crown.getAttribute('aria-checked'), 'false')
    assert.equal((await store(phone)).settings.outfit, 'scarf')
  })

  await flow('8 Settings: oz on Today, change the goal', () => [phone], async () => {
    const before = (await store(phone)).settings.goalMl
    await tab(phone, 'Settings')
    await radio(phone, 'Ounces (oz)').click()
    await tab(phone, 'Today')
    await phone.getByText(/^\/ [\d,]+ oz$/).waitFor()
    await phone.getByRole('button', { name: /^Add 8 oz water$/ }).waitFor()
    await tab(phone, 'Settings')
    await radio(phone, 'Millilitres (ml)').click()
    await button(phone, 'Increase goal').click()
    goal = await stepperValue(phone, 'Daily goal')
    const after = (await store(phone)).settings.goalMl
    assert.ok(after > before, `goal ${before} -> ${after}`)
    await tab(phone, 'Today')
    await phone.getByText(`/ ${after.toLocaleString('en-US')} ml`, { exact: true }).waitFor()
  })

  let token = ''
  await flow('9 account: sign up, sync to a second device, delete syncs back (tombstone)', () => [phone, tablet].filter(Boolean), async () => {
    await openSettingsRow(phone, /^Account, /)
    await phone.getByLabel('Email').fill(EMAIL)
    await phone.getByLabel('Password').fill(PASSWORD)
    await button(phone, 'Create account').click()
    await phone.getByText('Signed in as').waitFor()
    token = (await session(phone)).token
    assert.ok(token, 'token stored')
    await button(phone, 'Back').click()
    await tab(phone, 'Today')
    await addDrink(phone, 250)
    await addDrink(phone, 500)
    const local = active((await store(phone)).entries)
    await until(async () => active((await serverState(token)).entries).length === local.length, 'phone entries on the server')

    tablet = await newDevice(browser, 'tablet')
    await onboard(tablet, origin, 'Pip', -3)
    await openSettingsRow(tablet, /^Account, /)
    await radio(tablet, 'Sign in').click()
    await tablet.getByLabel('Email').fill(EMAIL)
    // Error state first: a wrong password shows an inline message, no alert.
    allowedNow = [/status of 401/]
    await tablet.getByLabel('Password').fill('wrong-password')
    await button(tablet, 'Sign in').click()
    await tablet.getByText('Email or password is not right.').waitFor()
    await sleep(1200)
    await tablet.getByLabel('Password').fill(PASSWORD)
    await button(tablet, 'Sign in').click()
    await tablet.getByText('Signed in as').waitFor()
    await button(tablet, 'Back').click()
    await tab(tablet, 'Today')
    await expectTotal(tablet, await total(phone))
    const ids = (entries) => active(entries).map((e) => e.id).sort()
    assert.deepEqual(ids((await store(tablet)).entries), ids((await store(phone)).entries))

    await tablet.getByRole('button', { name: /^500 ml water, / }).first().click()
    await button(tablet, 'Delete drink').click()
    await until(async () => (await serverState(token)).entries.filter((e) => e.deletedAt).length >= 2, 'tombstone on the server')
    await syncNowInSettings(phone)
    const synced = (await store(phone)).entries
    assert.equal(active(synced).length, local.length - 1, 'phone lost the deleted drink')
    assert.ok(synced.some((e) => e.deletedAt && e.amountMl === 500), 'tombstone on the phone')
    await tab(phone, 'Today')
    await expectTotal(phone, await total(tablet))
  })

  await flow('10 a fresh device signing in keeps the account settings', () => [phone, tablet].filter(Boolean), async () => {
    const phoneSettings = (await store(phone)).settings
    const tabletSettings = (await store(tablet)).settings
    const serverSettings = (await serverState(token)).settings
    assert.equal(serverSettings.bunnyName, 'Clover')
    assert.equal(serverSettings.goalMl, phoneSettings.goalMl)
    assert.equal(tabletSettings.bunnyName, 'Clover', 'tablet took the account name, not its own "Pip"')
    assert.equal(tabletSettings.goalMl, phoneSettings.goalMl)
    assert.equal(tabletSettings.outfit, 'scarf')
    await tablet.getByText(/^Clover /).first().waitFor()
    await syncNowInSettings(phone)
    assert.equal((await store(phone)).settings.bunnyName, 'Clover')
    // Later changes on the new device still sync as usual.
    await tab(tablet, 'Settings')
    await button(tablet, 'Increase goal').click()
    const raised = (await store(tablet)).settings.goalMl
    await until(async () => (await serverState(token)).settings.goalMl === raised, 'raised goal on the server')
    await syncNowInSettings(phone)
    assert.equal((await store(phone)).settings.goalMl, raised)
  })

  await flow('11 connect a watch with a device code, the watch token syncs', () => [phone], async () => {
    const code = await call('/api/auth/device/code', { method: 'POST', body: { client_id: 'bunny-sip-wear' } })
    assert.equal(code.status, 200, JSON.stringify(code.data))
    const { device_code, user_code } = code.data
    await openSettingsRow(phone, /^Connect watch, /)
    // Typed the way people do: lower case with the dash.
    await phone.getByLabel('Code from the watch').fill(`${user_code.slice(0, 4)}-${user_code.slice(4)}`.toLowerCase())
    await button(phone, 'Connect watch').click()
    await phone.getByText('Connected!').waitFor()
    const poll = () => call('/api/auth/device/token', { method: 'POST', body: { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code, client_id: 'bunny-sip-wear' } })
    const granted = await until(async () => {
      const res = await poll()
      if (res.data?.error === 'authorization_pending' || res.data?.error === 'slow_down') return null
      return res
    }, 'watch token', 20_000)
    assert.equal(granted.status, 200, JSON.stringify(granted.data))
    const watch = await serverState(granted.data.access_token)
    assert.equal(active(watch.entries).length, active((await store(phone)).entries).length)
    await button(phone, 'Done').click()
    // Done goes back to Settings; wait for it, so the next flow's page load does not race the navigation.
    await phone.waitForURL((url) => !url.pathname.startsWith('/connect-watch'))
  })

  await flow('12 reload keeps everything (local first)', () => [phone], async () => {
    await phone.goto(origin)
    const shown = await total(phone)
    const before = await store(phone)
    await phone.reload()
    await expectTotal(phone, shown)
    await phone.getByText(/^Clover /).first().waitFor()
    const after = await store(phone)
    assert.deepEqual(after.entries, before.entries)
    assert.deepEqual(after.settings, before.settings)
    assert.equal((await session(phone)).email, EMAIL)
  })

  await flow('13 offline: logging works, sync catches up later', () => [phone, tablet].filter(Boolean), async () => {
    allowedNow = [/Failed to load resource/, /ERR_FAILED/]
    const context = phone.context()
    await context.route(`${API}/**`, (route) => route.abort('internetdisconnected'))
    const before = Number((await total(phone)).replace(/,/g, ''))
    await addDrink(phone, 250)
    await expectTotal(phone, (before + 250).toLocaleString('en-US'))
    await tab(phone, 'Settings')
    await phone.getByText('Offline. Will sync when you’re back online.').or(phone.getByText("Offline. Will sync when you're back online.")).waitFor({ timeout: 15_000 })
    const offlineId = (await store(phone)).entries.at(-1).id
    await context.unroute(`${API}/**`)
    await button(phone, 'Sync now').click()
    await phone.getByText(/^Last synced today/).waitFor()
    await until(async () => (await serverState(token)).entries.some((e) => e.id === offlineId), 'offline drink on the server')
    await syncNowInSettings(tablet)
    await tab(tablet, 'Today')
    await expectTotal(tablet, (before + 250).toLocaleString('en-US'))
  })

  await flow('16 friends: search, request, compare, a gift arrives, nudge, remove', () => [phone], async () => {
    // The friend is a second account driven through the API; this phone (oz since flow 8) is the user.
    const friendEmail = `friend-${Date.now()}@example.com`
    const signUp = await call('/api/auth/sign-up/email', { method: 'POST', body: { email: friendEmail, password: PASSWORD, name: 'Hazel' } })
    assert.equal(signUp.status, 200, JSON.stringify(signUp.data))
    const friendToken = signUp.data.token
    // Today as the phone counts it (Europe/Berlin, the day starts at 04:00).
    const today = new Date(Date.now() - 4 * 3600_000).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' })
    const settings = { ...(await store(phone)).settings, bunnyName: 'Nutmeg', fur: 'cocoa', outfit: null, wardrobe: [], updatedAt: new Date().toISOString() }
    const status = { dayKey: today, todayMl: 1500, goalMl: 2000, weekKey: today, weekWalked: 0, streakDays: 4, coins: 100, updatedAt: new Date().toISOString() }
    const pushed = await call('/api/sync', { method: 'POST', body: { cursor: 0, entries: [], settings, status }, token: friendToken })
    assert.equal(pushed.status, 200, JSON.stringify(pushed.data))

    await tab(phone, 'Friends')
    await phone.getByText('No friends here yet').waitFor()
    await phone.getByLabel('Email address').fill('nobody-here@example.com')
    await button(phone, 'Search').click()
    await phone.getByText('Nobody with this address yet. Is it spelled right?').waitFor()
    await phone.getByLabel('Email address').fill(friendEmail.toUpperCase())
    await button(phone, 'Search').click()
    await phone.getByText('Hazel', { exact: true }).waitFor()
    await button(phone, 'Send request').click()
    await button(phone, 'Request sent').waitFor()
    await phone.getByText('Waiting for an answer', { exact: false }).waitFor()

    const incoming = await call('/api/friends', { token: friendToken })
    const phoneId = incoming.data.incoming[0]?.id
    assert.ok(phoneId, JSON.stringify(incoming.data))
    assert.equal((await call(`/api/friends/requests/${phoneId}/accept`, { method: 'POST', token: friendToken })).status, 200)

    // A fresh start loads the friends at once: Today shows the row, the tab ranks Hazel (1.5 of 2 l) with the phone.
    await phone.goto(origin)
    await phone.getByLabel('Hazel: 75 percent of the daily goal').waitFor()
    await tab(phone, 'Friends')
    await phone.getByLabel(/^[12]\. Hazel: /).waitFor()
    await phone.getByLabel(/^Hazel with Nutmeg, 100 coins, streak 4 days$/).waitFor()
    // The phone's syncs carry its numbers for Hazel.
    await until(async () => (await call('/api/friends', { token: friendToken })).data.friends[0]?.status?.dayKey === today, 'the phone status for friends')

    const gift = await call(`/api/friends/${phoneId}/gift`, { method: 'POST', body: { amount: 30 }, token: friendToken })
    assert.equal(gift.status, 200, JSON.stringify(gift.data))
    assert.deepEqual(gift.data.gifts, { received: 0, sent: 30 })
    await syncNowInSettings(phone)
    assert.deepEqual((await store(phone)).gifts, { received: 30, sent: 0 })

    await phone.goto(origin)
    await tab(phone, 'Friends')
    await phone.getByText('Hazel gave you 30 coins').waitFor()
    await phone.getByRole('button', { name: /^Hazel with Nutmeg, 70 coins/ }).click()
    await button(phone, 'Nudge').click()
    await phone.getByText('You gave Hazel a gentle nudge 🐾').waitFor()
    allowedNow = [/status of 429/]
    await button(phone, 'Nudge').click()
    await phone.getByText('Hazel was nudged just now. Try again in an hour.').waitFor()

    await button(phone, 'Remove').click()
    await phone.getByText('Remove Hazel?').waitFor()
    await button(phone, 'Remove').click()
    await phone.getByText('Hazel is no longer on your list').waitFor()
    await phone.getByText('No friends here yet').waitFor()
    assert.deepEqual((await call('/api/friends', { token: friendToken })).data.friends, [])
  })

  await flow('15 accessibility: every control has a name, a role and a 48 dp target', () => [phone], async () => {
    const screens = [
      ['Today', () => tab(phone, 'Today')],
      ['History', () => tab(phone, 'History')],
      ['Burrow', () => tab(phone, 'Burrow')],
      ['Friends', () => tab(phone, 'Friends')],
      ['Settings', () => tab(phone, 'Settings')],
      ['Account', () => openSettingsRow(phone, /^Account, /)],
      ['Connect watch', () => phone.goto(`${origin}/connect-watch`)],
      ['Drink sheet', () => phone.goto(`${origin}/drink`)],
      ['Shop', () => phone.goto(`${origin}/shop`)],
      ['Paywall', () => phone.goto(`${origin}/plus?placement=settings`)],
      ['Plans', () => button(phone, 'Continue').click()],
      ['Plus sheet', () => phone.goto(`${origin}/plus?placement=legendary&item=moon-cape`)],
    ]
    const problems = []
    for (const [name, open] of screens) {
      await open()
      await sleep(600)
      const found = await phone.evaluate(() =>
        [...document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=switch],[role=checkbox],[role=slider],input,textarea,a[href]')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight * 4 && !el.closest('[aria-hidden=true]')
          })
          .map((el) => {
            const r = el.getBoundingClientRect()
            const role = el.getAttribute('role') ?? el.tagName.toLowerCase()
            const label = (el.getAttribute('aria-label') ?? el.innerText ?? '').trim()
            return { role, label, w: Math.round(r.width), h: Math.round(r.height) }
          }),
      )
      for (const c of found) {
        if (!c.label) problems.push(`${name}: ${c.role} without a name (${c.w}x${c.h})`)
        // A slider is the value between the two stepper buttons, not a touch target of its own.
        if (c.role !== 'slider' && (c.w < 48 || c.h < 48)) problems.push(`${name}: "${c.label}" ${c.role} is ${c.w}x${c.h}`)
      }
    }
    await phone.goto(origin)
    assert.deepEqual(problems, [])
  })

  await flow('17 onboarding: skip ends it without the paywall', () => [], async () => {
    const fresh = await newDevice(browser, 'skip')
    await fresh.goto(origin)
    await fresh.getByLabel('What should I be called?').fill('Pip')
    await button(fresh, 'Let’s go').click()
    await button(fresh, 'Skip').click()
    await fresh.getByTestId('today-total').waitFor()
    assert.equal((await store(fresh)).onboarded, true)
    await fresh.context().close()
  })

  await flow('18 Plus: Settings shows the Plus row, a fake yearly purchase turns Plus on', () => [], async () => {
    const plus = await newDevice(browser, 'plus')
    await onboard(plus, origin, 'Hazel', 0)
    await tab(plus, 'Settings')
    await plus.getByText('Bunny Sip Plus').first().waitFor()
    await plus.getByRole('button', { name: /^Coins and mystery boxes/ }).waitFor()
    await button(plus, 'See Plus').click()
    await plus.getByText('Hazel has more to show').waitFor()
    await button(plus, 'Continue').click()
    await radio(plus, /^Yearly/).waitFor()
    assert.equal(await plus.getByRole('radio', { name: /^Yearly/ }).getAttribute('aria-checked'), 'true')
    await plus.getByRole('button', { name: /^Start free week, then 29,99 € a year/ }).click()
    await plus.getByText('Welcome to Plus!').waitFor()
    await plus.getByText('Plus trial is on').waitFor()
    await plus.getByText(/^Trial until /).waitFor()
    await plus.getByRole('button', { name: /^Manage subscription/ }).waitFor()
    assert.equal(await button(plus, 'See Plus').count(), 0)
    await plus.context().close()
  })

  await flow('19 shop: sign up loads the store, bought boxes open, the prize goes on, refused boxes explain why', () => [], async () => {
    const shop = await newDevice(browser, 'shop')
    await onboard(shop, origin, 'Juniper', 0)
    await openSettingsRow(shop, /^Account, /)
    await shop.getByLabel('Email').fill(`shop-${EMAIL}`)
    await shop.getByLabel('Password').fill(PASSWORD)
    const storeRead = shop.waitForRequest((r) => r.url() === `${API}/api/store` && r.method() === 'GET')
    await button(shop, 'Create account').click()
    await shop.getByText('Signed in as').waitFor()
    await storeRead
    const { token } = await session(shop)
    const me = await call('/api/me', { token })
    assert.equal(me.status, 200)

    await credit(me.data.id, 'box_2')
    await credit(me.data.id, 'coins_700')
    await shop.goto(`${origin}/shop`)
    await shop.getByText('2 boxes are waiting for you').waitFor()
    await shop.getByLabel(/^7\d\d coins$/).waitFor()
    await button(shop, 'Open').click()
    await shop.getByText('Box 1 of 2').waitFor()
    // Either an item (Wear it now) or coins when every item of the rarity is owned (Great).
    await shop.getByRole('button', { name: /^(Wear it now|Open next box · 1 left)$/ }).first().waitFor()
    const won = (await store(shop)).store
    assert.equal(won.opened.length, 1)
    await button(shop, 'Open next box · 1 left').click()
    await shop.getByText('Box 2 of 2').waitFor()
    await until(async () => (await store(shop)).store.opened.length === 2, 'second box opened')
    const { store: after } = await store(shop)
    const item = after.items.at(-1)
    if (item) {
      await button(shop, 'Wear it now').click()
      await shop.getByRole('heading', { name: 'Wardrobe' }).waitFor()
      const s = (await store(shop)).settings
      assert.ok(Object.values(s).includes(item), `${item} worn: ${JSON.stringify(s)}`)
    }
    const server = await call('/api/store', { token })
    assert.deepEqual(server.data.opened, ['bought:1', 'bought:2'])

    // Refused: an opened box (409 NO_BOX) and a bonus box without Plus (403 PLUS_REQUIRED).
    allowedNow = [/status of 409/, /status of 403/]
    await shop.goto(`${origin}/box?source=bought:1`)
    await shop.getByText('This box is already open or has expired.').waitFor()
    const synced = await serverState(token)
    const bonus = { ...synced.settings.bonus, [weekKey()]: 1 }
    await call('/api/sync', { method: 'POST', body: { cursor: synced.cursor, entries: [], settings: { ...synced.settings, bonus, updatedAt: new Date().toISOString() } }, token })
    assert.equal((await serverState(token)).settings.bonus[weekKey()], 1)
    await shop.goto(`${origin}/box?source=bonus:${weekKey()}`)
    await shop.getByText('This box opens with Plus.').waitFor()
    await shop.getByText('Juniper has more to show').waitFor()
    await shop.context().close()
  })

  await flow('14 large data set: 3 years of drinks render fast', () => [], async () => {
    const big = await newDevice(browser, 'big', { reducedMotion: 'reduce', storage: bigStore() })
    const t0 = Date.now()
    await big.goto(origin)
    await big.getByTestId('today-total').waitFor({ timeout: 20_000 })
    metrics.startMs = Date.now() - t0
    let t = Date.now()
    await tab(big, 'History')
    await big.getByLabel(/^Current streak /).waitFor({ timeout: 20_000 })
    metrics.historyMs = Date.now() - t
    t = Date.now()
    await tab(big, 'Burrow')
    await big.getByRole('heading', { name: 'Wardrobe' }).waitFor({ timeout: 20_000 })
    metrics.burrowMs = Date.now() - t
    await tab(big, 'Today')
    const shown = Number((await total(big)).replace(/,/g, ''))
    t = Date.now()
    await addDrink(big, 250)
    await expectTotal(big, (shown + 250).toLocaleString('en-US'))
    metrics.logMs = Date.now() - t
    metrics.entries = (await store(big)).entries.length
    await big.context().close()
    assert.ok(metrics.startMs < 8000, `start ${metrics.startMs} ms`)
    assert.ok(metrics.historyMs < 4000, `history ${metrics.historyMs} ms`)
    assert.ok(metrics.logMs < 1500, `log ${metrics.logMs} ms`)
  })
} finally {
  await browser.close()
  server.close()
}

/** Persisted store with ~3 years of drinks (6 a day), onboarded, today empty. */
function bigStore() {
  const entries = []
  const drinks = ['water', 'water', 'tea', 'coffee', 'sparkling', 'milk']
  const now = new Date()
  for (let d = 1095; d >= 1; d--) {
    for (let j = 0; j < 6; j++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, 8 + j * 2, 15).toISOString()
      entries.push({ id: `seed-${d}-${j}`, drink: drinks[(d + j) % 6], amountMl: [250, 300, 500, 330, 400, 250][j], loggedAt: at, updatedAt: at, deletedAt: null })
    }
  }
  return JSON.stringify({ state: { onboarded: true, entries, seenAchievements: [] }, version: 1 })
}

// ---------- summary ----------

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} flows passed.`)
if (metrics.startMs) {
  console.log(
    `Numbers: celebration ${metrics.celebrationMs} ms, 3 years (${metrics.entries} entries): start to Today ${metrics.startMs} ms, ` +
      `History ${metrics.historyMs} ms, Burrow ${metrics.burrowMs} ms, quick add ${metrics.logMs} ms`,
  )
}
if (failed.length) {
  console.log(`FAILED: ${failed.map((r) => r.name).join('; ')}\nScreenshots in ${OUT}`)
  process.exit(1)
}
