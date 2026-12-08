process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';

const { default: request } = await import('supertest');
const { default: app } = await import('../src/app.js');
const { processTicketResolvedEvent } = await import('../src/mq/consumer.js');
const { default: db } = await import('../src/db/database.js');

afterAll(() => {
  db.close();
});

describe('notification-service API & RabbitMQ Event Consumer', () => {
  const sampleEvent = {
    event: 'ticket.resolved',
    ticket_id: 'TKT-101',
    facility_id: 'FAC-01',
    reporter_id: 'USR-202',
    resolved_at: '2026-12-08T03:00:00.000Z',
    correlation_id: 'corr-test-101',
  };

  test('1. Menyimpan notifikasi baru saat menerima event ticket.resolved', () => {
    const result = processTicketResolvedEvent(sampleEvent);

    expect(result.inserted).toBe(true);
    expect(result.ticket_id).toBe('TKT-101');
    expect(result.correlation_id).toBe('corr-test-101');
  });

  test('2. Mencegah duplikasi (idempotency) ketika ticket_id yang sama dikirim dua kali', () => {
    const duplicateResult = processTicketResolvedEvent(sampleEvent);

    expect(duplicateResult.inserted).toBe(false);

    const rows = db.prepare('SELECT * FROM notifications WHERE ticket_id = ?').all('TKT-101');
    expect(rows).toHaveLength(1);
  });

  test('3. GET /notifications mengembalikan daftar notifikasi & mendukung filter reporter_id', async () => {
    processTicketResolvedEvent({
      event: 'ticket.resolved',
      ticket_id: 'TKT-102',
      facility_id: 'FAC-02',
      reporter_id: 'USR-999',
      correlation_id: 'corr-test-102',
    });

    const resAll = await request(app).get('/notifications');
    expect(resAll.status).toBe(200);
    expect(resAll.body.total).toBe(2);
    expect(resAll.headers['x-correlation-id']).toBeDefined();

    const resFiltered = await request(app).get('/notifications?reporter_id=USR-202');
    expect(resFiltered.status).toBe(200);
    expect(resFiltered.body.total).toBe(1);
    expect(resFiltered.body.data[0].ticket_id).toBe('TKT-101');
  });

  test('4. Mengembalikan format error RFC 9457 (application/problem+json) untuk route tidak ditemukan', async () => {
    const res = await request(app).get('/endpoint-tidak-ada');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(res.body).toMatchObject({
      status: 404,
      title: 'Resource Not Found',
      instance: '/endpoint-tidak-ada',
    });
  });
});