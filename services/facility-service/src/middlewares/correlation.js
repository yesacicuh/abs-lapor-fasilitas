const crypto = require('crypto');
const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'facility-service' },
});

function correlationMiddleware(req, res, next) {
  const incomingId = req.header('X-Correlation-ID');
  const correlationId =
    incomingId && incomingId.trim() ? incomingId.trim() : crypto.randomUUID();

  req.correlationId = correlationId;
  req.log = logger.child({ correlation_id: correlationId });
  res.setHeader('X-Correlation-ID', correlationId);

  const start = Date.now();
  res.on('finish', () => {
    req.log.info(
      {
        method: req.method,
        path: req.originalUrl,
        status_code: res.statusCode,
        duration_ms: Date.now() - start,
      },
      'HTTP request completed'
    );
  });

  next();
}

module.exports = {
  correlationMiddleware,
  logger,
};