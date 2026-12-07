class ProblemError extends Error {
  constructor({ status, title, detail, type = 'about:blank' }) {
    super(detail);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.type = type;
  }
}

function problemHandler(err, req, res, _next) {
  const status = err.status || 500;
  const payload = {
    type: err.type || 'https://laporfasilitas.local/errors/internal-server-error',
    title: err.title || 'Internal Server Error',
    status,
    detail: err.detail || err.message || 'Terjadi kesalahan pada server.',
    instance: req.originalUrl,
  };

  if (req.log) {
    req.log.error({ err, status, correlation_id: req.correlationId }, payload.detail);
  }

  res
    .status(status)
    .type('application/problem+json')
    .json(payload);
}

module.exports = {
  ProblemError,
  problemHandler,
};