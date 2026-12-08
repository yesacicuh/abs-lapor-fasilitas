import express from 'express';
import { getNotifications } from '../db/database.js';

const router = express.Router();

router.get('/', (req, res, next) => {
  try {
    const { reporter_id, ticket_id } = req.query;
    const notifications = getNotifications({ reporter_id, ticket_id });

    req.log.info(
      { count: notifications.length, reporter_id: reporter_id || null, ticket_id: ticket_id || null },
      'Mengambil daftar notifikasi'
    );

    res.status(200).json({
      data: notifications,
      total: notifications.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;