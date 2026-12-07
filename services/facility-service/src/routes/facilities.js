const express = require('express');
const crypto = require('crypto');
const { getDb, allQuery, getQuery, runQuery } = require('../db/database');
const { authenticateJwt, requireRole } = require('../middlewares/auth');
const { ProblemError } = require('../middlewares/problemHandler');

const router = express.Router();

// Semua endpoint /facilities wajib menyertakan token JWT yang valid
router.use(authenticateJwt);

// 1. GET /facilities — Menampilkan seluruh daftar fasilitas (akses user & admin)
router.get('/', async (_req, res, next) => {
  try {
    const db = getDb();
    const facilities = await allQuery(
      db,
      'SELECT id, name, location, category, status, created_at FROM facilities ORDER BY id ASC'
    );
    return res.status(200).json(facilities);
  } catch (err) {
    return next(err);
  }
});

// 2. GET /facilities/:id — Mengambil detail satu fasilitas (dipanggil sinkron oleh ticket-service)
router.get('/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const facility = await getQuery(
      db,
      'SELECT id, name, location, category, status, created_at FROM facilities WHERE id = ?',
      [req.params.id]
    );

    if (!facility) {
      return next(
        new ProblemError({
          status: 404,
          title: 'Facility Not Found',
          detail: `Fasilitas dengan ID '${req.params.id}' tidak ditemukan.`,
          type: 'https://laporfasilitas.local/errors/facility-not-found',
        })
      );
    }

    return res.status(200).json(facility);
  } catch (err) {
    return next(err);
  }
});

// 3. POST /facilities — Menambah fasilitas baru (khusus role: admin)
router.post('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, location, category = 'Umum', status = 'ACTIVE' } = req.body || {};

    if (!name || !location) {
      return next(
        new ProblemError({
          status: 400,
          title: 'Invalid Request Payload',
          detail: 'Field name dan location wajib diisi.',
          type: 'https://laporfasilitas.local/errors/validation-error',
        })
      );
    }

    if (!['ACTIVE', 'MAINTENANCE'].includes(status)) {
      return next(
        new ProblemError({
          status: 400,
          title: 'Invalid Facility Status',
          detail: 'Status fasilitas hanya boleh bernilai ACTIVE atau MAINTENANCE.',
          type: 'https://laporfasilitas.local/errors/validation-error',
        })
      );
    }

    const id = `fac-${crypto.randomUUID().slice(0, 8)}`;
    const db = getDb();

    await runQuery(
      db,
      'INSERT INTO facilities (id, name, location, category, status) VALUES (?, ?, ?, ?, ?)',
      [id, name.trim(), location.trim(), category.trim(), status]
    );

    const created = await getQuery(
      db,
      'SELECT id, name, location, category, status, created_at FROM facilities WHERE id = ?',
      [id]
    );

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;