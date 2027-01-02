// Store screenshots in German and English from the web build, using the state that e2e/screens.mjs left behind.
// From app/, after `npx expo export -p web` (with EXPO_PUBLIC_PURCHASES=on the Plus screen is added):
//   STORAGE_OUT=/tmp/bunny-state.json NODE_PATH=$(npm root -g) OUT=/tmp/tour node e2e/screens.mjs
//   STATE=/tmp/bunny-state.json NODE_PATH=$(npm root -g) node e2e/store-shots.mjs
// Writes ../store/screenshots/{ios,android}/<locale>/NN-<screen>.png:
// iPhone 6.9 inch (1320 x 2868) and Android phone (1080 x 1920).
import { execSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const here = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(here, '../dist')
const OUT = resolve(here, '../../store/screenshots')
const STATE = readFileSync(process.env.STATE, 'utf8')
// The tour runs in German; its cup names in English for the English screenshots.
const CUPS = { Glas: 'Glass', Tasse: 'Mug', Flasche: 'Bottle' }
const stateFor = (locale) => (locale === 'en-US' ? STATE.replace(/\b(Glas|Tasse|Flasche)\b/g, (name) => CUPS[name]) : STATE)
const NOW = new Date('2027-02-11T14:30:00+01:00')

const DEVICES = {
  ios: { width: 440, height: 956, scale: 3 },
  android: { width: 405, height: 720, scale: 1080 / 405 },
}
const LOCALES = ['de-DE', 'en-US']
// Path, file name and color scheme of each screen, in store order.
const SCREENS = [
  ['/', 'today', 'light'],
  ['/drink', 'drink-sheet', 'light'],
  ['/history', 'history', 'light'],
  ['/burrow', 'burrow', 'light'],
  ...(process.env.EXPO_PUBLIC_PURCHASES === 'on' ? [['/plus', 'plus', 'light']] : []),
  ['/', 'today-dark', 'dark'],
]

const { chromium } = (() => {
  try {
    return require('playwright')
  } catch {
    return require(join(execSync('npm root -g').toString().trim(), 'playwright'))
  }
})()

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' }
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    const file = path.startsWith(DIST) && existsSync(path) && statSync(path).isFile() ? path : join(DIST, 'index.html')
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  return new Promise((ok) => server.listen(0, () => ok(server)))
}

const server = await serve()
const base = `http://localhost:${server.address().port}`
const browser = await chromium.launch()
try {
  for (const [platform, device] of Object.entries(DEVICES)) {
    for (const locale of LOCALES) {
      const dir = join(OUT, platform, locale)
      mkdirSync(dir, { recursive: true })
      for (const [i, [path, name, colorScheme]] of SCREENS.entries()) {
        const context = await browser.newContext({
          viewport: { width: device.width, height: device.height },
          deviceScaleFactor: device.scale,
          reducedMotion: 'reduce',
          colorScheme,
          locale,
          timezoneId: 'Europe/Berlin',
        })
        await context.addInitScript((value) => localStorage.setItem('bunny-sip', value), stateFor(locale))
        const page = await context.newPage()
        await page.clock.setFixedTime(NOW)
        await page.goto(base + path)
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(2500)
        // The web build renders as Android; the iPhone app has no home screen widget, so its Plus benefit goes (benefits.tsx).
        if (platform === 'ios') await page.locator('[aria-label^="Trinken direkt im Widget"], [aria-label^="Log right from the widget"]').evaluateAll((rows) => rows.forEach((row) => row.remove()))
        const file = join(dir, `${String(i + 1).padStart(2, '0')}-${name}.png`)
        await page.screenshot({ path: file })
        console.log(`✓ ${platform} ${locale} ${name}`)
        await context.close()
      }
    }
  }
} finally {
  await browser.close()
  server.close()
}
