import amqplib from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { saveNotificationIdempotent } from '../db/database.js';
import logger from '../logger.js';

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const EXCHANGE_NAME = process.env.RABBITMQ_EXCHANGE || 'laporfasilitas.events';
const QUEUE_NAME = process.env.RABBITMQ_QUEUE || 'notification.ticket_resolved';
const ROUTING_KEY = process.env.RABBITMQ_ROUTING_KEY || 'ticket.resolved';

export function processTicketResolvedEvent(payload, fallbackCorrelationId = null) {
  if (!payload || !payload.ticket_id) {
    throw new Error('Payload event ticket.resolved tidak valid: ticket_id wajib ada.');
  }

  const correlationId = payload.correlation_id || fallbackCorrelationId || uuidv4();
  const ticketId = String(payload.ticket_id);
  const facilityId = String(payload.facility_id || 'UNKNOWN');
  const reporterId = String(payload.reporter_id || 'UNKNOWN');
  const resolvedAt = payload.resolved_at || new Date().toISOString();

  const messageText = `Laporan kerusakan #${ticketId} pada fasilitas ${facilityId} telah selesai ditangani.`;

  const result = saveNotificationIdempotent({
    id: uuidv4(),
    ticket_id: ticketId,
    facility_id: facilityId,
    reporter_id: reporterId,
    message: messageText,
    correlation_id: correlationId,
    created_at: resolvedAt,
  });

  const eventLog = logger.child({
    correlation_id: correlationId,
    ticket_id: ticketId,
  });

  if (result.inserted) {
    eventLog.info(
      { facility_id: facilityId, reporter_id: reporterId },
      'Notifikasi baru berhasil disimpan dari event ticket.resolved'
    );
  } else {
    eventLog.warn(
      'Event duplikat terdeteksi (idempotency aktif), pesan diabaikan tanpa duplikasi data'
    );
  }

  return {
    inserted: result.inserted,
    ticket_id: ticketId,
    correlation_id: correlationId,
  };
}

export async function startRabbitConsumer({ retryDelayMs = 5000 } = {}) {
  while (true) {
    try {
      logger.info({ url: RABBITMQ_URL }, 'Menghubungkan ke RabbitMQ...');
      const connection = await amqplib.connect(RABBITMQ_URL);

      connection.on('error', (err) => {
        logger.error({ err }, 'Koneksi RabbitMQ mengalami error');
      });

      connection.on('close', () => {
        logger.warn('Koneksi RabbitMQ terputus, mencoba menghubungkan ulang...');
        setTimeout(() => {
          startRabbitConsumer({ retryDelayMs }).catch((err) =>
            logger.error({ err }, 'Gagal restart consumer RabbitMQ')
          );
        }, retryDelayMs);
      });

      const channel = await connection.createChannel();
      await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
      await channel.assertQueue(QUEUE_NAME, { durable: true });
      await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, ROUTING_KEY);
      channel.prefetch(1);

      logger.info(
        { exchange: EXCHANGE_NAME, queue: QUEUE_NAME, routing_key: ROUTING_KEY },
        'Consumer RabbitMQ siap menerima event ticket.resolved'
      );

      channel.consume(
        QUEUE_NAME,
        (msg) => {
          if (!msg) return;

          const headerCorrelationId = msg.properties?.headers?.['x-correlation-id'] || null;

          try {
            const rawContent = msg.content.toString();
            const payload = JSON.parse(rawContent);

            processTicketResolvedEvent(payload, headerCorrelationId);

            // Ack baik untuk pesan baru maupun duplikat agar tidak memicu infinite redelivery
            channel.ack(msg);
          } catch (err) {
            logger.error(
              { err, correlation_id: headerCorrelationId },
              'Gagal memproses pesan RabbitMQ, pesan di-ack agar tidak loop'
            );
            channel.ack(msg);
          }
        },
        { noAck: false }
      );

      return { connection, channel };
    } catch (err) {
      logger.warn(
        { err: err.message, retry_in_ms: retryDelayMs },
        'RabbitMQ belum siap, mencoba ulang koneksi...'
      );
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
}