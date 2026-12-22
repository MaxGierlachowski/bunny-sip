/**
 * Runs inside the OpenPanel API image before the API starts (docker-compose.yml): the admin account, the project, its
 * API clients and the dashboards. Only adds what is missing, so changes made in OpenPanel stay.
 */
import { hashPassword as hashLogin } from '../auth/src/password'
import { hashPassword as hashSecret } from '../common/server/crypto'
import { DASHBOARDS } from './dashboards'
import { db } from './src/prisma-client'

const ORG = 'bunny-sip'
const PROJECT = 'bunny-sip'
/** Public: ships in the app (app/src/lib/analytics.ts), may only send events, never revenue. */
const APP_CLIENT = '7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a01'
/** The Bunny Sip server (server/src/analytics.ts), sends purchases with revenue. */
const SERVER_CLIENT = '7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a02'

const { ADMIN_EMAIL, ADMIN_PASSWORD, SERVER_CLIENT_SECRET } = process.env
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !SERVER_CLIENT_SECRET) throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD and SERVER_CLIENT_SECRET are required')

async function createAccount() {
  if (await db.user.count()) return
  const user = await db.user.create({
    data: {
      email: ADMIN_EMAIL!,
      firstName: 'Bunny Sip',
      accounts: { create: { provider: 'email', email: ADMIN_EMAIL, password: await hashLogin(ADMIN_PASSWORD!) } },
    },
  })
  // The owner has to be a member: OpenPanel deletes organizations without an admin.
  await db.organization.create({
    data: {
      id: ORG,
      name: 'Bunny Sip',
      timezone: 'Europe/Berlin',
      createdByUserId: user.id,
      members: { create: { email: ADMIN_EMAIL!, role: 'org:admin', userId: user.id } },
      projects: { create: { id: PROJECT, name: 'Bunny Sip', types: ['app', 'backend'] } },
    },
  })
}

async function saveClients() {
  const base = { organizationId: ORG, projectId: PROJECT, type: 'write' as const }
  const secret = await hashSecret(SERVER_CLIENT_SECRET!)
  await db.client.upsert({ where: { id: APP_CLIENT }, update: {}, create: { ...base, id: APP_CLIENT, name: 'App', ignoreCorsAndSecret: true } })
  await db.client.upsert({ where: { id: SERVER_CLIENT }, update: { secret }, create: { ...base, id: SERVER_CLIENT, name: 'Server', secret } })
}

async function createDashboards() {
  if (await db.dashboard.count({ where: { projectId: PROJECT } })) return
  for (const [name, reports] of Object.entries(DASHBOARDS)) {
    const dashboard = await db.dashboard.create({ data: { name, organizationId: ORG, projectId: PROJECT } })
    let [x, y, rowHeight] = [0, 0, 0]
    for (const { w, h, series, breakdowns = [], interval = 'day', range = '30d', ...report } of reports) {
      if (x + w > 12) [x, y, rowHeight] = [0, y + rowHeight, 0]
      const events = series.map((s, i) => ({ ...s, id: String.fromCharCode(65 + i) }))
      const layout = { create: { x, y, w, h, minW: 3, minH: 2 } }
      await db.report.create({ data: { ...report, events, breakdowns, interval, range, projectId: PROJECT, dashboardId: dashboard.id, layout } })
      x += w
      rowHeight = Math.max(rowHeight, h)
    }
  }
}

await createAccount()
await saveClients()
await createDashboards()
console.log('OpenPanel setup done')
process.exit(0)
