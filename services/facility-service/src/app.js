const express = require('express');
const { correlationMiddleware } = require('./middlewares/correlation');
const { ProblemError, problemHandler } = require('./middlewares/problemHandler');
const authRoutes = require('./routes/auth');
const facilityRoutes = require('./routes/facilities');

const app = express();

app.use(express.json());
app.use(correlationMiddleware);

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'facility-service' });
});

app.use('/auth', authRoutes);
app.use('/facilities', facilityRoutes);

app.use((req, _res, next) => {
  next(
    new ProblemError({
      status: 404,
      title: 'Endpoint Not Found',
      detail: `Route ${req.method} ${req.originalUrl} tidak ditemukan.`,
      type: 'https://laporfasilitas.local/errors/not-found',
    })
  );
});

app.use(problemHandler);

module.exports = app;