// Screen tour of the web build with screenshots in light and dark mode (393 x 852 by default, German, Reduce Motion).
// Build first:  npx expo export -p web   (EXPO_PUBLIC_PURCHASES=on for the selling app, for the build and this script)
// Then:         NODE_PATH=$(npm root -g) node e2e/screens.mjs      (from app/, needs Playwright with Chromium)
// Screenshots go to docs/screenshots/ (OUT overrides). The script serves dist/ itself on PORT (default 4173).
import { execSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = loadPlaywright()
const here = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(here, '../dist')
const OUT = resolve(process.env.OUT ?? join(here, '../../docs/screenshots'))
const PORT = Number(process.env.PORT ?? 4173)
// Store screenshots: SIZE=430x932 SCALE=3 gives 1290 x 2796 for the App Store's 6.9 inch slot.
const [WIDTH, HEIGHT] = (process.env.SIZE ?? '393x852').split('x').map(Number)
const SCALE = Number(process.env.SCALE ?? 1)
let BASE = `http://localhost:${PORT}`
// A fixed Thursday afternoon outside the Christmas season, so greeting, pace and charts are the same on every run.
const NOW = new Date('2027-02-11T14:30:00+01:00')

function loadPlaywright() {
  try {
    return require('playwright')
  } catch {
    return require(join(execSync('npm root -g').toString().trim(), 'playwright'))
  }
}

/** Static server for dist/ with SPA fallback to index.html. */
function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' }
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    const file = path.startsWith(DIST) && existsSync(path) && statSync(path).isFile() ? path : join(DIST, 'index.html')
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  // Falls back to a free port when PORT is taken.
  return new Promise((ok) => {
    server.once('error', () => server.listen(0))
    server.on('listening', () => {
      BASE = `http://localhost:${server.address().port}`
      ok(server)
    })
    server.listen(PORT)
  })
}

const step = (text) => console.log(`✓ ${text}`)

async function newPage(browser, colorScheme, storage) {
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: SCALE,
    reducedMotion: 'reduce',
    colorScheme,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  })
  if (storage) await context.addInitScript((value) => localStorage.setItem('bunny-sip', value), storage)
  const page = await context.newPage()
  await page.clock.setFixedTime(NOW)
  page.on('pageerror', (e) => console.error('page error:', e.message))
  return page
}

async function shot(page, name) {
  // Toasts are short lived; wait until they are gone so they do not cover the screen.
  await page.getByText(/^(Rückgängig|Ansehen)$/).first().waitFor({ state: 'hidden', timeout: 12_000 }).catch(() => undefined)
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(OUT, `${name}.png`) })
  step(`screenshot ${name}`)
}

const scrollTop = (page) =>
  page.evaluate(() => {
    window.scrollTo(0, 0)
    document.querySelectorAll('div').forEach((el) => el.scrollTop > 0 && el.scrollTo(0, 0))
  })
const button = (page, name) => page.getByRole('button', { name, exact: true })

async function onboarding(page) {
  await page.goto(BASE)
  await page.getByText('Hallo!').waitFor()
  await page.getByLabel('Wie soll ich heißen?').fill('Mümmel')
  await page.waitForTimeout(1600)
  await shot(page, 'onboarding-1')
  await button(page, 'Los geht’s').click()

  await page.getByText('Dein Tagesziel').waitFor()
  await page.getByRole('radio', { name: 'Aktiv', exact: true }).click()
  await shot(page, 'onboarding-2')
  await button(page, 'Weiter').click()

  await page.getByText('Dein Rhythmus').waitFor()
  await button(page, '30 Minuten später').first().click()
  await shot(page, 'onboarding-3')
  await button(page, 'Weiter').click()

  await page.getByText('Sanfte Erinnerungen?').waitFor()
  await shot(page, 'onboarding-4')
  await button(page, 'Nicht jetzt').click()

  await page.getByText('Dein Plan ist fertig').waitFor()
  await shot(page, 'onboarding-5')
  await button(page, 'Weiter').click()

  // The selling web build has a fake store, so the Plus paywall follows once; "Nicht jetzt" ends onboarding.
  if (process.env.EXPO_PUBLIC_PURCHASES === 'on') {
    await page.getByText('Mümmel hat noch mehr drauf').waitFor()
    await shot(page, 'paywall')
    await button(page, 'Nicht jetzt').click()
  }
  await page.getByTestId('today-total').waitFor()
  step('onboarding done')
}

async function logDrinks(page) {
  await button(page, '250 ml Wasser eintragen').click()
  await page.getByText('250 ml Wasser getrunken').waitFor()
  await button(page, '500 ml Wasser eintragen').click()
  await page.getByTestId('today-total').filter({ hasText: '750' }).waitFor()
  step('quick add logged 750 ml')

  await button(page, 'Anderes Getränk eintragen').click()
  await page.getByText('Getränk hinzufügen').waitFor()
  await page.getByRole('radio', { name: 'Tee', exact: true }).click()
  await page.getByRole('radio', { name: 'vor 30 Min.', exact: true }).click()
  await scrollTop(page)
  await shot(page, 'drink-sheet')
  await button(page, '300 ml Tee hinzufügen').click()
  await page.getByTestId('today-total').filter({ hasText: '1.050' }).waitFor()
  step('tea logged from the drink sheet')
}

/** Adds four weeks of sample history straight into the persisted store, then reloads. */
async function seedHistory(page) {
  await page.evaluate((now) => {
    const state = JSON.parse(localStorage.getItem('bunny-sip'))
    const drinks = ['water', 'water', 'tea', 'coffee', 'sparkling', 'water', 'juice', 'milk']
    const amounts = [2400, 2100, 2500, 2450, 1500, 2600, 2400, 2550, 2450, 2500, 2400, 2650, 2450, 1900, 2500, 2400, 2600, 2450, 2500, 2550, 2400, 2450, 2600, 2500, 2450, 2450, 2500]
    amounts.forEach((total, i) => {
      const day = new Date(now - (amounts.length - i) * 86_400_000)
      for (let j = 0, left = total; left > 0; j++) {
        const ml = Math.min(left, [250, 300, 500, 330][j % 4])
        day.setHours(8 + j * 2, 15, 0, 0)
        const at = day.toISOString()
        state.state.entries.push({ id: `seed-${i}-${j}`, drink: drinks[(i + j) % drinks.length], amountMl: ml, loggedAt: at, updatedAt: at, deletedAt: null })
        left -= ml
      }
    })
    localStorage.setItem('bunny-sip', JSON.stringify(state))
  }, NOW.getTime())
  await page.reload()
  await page.getByTestId('today-total').waitFor()
  step('seeded four weeks of history')
}

async function tabs(page, suffix = '') {
  await page.getByRole('tab', { name: 'Verlauf' }).click()
  await page.getByText('Diese Woche').waitFor()
  await shot(page, `history${suffix}`)
  await page.getByRole('tab', { name: 'Hasenbau' }).click()
  await page.getByText('Kleiderschrank').waitFor()
  await scrollTop(page)
  await shot(page, `burrow${suffix}`)
}

mkdirSync(OUT, { recursive: true })
const server = await serve()
const browser = await chromium.launch()
try {
  const page = await newPage(browser, 'light')
  await onboarding(page)
  await logDrinks(page)
  await page.reload()
  await page.getByTestId('today-total').waitFor()
  await shot(page, 'today')

  for (let i = 0; i < 3; i++) await button(page, '500 ml Wasser eintragen').click()
  await page.getByText('Ziel erreicht', { exact: false }).first().waitFor()
  await page.waitForTimeout(1500)
  await shot(page, 'today-goal')

  await seedHistory(page)
  await page.getByRole('tab', { name: 'Hasenbau' }).click()
  await page.getByRole('radio', { name: 'Schal', exact: true }).click()
  await page.getByRole('tab', { name: 'Heute' }).click()
  await tabs(page)
  const storage = await page.evaluate(() => localStorage.getItem('bunny-sip'))
  // STORAGE_OUT keeps the finished state for e2e/store-shots.mjs.
  if (process.env.STORAGE_OUT) writeFileSync(process.env.STORAGE_OUT, storage)

  const dark = await newPage(browser, 'dark', storage)
  await dark.goto(BASE)
  await dark.getByTestId('today-total').waitFor()
  await shot(dark, 'today-dark')
  await tabs(dark, '-dark')
  console.log(`\nAll screenshots in ${OUT}`)
} finally {
  await browser.close()
  server.close()
}
