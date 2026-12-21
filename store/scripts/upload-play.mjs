// Uploads the Play store listing (texts in store/metadata/android, graphics in store/graphics, phone screenshots in
// store/screenshots/android) in one edit and commits it. Touches no track and no release.
// Needs PLAY_SERVICE_ACCOUNT_JSON (the key file's content). Run with Node 24: node store/scripts/upload-play.mjs
import { createSign } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('../', import.meta.url).pathname
const META = join(ROOT, 'metadata/android')
const PACKAGE = JSON.parse(readFileSync(join(ROOT, '../app/app.json'), 'utf8')).expo.android.package
const LOCALES = ['de-DE', 'en-US']
const read = (...path) => readFileSync(join(META, ...path), 'utf8').trim()

async function token() {
  const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON)
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const claims = { iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: account.token_uri, iat: now, exp: now + 3600 }
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64(claims)}`
  const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(account.private_key, 'base64url')}`
  const res = await fetch(account.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) })
  if (!res.ok) throw new Error(`token: ${res.status} ${await res.text()}`)
  return (await res.json()).access_token
}

const auth = `Bearer ${await token()}`
const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/edits`
async function api(method, url, body, type = 'application/json') {
  const res = await fetch(url, { method, headers: { Authorization: auth, 'Content-Type': type }, body: type === 'application/json' && body ? JSON.stringify(body) : body })
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${await res.text()}`)
  return res.status === 204 ? null : res.json()
}
const upload = (edit, locale, imageType, file) =>
  api('POST', `${base.replace('/androidpublisher/v3', '/upload/androidpublisher/v3')}/${edit}/listings/${locale}/${imageType}?uploadType=media`, readFileSync(file), 'image/png')

const { id: edit } = await api('POST', base)
// Start from a clean slate, so only German and English listings remain (the Console started with en-GB).
await api('DELETE', `${base}/${edit}/listings`)
await api('PUT', `${base}/${edit}/details`, { defaultLanguage: 'de-DE', contactEmail: read('contact_email.txt'), contactWebsite: read('contact_website.txt') })
for (const locale of LOCALES) {
  const listing = { language: locale, title: read(locale, 'title.txt'), shortDescription: read(locale, 'short_description.txt'), fullDescription: read(locale, 'full_description.txt') }
  await api('PUT', `${base}/${edit}/listings/${locale}`, listing)
  for (const type of ['icon', 'featureGraphic', 'phoneScreenshots']) await api('DELETE', `${base}/${edit}/listings/${locale}/${type}`)
  await upload(edit, locale, 'icon', join(ROOT, 'graphics/icon-512.png'))
  await upload(edit, locale, 'featureGraphic', join(ROOT, 'graphics/feature-graphic.png'))
  const dir = join(ROOT, 'screenshots/android', locale)
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) await upload(edit, locale, 'phoneScreenshots', join(dir, name))
  console.log(`✓ listing ${locale}`)
}
await api('POST', `${base}/${edit}:commit`)
console.log(`✓ edit ${edit} committed`)
