import { chmodSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/** Opens the SQLite database in DATA_DIR (":memory:" in tests) and applies the sync schema. Better Auth adds its own tables. */
export function openDb(dataDir = process.env.DATA_DIR ?? './data') {
  let file = ':memory:'
  if (dataDir !== ':memory:') {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 })
    file = join(dataDir, 'bunny-sip.db')
  }
  const db = new DatabaseSync(file)
  // Password hashes and session tokens: readable by the server user only (WAL files inherit this mode).
  if (file !== ':memory:') chmodSync(file, 0o600)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS entries (
      user_id TEXT NOT NULL,
      id TEXT NOT NULL,
      drink TEXT NOT NULL,
      amount_ml INTEGER NOT NULL,
      logged_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      version INTEGER NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE INDEX IF NOT EXISTS entries_user_version ON entries (user_id, version);

    CREATE TABLE IF NOT EXISTS settings (
      user_id TEXT PRIMARY KEY,
      json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      version INTEGER NOT NULL
    );

    -- Sync cursors point into a monotonically increasing version per user, so a cursor tells nothing about other users.
    -- sync_version is the old server wide counter, now frozen: new user counters start above it, above every cursor
    -- a client may still hold from before.
    CREATE TABLE IF NOT EXISTS sync_version (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      value INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO sync_version (id, value) VALUES (1, 0);
    CREATE TABLE IF NOT EXISTS user_version (
      user_id TEXT PRIMARY KEY,
      value INTEGER NOT NULL
    );
  `)
  return db
}

/** Deletes expired sessions and device codes (Better Auth only drops them when they are used again). */
export function purgeExpired(db: Db, now = new Date()) {
  const cutoff = now.toISOString()
  db.prepare('DELETE FROM "session" WHERE "expiresAt" < ?').run(cutoff)
  db.prepare('DELETE FROM "deviceCode" WHERE "expiresAt" < ?').run(cutoff)
}

export type Db = ReturnType<typeof openDb>

/** Runs fn in a transaction. node:sqlite is synchronous, so nothing interleaves inside fn. */
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
