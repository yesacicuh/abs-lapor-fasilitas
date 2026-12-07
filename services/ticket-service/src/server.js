require('dotenv').config();
require('./tracing');

const app = require('./app');
const { initDb } = require('./db/database');
const { connectRabbitMQ } = require('./services/rabbitmq');
const { baseLogger } = require('./middlewares/correlation');

const PORT = Number(process.env.TICKET_SERVICE_PORT || 3002);

async function startServer() {
  try {
    await initDb();
    baseLogger.info('Database SQLite tickets.db siap');

    await connectRabbitMQ();

    app.listen(PORT, () => {
      baseLogger.info({ port: PORT }, 'ticket-service berjalan');
    });
  } catch (err) {
    baseLogger.error({ err }, 'Gagal menjalankan ticket-service');
    process.exit(1);
  }
}

startServer();