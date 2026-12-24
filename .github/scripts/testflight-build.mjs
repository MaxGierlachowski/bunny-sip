// Waits until testers can install build BUILD_NUMBER from TestFlight, then prints {"build":<number>} of the newest
// installable build. Installed TestFlight copies read it to offer the update (docs/updates.md). Only reads from Apple.
// Needs ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (content of the .p8 file). Run with Node 24.
import { createPrivateKey, sign } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

const APP_ID = '6849896880'
const POLL_MS = Number(process.env.POLL_MS ?? 60_000)
const ATTEMPTS = 90
const { BUILD_NUMBER, ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env
if (!/^\d+$/.test(BUILD_NUMBER ?? '')) throw new Error('BUILD_NUMBER is missing')

// Apple accepts a token for at most 20 minutes, so every request signs its own.
function token() {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`
  return `${body}.${sign('sha256', Buffer.from(body), { key: createPrivateKey(ASC_KEY_P8), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}

/** The latest builds with their processing state and what internal testers see. */
async function latestBuilds() {
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=20&include=buildBetaDetail`, {
    headers: { Authorization: `Bearer ${token()}` },
  })
  if (!res.ok) throw new Error(`App Store Connect answered ${res.status}`)
  const { data, included = [] } = await res.json()
  return data.map(({ attributes, relationships }) => {
    const beta = included.find((i) => i.type === 'buildBetaDetails' && i.id === relationships.buildBetaDetail?.data?.id)
    return { number: Number(attributes.version), processing: attributes.processingState, expired: attributes.expired, testing: beta?.attributes.internalBuildState }
  })
}

let state = 'not listed yet'
for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
  if (attempt) await sleep(POLL_MS)
  let builds
  try {
    builds = await latestBuilds()
  } catch (error) {
    console.error(String(error))
    continue
  }
  const own = builds.find((b) => b.number === Number(BUILD_NUMBER))
  if (['FAILED', 'INVALID'].includes(own?.processing)) throw new Error(`Apple rejected build ${BUILD_NUMBER} (${own.processing})`)
  state = own ? `${own.processing}, ${own.testing}` : state
  console.error(`Build ${BUILD_NUMBER}: ${state}`)
  // A newer build that is already out counts too, so a slow run never publishes an older number over it.
  const newest = Math.max(...builds.filter((b) => b.processing === 'VALID' && !b.expired && b.testing === 'IN_BETA_TESTING').map((b) => b.number))
  if (newest >= Number(BUILD_NUMBER)) {
    console.log(JSON.stringify({ build: newest }))
    process.exit()
  }
}
throw new Error(`Build ${BUILD_NUMBER} did not reach the internal testers in time (${state}). Is it assigned to a tester group?`)
