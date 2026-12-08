import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

const dbPath = process.env.DB_PATH || path.resolve('src/db/notifications.db');

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    ticket_id TEXT NOT NULL UNIQUE,
    facility_id TEXT NOT NULL,
    reporter_id TEXT NOT NULL,
    message TEXT NOT NULL,
    correlation_id TEXT,
    created_at TEXT NOT NULL
  );
`);

export function saveNotificationIdempotent({
  id,
  ticket_id,
  facility_id,
  reporter_id,
  message,
  correlation_id,
  created_at,
}) {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO notifications (
      id, ticket_id, facility_id, reporter_id, message, correlation_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    id,
    ticket_id,
    facility_id,
    reporter_id,
    message,
    correlation_id || null,
    created_at || new Date().toISOString()
  );

  return {
    inserted: result.changes > 0,
  };
}

export function getNotifications({ reporter_id, ticket_id } = {}) {
  if (reporter_id && ticket_id) {
    return db
      .prepare('SELECT * FROM notifications WHERE reporter_id = ? AND ticket_id = ? ORDER BY created_at DESC')
      .all(reporter_id, ticket_id);
  }
  if (reporter_id) {
    return db
      .prepare('SELECT * FROM notifications WHERE reporter_id = ? ORDER BY created_at DESC')
      .all(reporter_id);
  }
  if (ticket_id) {
    return db
      .prepare('SELECT * FROM notifications WHERE ticket_id = ? ORDER BY created_at DESC')
      .all(ticket_id);
  }
  return db.prepare('SELECT * FROM notifications ORDER BY created_at DESC').all();
}

export default db;