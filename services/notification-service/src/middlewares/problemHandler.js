import logger from '../logger.js';

export class ProblemError extends Error {
  constructor({ status = 500, title, detail, type = 'about:blank' }) {
    super(detail || title);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.type = type;
  }
}

export function notFoundHandler(req, res, next) {
  next(
    new ProblemError({
      status: 404,
      title: 'Resource Not Found',
      detail: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
      type: 'https://laporfasilitas.local/problems/not-found',
    })
  );
}

// eslint-disable-next-line no-unused-vars
export function problemHandler(err, req, res, next) {
  const status = err.status || 500;
  const title = err.title || 'Internal Server Error';
  const detail = err.detail || err.message || 'Terjadi kesalahan pada server.';
  const type = err.type || 'about:blank';
  const correlationId = req.correlationId || null;

  const log = req.log || logger;
  log.error({ err, status, correlation_id: correlationId }, detail);

  res
    .status(status)
    .type('application/problem+json')
    .json({
      type,
      title,
      status,
      detail,
      instance: req.originalUrl,
      correlation_id: correlationId,
    });
}