process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-laporfasilitas';

const request = require('supertest');
const app = require('../src/app');
const { initDatabase, getDb } = require('../src/db/database');

let userToken = '';
let adminToken = '';

beforeAll(async () => {
  await initDatabase(':memory:');

  const userRes = await request(app)
    .post('/auth/login')
    .send({ username: 'mahasiswa1', password: 'rahasia123' });
  userToken = userRes.body.access_token;

  const adminRes = await request(app)
    .post('/auth/login')
    .send({ username: 'admin1', password: 'admin123' });
  adminToken = adminRes.body.access_token;
});

afterAll((done) => {
  const db = getDb();
  db.close(() => done());
});

describe('Auth & Facility Service API', () => {
  test('POST /auth/login sukses (200) dan gagal dengan format RFC 9457 (401)', async () => {
    const okRes = await request(app)
      .post('/auth/login')
      .send({ username: 'mahasiswa1', password: 'rahasia123' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.token_type).toBe('Bearer');
    expect(okRes.body.access_token).toBeDefined();
    expect(okRes.body.user).toMatchObject({
      username: 'mahasiswa1',
      role: 'user',
    });

    const failRes = await request(app)
      .post('/auth/login')
      .send({ username: 'mahasiswa1', password: 'password-salah' });

    expect(failRes.status).toBe(401);
    expect(failRes.headers['content-type']).toContain('application/problem+json');
    expect(failRes.body).toMatchObject({
      status: 401,
      title: 'Authentication Failed',
    });
  });

  test('GET /facilities/:id mengembalikan detail (200) atau error RFC 9457 jika tidak ada (404)', async () => {
    const okRes = await request(app)
      .get('/facilities/FAC-01')
      .set('Authorization', `Bearer ${userToken}`);

    expect(okRes.status).toBe(200);
    expect(okRes.body).toMatchObject({
      id: 'FAC-01',
      status: 'ACTIVE',
    });

    const notFoundRes = await request(app)
      .get('/facilities/FAC-TIDAK-ADA')
      .set('Authorization', `Bearer ${userToken}`);

    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers['content-type']).toContain('application/problem+json');
    expect(notFoundRes.body).toMatchObject({
      status: 404,
      title: 'Facility Not Found',
    });
  });

  test('POST /facilities menolak role user (403 RFC 9457) dan mengizinkan role admin (201)', async () => {
    const forbiddenRes = await request(app)
      .post('/facilities')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        name: 'Kamera CCTV Koridor',
        location: 'Gedung Teknik Lt. 1',
        category: 'Keamanan',
      });

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.headers['content-type']).toContain('application/problem+json');

    const createdRes = await request(app)
      .post('/facilities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Kamera CCTV Koridor',
        location: 'Gedung Teknik Lt. 1',
        category: 'Keamanan',
      });

    expect(createdRes.status).toBe(201);
    expect(createdRes.body.id).toBeDefined();
    expect(createdRes.body.name).toBe('Kamera CCTV Koridor');
  });
});