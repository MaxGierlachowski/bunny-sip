// Uploads the App Store texts and screenshots in store/metadata/ios and store/screenshots/ios to App Store Connect.
// Creates the App Store version from app/app.json if it does not exist yet. Never submits anything for review.
// Needs ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (content of the .p8 file). Run with Node 24: node store/scripts/upload-ios.mjs
import { createHash, createPrivateKey, sign } from 'node:crypto'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('../', import.meta.url).pathname
const META = join(ROOT, 'metadata/ios')
const SHOTS = join(ROOT, 'screenshots/ios')
const app = JSON.parse(readFileSync(join(ROOT, '../app/app.json'), 'utf8')).expo
const LOCALES = ['de-DE', 'en-US']
const read = (...path) => (existsSync(join(META, ...path)) ? readFileSync(join(META, ...path), 'utf8').trim() : undefined)

function token() {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' })}`
  const key = createPrivateKey(process.env.ASC_KEY_P8)
  return `${body}.${sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}

const auth = `Bearer ${token()}`
async function api(method, path, data) {
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method,
    headers: { Authorization: auth, 'Content-Type': 'application/json' },
    body: data && JSON.stringify({ data }),
  })
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`)
  return res.status === 204 ? null : (await res.json()).data
}
const rel = (type, id) => ({ data: { type, id } })

const [appRecord] = await api('GET', `apps?filter[bundleId]=${app.ios.bundleIdentifier}`)
console.log(`App ${appRecord.attributes.name} (${appRecord.id})`)

// App information: name, subtitle, privacy URL and categories.
const appInfos = await api('GET', `apps/${appRecord.id}/appInfos`)
const live = ['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE']
const appInfo = appInfos.find((info) => !live.includes(info.attributes.state ?? info.attributes.appStoreState)) ?? appInfos[0]
await api('PATCH', `appInfos/${appInfo.id}`, {
  type: 'appInfos',
  id: appInfo.id,
  relationships: { primaryCategory: rel('appCategories', 'HEALTH_AND_FITNESS'), secondaryCategory: rel('appCategories', 'LIFESTYLE') },
})
const infoLocs = await api('GET', `appInfos/${appInfo.id}/appInfoLocalizations`)
for (const locale of LOCALES) {
  const attributes = { name: read(locale, 'name.txt'), subtitle: read(locale, 'subtitle.txt'), privacyPolicyUrl: read(locale, 'privacy_url.txt') }
  const loc = infoLocs.find((l) => l.attributes.locale === locale)
  if (loc) await api('PATCH', `appInfoLocalizations/${loc.id}`, { type: 'appInfoLocalizations', id: loc.id, attributes })
  else await api('POST', 'appInfoLocalizations', { type: 'appInfoLocalizations', attributes: { locale, ...attributes }, relationships: { appInfo: rel('appInfos', appInfo.id) } })
  console.log(`✓ app info ${locale}`)
}

// The version for the next release, created once.
let [version] = await api('GET', `apps/${appRecord.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${app.version}`)
version ??= await api('POST', 'appStoreVersions', { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: app.version }, relationships: { app: rel('apps', appRecord.id) } })
await api('PATCH', `appStoreVersions/${version.id}`, { type: 'appStoreVersions', id: version.id, attributes: { copyright: read('copyright.txt') } })
console.log(`✓ version ${app.version} (${version.attributes.appStoreState})`)
const firstRelease = !(await api('GET', `apps/${appRecord.id}/appStoreVersions?filter[appStoreState]=READY_FOR_SALE`)).length

const versionLocs = await api('GET', `appStoreVersions/${version.id}/appStoreVersionLocalizations`)
for (const locale of LOCALES) {
  const attributes = {
    description: read(locale, 'description.txt'),
    keywords: read(locale, 'keywords.txt'),
    promotionalText: read(locale, 'promotional_text.txt'),
    supportUrl: read(locale, 'support_url.txt'),
    marketingUrl: read(locale, 'marketing_url.txt'),
    // Apple refuses release notes on the very first version.
    ...(firstRelease ? {} : { whatsNew: read(locale, 'release_notes.txt') }),
  }
  let loc = versionLocs.find((l) => l.attributes.locale === locale)
  if (loc) await api('PATCH', `appStoreVersionLocalizations/${loc.id}`, { type: 'appStoreVersionLocalizations', id: loc.id, attributes })
  else loc = await api('POST', 'appStoreVersionLocalizations', { type: 'appStoreVersionLocalizations', attributes: { locale, ...attributes }, relationships: { appStoreVersion: rel('appStoreVersions', version.id) } })
  await uploadScreenshots(loc.id, join(SHOTS, locale))
  console.log(`✓ texts and screenshots ${locale}`)
}

// Review notes; contact name, phone and e-mail stay as entered in App Store Connect.
const review = await api('GET', `appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => null)
const reviewAttributes = { notes: read('review_notes.txt'), demoAccountRequired: false }
if (review) await api('PATCH', `appStoreReviewDetails/${review.id}`, { type: 'appStoreReviewDetails', id: review.id, attributes: reviewAttributes })
else await api('POST', 'appStoreReviewDetails', { type: 'appStoreReviewDetails', attributes: reviewAttributes, relationships: { appStoreVersion: rel('appStoreVersions', version.id) } })
console.log('✓ review notes')

/** Replaces the 6.9 inch iPhone screenshots of one localization with the PNG files in dir, in file name order. */
async function uploadScreenshots(localizationId, dir) {
  const sets = await api('GET', `appStoreVersionLocalizations/${localizationId}/appScreenshotSets`)
  let set = sets.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_67')
  set ??= await api('POST', 'appScreenshotSets', { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: rel('appStoreVersionLocalizations', localizationId) } })
  for (const old of await api('GET', `appScreenshotSets/${set.id}/appScreenshots`)) await api('DELETE', `appScreenshots/${old.id}`)
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const bytes = readFileSync(join(dir, name))
    const shot = await api('POST', 'appScreenshots', { type: 'appScreenshots', attributes: { fileName: name, fileSize: bytes.length }, relationships: { appScreenshotSet: rel('appScreenshotSets', set.id) } })
    for (const op of shot.attributes.uploadOperations) {
      const headers = Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value]))
      const res = await fetch(op.url, { method: op.method, headers, body: bytes.subarray(op.offset, op.offset + op.length) })
      if (!res.ok) throw new Error(`upload ${name}: ${res.status}`)
    }
    const checksum = createHash('md5').update(bytes).digest('hex')
    await api('PATCH', `appScreenshots/${shot.id}`, { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: checksum } })
  }
}
