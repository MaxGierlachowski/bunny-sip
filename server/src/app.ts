import { Hono } from 'hono'
import type { Db } from './db.ts'

export function createApp(db: Db) {
  const app = new Hono()
  app.get('/api/health', (c) => c.json({ ok: true, db: db.isOpen }))
  return app
}
