const path = require('path');
const fs = require('fs');
const request = require('supertest');
const jwt = require('jsonwebtoken');

// Gunakan database SQLite khusus untuk testing
const testDbPath = path.join(__dirname, 'test-tickets.db');
process.env.DB_PATH = testDbPath;
process.env.JWT_SECRET = 'test-secret-laporfasilitas';
process.env.FACILITY_TIMEOUT_MS = '300';

const axios = require('axios');
jest.mock('axios');

jest.mock('../src/services/rabbitmq', () => ({
  connectRabbitMQ: jest.fn().mockResolvedValue(null),
  publishTicketResolved: jest.fn().mockResolvedValue(true),
  closeRabbitMQ: jest.fn().mockResolvedValue(undefined),
}));

const app = require('../src/app');
const { initDb, db } = require('../src/db/database');
const { publishTicketResolved } = require('../src/services/rabbitmq');

const userToken = jwt.sign(
  { sub: 'user-101', username: 'budi_mhs', role: 'user' },
  process.env.JWT_SECRET,
  { expiresIn: '1h' }
);

const adminToken = jwt.sign(
  { sub: 'admin-01', username: 'petugas_sarpras', role: 'admin' },
  process.env.JWT_SECRET,
  { expiresIn: '1h' }
);

beforeAll(async () => {
  await initDb();
});

afterAll((done) => {
  db.close(() => {
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    done();
  });
});

describe('Ticket Service API & Resilience Tests', () => {
  let createdTicketId;

  test('1. Harus menolak request tanpa token JWT dengan status 401 (RFC 9457)', async () => {
    const res = await request(app).get('/tickets');

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toHaveProperty('title', 'Unauthorized');
    expect(res.body).toHaveProperty('status', 401);
  });

  test('2. Sukses membuat tiket (201 Created, VERIFIED) saat facility-service merespons normal', async () => {
    axios.get.mockResolvedValueOnce({
      data: { id: 'FAC-01', name: 'Proyektor Ruang A101', location: 'Gedung A' },
    });

    const res = await request(app)
      .post('/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        facility_id: 'FAC-01',
        title: 'Proyektor mati total',
        description: 'Tidak menyala saat tombol power ditekan',
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('OPEN');
    expect(res.body.verification_status).toBe('VERIFIED');
    expect(res.body.reporter_id).toBe('user-101');
    createdTicketId = res.body.id;
  });

  test('3. Fallback tetap membuat tiket (201 Created, PENDING_VERIFICATION) saat facility-service mati', async () => {
    axios.get.mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:3001'));

    const res = await request(app)
      .post('/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        facility_id: 'FAC-02',
        title: 'AC bocor',
        description: 'Air menetes di atas meja dosen',
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('OPEN');
    expect(res.body.verification_status).toBe('PENDING_VERIFICATION');
  });

  test('4. Harus menolak role user yang mencoba mengubah status tiket dengan 403 Forbidden (RFC 9457)', async () => {
    const res = await request(app)
      .patch(`/tickets/${createdTicketId}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'RESOLVED' });

    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toHaveProperty('status', 403);
  });

  test('5. Admin dapat menyelesaikan tiket (RESOLVED) dan memicu event ticket.resolved', async () => {
    const res = await request(app)
      .patch(`/tickets/${createdTicketId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RESOLVED');
    expect(publishTicketResolved).toHaveBeenCalledTimes(1);
  });
});