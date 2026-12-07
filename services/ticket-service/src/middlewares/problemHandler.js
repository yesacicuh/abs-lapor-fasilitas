class ProblemError extends Error {
  constructor({ status, title, detail, type }) {
    super(detail);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.type = type || `https://laporfasilitas.local/errors/${status}`;
  }
}

function sendProblem(res, req, { status, title, detail, type }) {
  return res
    .status(status)
    .type('application/problem+json')
    .json({
      type: type || `https://laporfasilitas.local/errors/${status}`,
      title,
      status,
      detail,
      instance: req.originalUrl,
    });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const title = err.title || 'Internal Server Error';
  const detail = err.detail || err.message || 'Terjadi kesalahan pada server.';
  const type = err.type || `https://laporfasilitas.local/errors/${status}`;

  if (req.log) {
    req.log.error({ err, status, path: req.originalUrl }, detail);
  }

  return sendProblem(res, req, { status, title, detail, type });
}

module.exports = {
  ProblemError,
  sendProblem,
  errorHandler,
};