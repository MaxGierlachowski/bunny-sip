/**
 * Bunny Sip's dashboards in the shared OpenPanel. Events: docs/analytics.md. Run once inside the API container of the
 * shared OpenPanel, see docs/analytics.md. Does nothing when the project has dashboards, so changes made in OpenPanel stay.
 */
import { db } from './src/prisma-client'

type Filter = { name: string; operator: 'is' | 'isNot'; value: string[] }
type Series = { type: 'event'; name: string; displayName: string; segment: string; property?: string; filters: Filter[] }
type Report = {
  name: string
  chartType: 'linear' | 'bar' | 'metric' | 'funnel' | 'retention' | 'histogram' | 'pie'
  series: Series[]
  breakdowns?: { name: string }[]
  interval?: 'day' | 'week' | 'month'
  range?: string
  unit?: string
  options?: object
  /** 'count' shows distinct users over the whole range, the default adds up the days. */
  metric?: 'sum' | 'count'
  /** Grid size, 12 columns. */
  w: number
  h: number
}

const event = (name: string, displayName: string, filters: Record<string, string> = {}, segment = 'event', property?: string): Series => ({
  type: 'event',
  name,
  displayName,
  segment,
  property,
  filters: Object.entries(filters).map(([key, value]) => ({ name: `properties.${key}`, operator: 'is', value: [value] })),
})
const users = (name: string, displayName: string, filters?: Record<string, string>) => event(name, displayName, filters, 'user')
/** Retention reports read the event name from the first filter. */
const retained = (name: string): Series => ({ ...event('*', name), filters: [{ name: 'name', operator: 'is', value: [name] }] })
const by = (property: string) => [{ name: `properties.${property}` }]

/** A tile with one number. */
const metric = (name: string, series: Series): Report => ({
  name,
  chartType: 'metric',
  series: [series],
  metric: series.segment === 'user' ? 'count' : 'sum',
  w: 3,
  h: 2,
})
/** A funnel per person; `days` is the time from the first to the last step. */
const funnel = (name: string, days: number, series: Series[], breakdowns?: Report['breakdowns']): Report => ({
  name,
  chartType: 'funnel',
  series,
  breakdowns,
  options: { type: 'funnel', funnelGroup: 'profile_id', funnelWindow: days * 24 },
  w: breakdowns ? 12 : 6,
  h: 7,
})
const chart = (name: string, chartType: Report['chartType'], series: Series[], more: Partial<Report> = {}): Report => ({ name, chartType, series, w: 6, h: 4, ...more })

const step = (name: string, label: string) => event('onboarding_step', label, { step: name })
const revenue = event('revenue', 'Umsatz (US Cent)', {}, 'property_sum', 'revenue')

const DASHBOARDS: Record<string, Report[]> = {
  Überblick: [
    metric('Neue Nutzer', users('app_installed', 'Neue Nutzer')),
    metric('Aktive Nutzer', users('app_opened', 'Aktive Nutzer')),
    metric('App Starts', event('app_opened', 'App Starts')),
    metric('Getränke eingetragen', event('drink_logged', 'Getränke')),
    chart('Aktive und neue Nutzer pro Tag', 'linear', [users('app_opened', 'Aktiv'), users('app_installed', 'Neu')], { w: 12 }),
    chart('Kommen Nutzer wieder?', 'retention', [retained('app_installed'), retained('app_opened')], { w: 12, h: 7, options: { type: 'retention', criteria: 'on_or_after' } }),
    chart('Nutzer nach Abo', 'pie', [users('app_opened', 'Nutzer')], { breakdowns: by('plus') }),
    chart('Nutzer nach Plattform', 'pie', [users('app_opened', 'Nutzer')], { breakdowns: [{ name: 'os' }] }),
    chart('Nutzer nach App Version', 'bar', [users('app_opened', 'Nutzer')], { breakdowns: by('release') }),
    chart('Meistbesuchte Screens', 'bar', [event('screen_view', 'Aufrufe')], { breakdowns: [{ name: 'path' }] }),
  ],
  Funnels: [
    funnel('Onboarding', 1, [
      event('app_installed', 'Installiert'),
      step('hello', 'Hallo'),
      step('goal', 'Ziel'),
      step('rhythm', 'Tagesrhythmus'),
      step('reminders', 'Erinnerungen'),
      step('plan', 'Dein Plan'),
      event('onboarding_completed', 'Fertig'),
    ]),
    funnel('Paywall', 1, [
      event('paywall_viewed', 'Vorteile gesehen'),
      event('paywall_plans_viewed', 'Pläne gesehen'),
      event('purchase_started', 'Kaufen getippt', { kind: 'plan' }),
      event('purchase_completed', 'Gekauft', { kind: 'plan' }),
    ]),
    funnel('Aktivierung in der ersten Woche', 7, [
      event('app_installed', 'Installiert'),
      event('onboarding_completed', 'Onboarding fertig'),
      event('drink_logged', 'Erstes Getränk'),
      event('goal_reached', 'Erstes Ziel geschafft'),
    ]),
    funnel('Von der Testwoche zum Abo', 30, [
      event('paywall_plans_viewed', 'Pläne gesehen'),
      event('trial_started', 'Testwoche gestartet'),
      event('trial_converted', 'Zahlendes Abo'),
      event('subscription_renewed', 'Verlängert'),
    ]),
    funnel('Plus Sheet (angetipptes Teil)', 1, [
      event('plus_sheet_viewed', 'Sheet gesehen'),
      event('purchase_started', 'Kaufen getippt', { kind: 'plan' }),
      event('purchase_completed', 'Gekauft', { kind: 'plan' }),
    ]),
    funnel('Shop (Münzen und Boxen)', 1, [
      event('shop_viewed', 'Shop gesehen'),
      event('purchase_started', 'Kaufen getippt', { kind: 'product' }),
      event('purchase_completed', 'Gekauft', { kind: 'product' }),
    ]),
    funnel('Paywall nach Auslöser', 1, [
      event('paywall_viewed', 'Vorteile gesehen'),
      event('paywall_plans_viewed', 'Pläne gesehen'),
      event('purchase_started', 'Kaufen getippt'),
      event('purchase_completed', 'Gekauft'),
    ], by('placement')),
    chart('Wo wird die Paywall geschlossen?', 'bar', [event('paywall_closed', 'Geschlossen')], { breakdowns: by('step') }),
    chart('Kauf abgebrochen oder fehlgeschlagen', 'linear', [event('purchase_cancelled', 'Abgebrochen'), event('purchase_failed', 'Fehlgeschlagen')]),
  ],
  'Umsatz und Abos': [
    metric('Umsatz (US Cent)', revenue),
    metric('Neue Testwochen', event('trial_started', 'Testwochen')),
    metric('Neue zahlende Abos', event('subscription_started', 'Direkt gekauft')),
    metric('Aus Testwoche gewonnen', event('trial_converted', 'Gewonnen')),
    chart('Umsatz pro Tag (US Cent)', 'histogram', [revenue], { w: 12 }),
    chart('Umsatz nach Produkt', 'bar', [revenue], { breakdowns: by('product') }),
    chart('Umsatz nach Store', 'pie', [revenue], { breakdowns: by('store') }),
    chart('Abos: gewonnen und verloren', 'linear', [
      event('trial_started', 'Testwoche'),
      event('subscription_started', 'Gekauft'),
      event('trial_converted', 'Umgewandelt'),
      event('subscription_cancelled', 'Gekündigt'),
      event('subscription_expired', 'Abgelaufen'),
    ], { w: 12 }),
    chart('Neue Abos nach Plan', 'bar', [event('trial_started', 'Testwoche'), event('subscription_started', 'Gekauft')], { breakdowns: by('plan') }),
    chart('Kündigungsgründe', 'bar', [event('subscription_cancelled', 'Gekündigt')], { breakdowns: by('reason') }),
  ],
  Nutzung: [
    chart('Ziel erreicht pro Tag', 'linear', [users('drink_logged', 'Hat getrunken'), users('goal_reached', 'Ziel erreicht')], { w: 12 }),
    chart('Beliebteste Teile', 'bar', [event('item_bought', 'Gekauft')], { breakdowns: by('item') }),
    chart('Geöffnete Boxen nach Seltenheit', 'pie', [event('box_opened', 'Boxen')], { breakdowns: by('rarity') }),
    chart('Erinnerungen im Onboarding', 'pie', [event('reminders_answered', 'Antworten')], { breakdowns: by('granted') }),
    chart('Konten', 'linear', [event('signed_up', 'Registriert'), event('signed_in', 'Angemeldet')]),
  ],
}

const PROJECT = process.env.PROJECT_ID || 'bunny-sip'
const { organizationId } = await db.project.findUniqueOrThrow({ where: { id: PROJECT } })

if (await db.dashboard.count({ where: { projectId: PROJECT } })) {
  console.log(`${PROJECT} has dashboards already`)
  process.exit(0)
}
for (const [name, reports] of Object.entries(DASHBOARDS)) {
  const dashboard = await db.dashboard.create({ data: { name, organizationId, projectId: PROJECT } })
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
console.log(`Dashboards created for ${PROJECT}`)
process.exit(0)
