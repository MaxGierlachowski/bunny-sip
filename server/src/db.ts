import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/** Opens the SQLite database in DATA_DIR (":memory:" in tests) and applies the schema. */
export function openDb(dataDir = process.env.DATA_DIR ?? './data') {
  let file = ':memory:'
  if (dataDir !== ':memory:') {
    mkdirSync(dataDir, { recursive: true })
    file = join(dataDir, 'bunny-sip.db')
  }
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  return db
}

export type Db = ReturnType<typeof openDb>
