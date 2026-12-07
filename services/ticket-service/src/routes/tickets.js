const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { runQuery, getQuery, allQuery } = require('../db/database');
const { authenticateJwt, requireRole } = require('../middlewares/auth');
const { ProblemError } = require('../middlewares/problemHandler');
const { verifyFacility } = require('../services/facilityClient');
const { publishTicketResolved } = require('../services/rabbitmq');

const router = express.Router();

// Semua endpoint /tickets wajib membawa token JWT yang valid
router.use(authenticateJwt);

// 1. POST /tickets — Membuat tiket laporan kerusakan baru (Khusus role: user)
router.post('/', requireRole('user'), async (req, res, next) => {
  try {
    const { facility_id, title, description } = req.body || {};

    if (!facility_id || !title || !description) {
      throw new ProblemError({
        status: 400,
        title: 'Invalid Request Payload',
        detail: 'Field facility_id, title, dan description wajib diisi.',
        type: 'https://laporfasilitas.local/errors/validation-error',
      });
    }

    // Validasi sinkron ke facility-service dengan fallback PENDING_VERIFICATION
    const verification = await verifyFacility({
      facilityId: facility_id,
      token: req.rawToken,
      correlationId: req.correlationId,
      log: req.log,
    });

    const now = new Date().toISOString();
    const newTicket = {
      id: uuidv4(),
      facility_id: String(facility_id).trim(),
      reporter_id: req.user.id,
      title: String(title).trim(),
      description: String(description).trim(),
      status: 'OPEN',
      verification_status: verification.verificationStatus,
      created_at: now,
      updated_at: now,
    };

    await runQuery(
      `INSERT INTO tickets (id, facility_id, reporter_id, title, description, status, verification_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newTicket.id,
        newTicket.facility_id,
        newTicket.reporter_id,
        newTicket.title,
        newTicket.description,
        newTicket.status,
        newTicket.verification_status,
        newTicket.created_at,
        newTicket.updated_at,
      ]
    );

    req.log.info(
      { ticket_id: newTicket.id, verification_status: newTicket.verification_status },
      'Tiket laporan berhasil dibuat'
    );

    return res.status(201).json(newTicket);
  } catch (err) {
    return next(err);
  }
});

// 2. GET /tickets — Melihat daftar tiket (user: miliknya sendiri, admin: semua tiket)
router.get('/', async (req, res, next) => {
  try {
    let tickets;
    if (req.user.role === 'admin') {
      tickets = await allQuery('SELECT * FROM tickets ORDER BY created_at DESC');
    } else {
      tickets = await allQuery(
        'SELECT * FROM tickets WHERE reporter_id = ? ORDER BY created_at DESC',
        [req.user.id]
      );
    }

    return res.status(200).json(tickets);
  } catch (err) {
    return next(err);
  }
});

// 3. GET /tickets/:id — Melihat detail satu tiket
router.get('/:id', async (req, res, next) => {
  try {
    const ticket = await getQuery('SELECT * FROM tickets WHERE id = ?', [req.params.id]);

    if (!ticket) {
      throw new ProblemError({
        status: 404,
        title: 'Ticket Not Found',
        detail: `Tiket dengan ID '${req.params.id}' tidak ditemukan.`,
        type: 'https://laporfasilitas.local/errors/ticket-not-found',
      });
    }

    if (req.user.role !== 'admin' && ticket.reporter_id !== req.user.id) {
      throw new ProblemError({
        status: 403,
        title: 'Forbidden',
        detail: 'Anda tidak memiliki izin untuk melihat tiket milik pengguna lain.',
        type: 'https://laporfasilitas.local/errors/forbidden',
      });
    }

    return res.status(200).json(ticket);
  } catch (err) {
    return next(err);
  }
});

// 4. PATCH /tickets/:id/status — Mengubah status tiket (Khusus role: admin)
router.patch('/:id/status', requireRole('admin'), async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const allowedTransitions = {
      OPEN: ['IN_PROGRESS', 'RESOLVED'],
      IN_PROGRESS: ['RESOLVED'],
      RESOLVED: [],
    };

    if (!status || !['IN_PROGRESS', 'RESOLVED'].includes(status)) {
      throw new ProblemError({
        status: 400,
        title: 'Invalid Status Value',
        detail: 'Status harus bernilai IN_PROGRESS atau RESOLVED.',
        type: 'https://laporfasilitas.local/errors/validation-error',
      });
    }

    const ticket = await getQuery('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) {
      throw new ProblemError({
        status: 404,
        title: 'Ticket Not Found',
        detail: `Tiket dengan ID '${req.params.id}' tidak ditemukan.`,
        type: 'https://laporfasilitas.local/errors/ticket-not-found',
      });
    }

    if (!allowedTransitions[ticket.status].includes(status)) {
      throw new ProblemError({
        status: 400,
        title: 'Invalid Status Transition',
        detail: `Status tiket tidak dapat diubah dari '${ticket.status}' menjadi '${status}'.`,
        type: 'https://laporfasilitas.local/errors/invalid-transition',
      });
    }

    const updatedAt = new Date().toISOString();
    await runQuery('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?', [
      status,
      updatedAt,
      ticket.id,
    ]);

    const updatedTicket = {
      ...ticket,
      status,
      updated_at: updatedAt,
    };

    req.log.info({ ticket_id: ticket.id, old_status: ticket.status, new_status: status }, 'Status tiket diperbarui');

    // Terbitkan event asinkron ke RabbitMQ jika status berubah menjadi RESOLVED
    if (status === 'RESOLVED') {
      await publishTicketResolved({
        ticket: updatedTicket,
        correlationId: req.correlationId,
        log: req.log,
      });
    }

    return res.status(200).json(updatedTicket);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;