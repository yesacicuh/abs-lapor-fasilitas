process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.OTEL_SDK_DISABLED = 'true';

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const { default: app } = await import('../src/app.js');
const { processTicketResolvedEvent } = await import('../src/mq/consumer.js');
const { default: db } = await import('../src/db/database.js');

after(() => {
  if (db && typeof db.close === 'function') {
    db.close();
  }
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

  it('1. Menyimpan notifikasi baru saat menerima event ticket.resolved', () => {
    const result = processTicketResolvedEvent(sampleEvent);

    assert.equal(result.inserted, true);
    assert.equal(result.ticket_id, 'TKT-101');
    assert.equal(result.correlation_id, 'corr-test-101');
  });

  it('2. Mencegah duplikasi (idempotency) ketika ticket_id yang sama dikirim dua kali', () => {
    const duplicateResult = processTicketResolvedEvent(sampleEvent);

    assert.equal(duplicateResult.inserted, false);

    const rows = db.prepare('SELECT * FROM notifications WHERE ticket_id = ?').all('TKT-101');
    assert.equal(rows.length, 1);
  });

  it('3. GET /notifications mengembalikan daftar notifikasi & mendukung filter reporter_id', async () => {
    processTicketResolvedEvent({
      event: 'ticket.resolved',
      ticket_id: 'TKT-102',
      facility_id: 'FAC-02',
      reporter_id: 'USR-999',
      correlation_id: 'corr-test-102',
    });

    const resAll = await request(app).get('/notifications');
    assert.equal(resAll.status, 200);
    assert.equal(resAll.body.total, 2);
    assert.ok(resAll.headers['x-correlation-id']);

    const resFiltered = await request(app).get('/notifications?reporter_id=USR-202');
    assert.equal(resFiltered.status, 200);
    assert.equal(resFiltered.body.total, 1);
    assert.equal(resFiltered.body.data[0].ticket_id, 'TKT-101');
  });

  it('4. Mengembalikan format error RFC 9457 (application/problem+json) untuk route tidak ditemukan', async () => {
    const res = await request(app).get('/endpoint-tidak-ada');

    assert.equal(res.status, 404);
    assert.match(res.headers['content-type'], /application\/problem\+json/);
    assert.equal(res.body.status, 404);
    assert.equal(res.body.title, 'Resource Not Found');
    assert.equal(res.body.instance, '/endpoint-tidak-ada');
  });
});