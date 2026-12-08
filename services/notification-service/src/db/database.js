import initSqlJs from 'sql.js';
import path from 'node:path';
import fs from 'node:fs';

const dbPath = process.env.DB_PATH || path.resolve('src/db/notifications.db');
const SQL = await initSqlJs();

let db;
if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
  const fileBuffer = fs.readFileSync(dbPath);
  db = new SQL.Database(fileBuffer);
} else {
  db = new SQL.Database();
}

function persistDb() {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, Buffer.from(db.export()));
  }
}

db.run(`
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
persistDb();

export function saveNotificationIdempotent({
  id,
  ticket_id,
  facility_id,
  reporter_id,
  message,
  correlation_id,
  created_at,
}) {
  db.run(
    `INSERT OR IGNORE INTO notifications (
      id, ticket_id, facility_id, reporter_id, message, correlation_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      ticket_id,
      facility_id,
      reporter_id,
      message,
      correlation_id || null,
      created_at || new Date().toISOString(),
    ]
  );

  const inserted = db.getRowsModified() > 0;
  if (inserted) {
    persistDb();
  }

  return { inserted };
}

export function getNotifications({ reporter_id, ticket_id } = {}) {
  let query = 'SELECT * FROM notifications';
  const params = [];

  if (reporter_id && ticket_id) {
    query += ' WHERE reporter_id = ? AND ticket_id = ?';
    params.push(reporter_id, ticket_id);
  } else if (reporter_id) {
    query += ' WHERE reporter_id = ?';
    params.push(reporter_id);
  } else if (ticket_id) {
    query += ' WHERE ticket_id = ?';
    params.push(ticket_id);
  }

  query += ' ORDER BY created_at DESC';

  const stmt = db.prepare(query);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

export default db;