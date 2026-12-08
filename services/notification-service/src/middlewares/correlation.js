import { v4 as uuidv4 } from 'uuid';
import logger from '../logger.js';

export function correlationMiddleware(req, res, next) {
  const correlationId = req.headers['x-correlation-id'] || uuidv4();
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);

  req.log = logger.child({ correlation_id: correlationId });
  req.log.info(
    { method: req.method, path: req.originalUrl },
    'Incoming HTTP request'
  );

  next();
}