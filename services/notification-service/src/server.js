import 'dotenv/config';
import './tracing.js';
import app from './app.js';
import logger from './logger.js';
import { startRabbitConsumer } from './mq/consumer.js';

const PORT = Number(process.env.PORT) || 3003;

app.listen(PORT, () => {
  logger.info({ port: PORT }, 'notification-service berjalan');
});

startRabbitConsumer().catch((err) => {
  logger.error({ err }, 'Fatal error pada consumer RabbitMQ');
});