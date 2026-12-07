const express = require('express');
const { correlationMiddleware } = require('./middlewares/correlation');
const { errorHandler, sendProblem } = require('./middlewares/problemHandler');
const ticketRoutes = require('./routes/tickets');

const app = express();

app.use(express.json());
app.use(correlationMiddleware);

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'ticket-service' });
});

app.use('/tickets', ticketRoutes);

// Fallback jika route tidak ditemukan (RFC 9457)
app.use((req, res) => {
  sendProblem(res, req, {
    status: 404,
    title: 'Endpoint Not Found',
    detail: `Route ${req.method} ${req.originalUrl} tidak tersedia.`,
    type: 'https://laporfasilitas.local/errors/not-found',
  });
});

app.use(errorHandler);

module.exports = app;