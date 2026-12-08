import express from 'express';
import { correlationMiddleware } from './middlewares/correlation.js';
import { notFoundHandler, problemHandler } from './middlewares/problemHandler.js';
import notificationsRouter from './routes/notifications.js';

const app = express();

app.use(express.json());
app.use(correlationMiddleware);

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: process.env.OTEL_SERVICE_NAME || 'notification-service',
    timestamp: new Date().toISOString(),
  });
});

app.use('/notifications', notificationsRouter);

app.use(notFoundHandler);
app.use(problemHandler);

export default app;