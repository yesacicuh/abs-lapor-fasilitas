const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

let dbInstance = null;

function runQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      return resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      return resolve(row);
    });
  });
}

function allQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      return resolve(rows);
    });
  });
}

async function seedInitialData(db) {
  const userCount = await getQuery(db, 'SELECT COUNT(*) AS count FROM users');
  if (userCount.count === 0) {
    const userPassHash = await bcrypt.hash('rahasia123', 10);
    const adminPassHash = await bcrypt.hash('admin123', 10);

    await runQuery(
      db,
      'INSERT INTO users (id, username, password_hash, role) VALUES (?, ?, ?, ?)',
      ['usr-001', 'mahasiswa1', userPassHash, 'user']
    );
    await runQuery(
      db,
      'INSERT INTO users (id, username, password_hash, role) VALUES (?, ?, ?, ?)',
      ['adm-001', 'admin1', adminPassHash, 'admin']
    );
  }

  const facilityCount = await getQuery(db, 'SELECT COUNT(*) AS count FROM facilities');
  if (facilityCount.count === 0) {
    const initialFacilities = [
      ['FAC-01', 'Proyektor Ruang Kuliah 2.1', 'Gedung Fakultas Teknik Lt. 2', 'Elektronik', 'ACTIVE'],
      ['FAC-02', 'AC Laboratorium Jaringan', 'Gedung Lab Terpadu Lt. 3', 'Pendingin Ruangan', 'ACTIVE'],
      ['FAC-03', 'Papan Tulis Interaktif Aula', 'Gedung Rektorat Lt. 1', 'Inventaris Kelas', 'MAINTENANCE'],
      ['fac-101', 'Komputer Server Lab AI', 'Gedung Lab Terpadu Lt. 2', 'Komputer', 'ACTIVE'],
    ];

    for (const [id, name, location, category, status] of initialFacilities) {
      await runQuery(
        db,
        'INSERT INTO facilities (id, name, location, category, status) VALUES (?, ?, ?, ?, ?)',
        [id, name, location, category, status]
      );
    }
  }
}

async function initDatabase(customPath) {
  const dbPath = customPath || process.env.DB_PATH || path.join(__dirname, 'facilities.db');

  const db = await new Promise((resolve, reject) => {
    const conn = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
      return resolve(conn);
    });
  });

  await runQuery(
    db,
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'admin'))
    )`
  );

  await runQuery(
    db,
    `CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Umum',
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'MAINTENANCE')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  );

  await seedInitialData(db);
  dbInstance = db;
  return db;
}

function getDb() {
  if (!dbInstance) {
    throw new Error('Database belum diinisialisasi. Panggil initDatabase() terlebih dahulu.');
  }
  return dbInstance;
}

module.exports = {
  initDatabase,
  getDb,
  runQuery,
  getQuery,
  allQuery,
};