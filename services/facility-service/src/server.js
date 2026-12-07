require('dotenv').config();
require('./tracing');

const app = require('./app');
const { initDatabase } = require('./db/database');
const { logger } = require('./middlewares/correlation');

const PORT = Number(process.env.PORT) || 3001;

async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      logger.info({ port: PORT }, 'facility-service berhasil berjalan');
    });
  } catch (err) {
    logger.fatal({ err }, 'Gagal menjalankan facility-service');
    process.exit(1);
  }
}

start();