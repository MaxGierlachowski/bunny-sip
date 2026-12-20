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

    -- Friends: an open request is one row from the requester, a friendship two rows (one per side).
    CREATE TABLE IF NOT EXISTS friend_requests (
      from_id TEXT NOT NULL,
      to_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (from_id, to_id)
    );
    CREATE INDEX IF NOT EXISTS friend_requests_to ON friend_requests (to_id);
    CREATE TABLE IF NOT EXISTS friends (
      user_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, friend_id)
    );
    CREATE INDEX IF NOT EXISTS friends_friend ON friends (friend_id);

    -- Today's FriendStatus of each user, as the phone sent it.
    CREATE TABLE IF NOT EXISTS friend_status (
      user_id TEXT PRIMARY KEY,
      json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY,
      from_id TEXT NOT NULL,
      to_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS gifts_from ON gifts (from_id, created_at);
    CREATE INDEX IF NOT EXISTS gifts_to ON gifts (to_id, created_at);

    -- Support chat (server/src/support.ts): a random device id per install, its Chatwoot contact and push token.
    CREATE TABLE IF NOT EXISTS support_devices (
      device_id TEXT PRIMARY KEY,
      source_id TEXT,
      push_token TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      platform TEXT NOT NULL,
      lang TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS push_tokens_user ON push_tokens (user_id);

    -- Friend pushes sent, for throttling (key: the dayKey of goal pushes, '' otherwise).
    CREATE TABLE IF NOT EXISTS push_log (
      from_id TEXT NOT NULL,
      to_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      key TEXT NOT NULL,
      sent_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS push_log_pair ON push_log (from_id, to_id, kind, key, sent_at);
    CREATE INDEX IF NOT EXISTS push_log_to ON push_log (to_id);

    -- Store (server/src/store.ts). Every RevenueCat webhook event once; user_id is null for unknown (anonymous) app user ids.
    CREATE TABLE IF NOT EXISTS store_events (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      user_id TEXT,
      json TEXT NOT NULL,
      received_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS store_events_user ON store_events (user_id);
    -- updated: event time in ms, older events do not overwrite newer ones.
    CREATE TABLE IF NOT EXISTS plus_status (
      user_id TEXT PRIMARY KEY,
      active INTEGER NOT NULL,
      until TEXT,
      plan TEXT,
      trial INTEGER NOT NULL,
      updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS store_purchases (
      transaction_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product TEXT NOT NULL,
      coins INTEGER NOT NULL,
      boxes INTEGER NOT NULL,
      sandbox INTEGER NOT NULL,
      refunded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS store_purchases_user ON store_purchases (user_id);
    -- Monthly Plus coins, one row per calendar month (UTC "YYYY-MM").
    CREATE TABLE IF NOT EXISTS plus_coins (
      user_id TEXT NOT NULL,
      month TEXT NOT NULL,
      coins INTEGER NOT NULL,
      PRIMARY KEY (user_id, month)
    );
    CREATE TABLE IF NOT EXISTS box_opens (
      user_id TEXT NOT NULL,
      source TEXT NOT NULL,
      item TEXT,
      rarity TEXT NOT NULL,
      coins INTEGER NOT NULL,
      opened_at TEXT NOT NULL,
      PRIMARY KEY (user_id, source)
    );
  `)
  return db
}

/**
 * Deletes expired sessions and device codes (Better Auth only drops them when they are used again), old push log rows and
 * month old store events of unknown (anonymous) RevenueCat users.
 */
export function purgeExpired(db: Db, now = new Date()) {
  const cutoff = now.toISOString()
  db.prepare('DELETE FROM "session" WHERE "expiresAt" < ?').run(cutoff)
  db.prepare('DELETE FROM "deviceCode" WHERE "expiresAt" < ?').run(cutoff)
  // Throttles look back two hours at most, goal pushes one local day.
  db.prepare('DELETE FROM push_log WHERE sent_at < ?').run(new Date(now.getTime() - 3 * 24 * 3600_000).toISOString())
  const monthAgo = new Date(now.getTime() - 30 * 24 * 3600_000).toISOString()
  db.prepare('DELETE FROM store_events WHERE user_id IS NULL AND received_at < ?').run(monthAgo)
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
