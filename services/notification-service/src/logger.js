import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: {
    service: process.env.OTEL_SERVICE_NAME || 'notification-service',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export default logger;