const { v4: uuidv4 } = require('uuid');
const pino = require('pino');

const baseLogger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'ticket-service' },
});

function correlationMiddleware(req, res, next) {
  const correlationId = req.header('X-Correlation-ID') || uuidv4();
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);

  req.log = baseLogger.child({ correlation_id: correlationId });
  next();
}

module.exports = {
  baseLogger,
  correlationMiddleware,
};