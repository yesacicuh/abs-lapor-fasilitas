const amqplib = require('amqplib');
const { v4: uuidv4 } = require('uuid');
const { baseLogger } = require('../middlewares/correlation');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
const EXCHANGE_NAME = 'laporfasilitas.events';
const ROUTING_KEY = 'ticket.resolved';

let connection = null;
let channel = null;

async function connectRabbitMQ() {
  if (channel) return channel;

  try {
    connection = await amqplib.connect(RABBITMQ_URL);
    connection.on('close', () => {
      baseLogger.warn('Koneksi RabbitMQ terputus, akan mencoba menyambung ulang saat publish berikutnya');
      connection = null;
      channel = null;
    });
    connection.on('error', (err) => {
      baseLogger.error({ err }, 'Terjadi error pada koneksi RabbitMQ');
    });

    channel = await connection.createChannel();
    await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
    baseLogger.info({ exchange: EXCHANGE_NAME }, 'Terhubung ke RabbitMQ');
    return channel;
  } catch (err) {
    baseLogger.warn({ err: err.message }, 'RabbitMQ belum tersedia saat ini');
    connection = null;
    channel = null;
    return null;
  }
}

async function publishTicketResolved({ ticket, correlationId, log }) {
  const payload = {
    event_id: uuidv4(),
    event: 'ticket.resolved',
    ticket_id: ticket.id,
    facility_id: ticket.facility_id,
    reporter_id: ticket.reporter_id,
    resolved_at: ticket.updated_at,
    correlation_id: correlationId,
  };

  try {
    const ch = await connectRabbitMQ();
    if (!ch) {
      if (log) {
        log.warn({ payload }, 'Gagal mengirim event ticket.resolved karena RabbitMQ tidak terhubung');
      }
      return false;
    }

    ch.publish(EXCHANGE_NAME, ROUTING_KEY, Buffer.from(JSON.stringify(payload)), {
      persistent: true,
      contentType: 'application/json',
      correlationId,
    });

    if (log) {
      log.info({ event: ROUTING_KEY, ticket_id: ticket.id }, 'Event ticket.resolved berhasil diterbitkan ke RabbitMQ');
    }
    return true;
  } catch (err) {
    if (log) {
      log.error({ err: err.message, ticket_id: ticket.id }, 'Error saat publish event ke RabbitMQ');
    }
    return false;
  }
}

async function closeRabbitMQ() {
  try {
    if (channel) await channel.close();
    if (connection) await connection.close();
  } catch (_err) {
    // Abaikan error saat proses shutdown
  } finally {
    channel = null;
    connection = null;
  }
}

module.exports = {
  connectRabbitMQ,
  publishTicketResolved,
  closeRabbitMQ,
};