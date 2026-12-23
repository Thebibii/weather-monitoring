process.env.DATABASE_URL = 'postgres://postgres@127.0.0.1:5432/subscription_db_test';
process.env.JWT_SECRET = 'test-secret';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');
const { migrate } = require('../src/migrate');

let token;
let favoriteId;

before(async () => {
  await migrate();
  await pool.query('TRUNCATE notifications, subscriptions, favorite_locations, user_preferences, users RESTART IDENTITY CASCADE');
});

after(async () => {
  await pool.end();
});

test('register membuat user dan token', async () => {
  const res = await request(app)
    .post('/auth/register')
    .send({ name: 'Demo', email: 'demo@example.com', password: 'password123' })
    .expect(201);
  assert.equal(res.body.data.user.email, 'demo@example.com');
  assert.ok(res.body.data.token);
  token = res.body.data.token;
});

test('register email dobel ditolak 409', async () => {
  await request(app)
    .post('/auth/register')
    .send({ name: 'Demo Lagi', email: 'DEMO@example.com', password: 'password123' })
    .expect(409);
});

test('login password salah ditolak 401', async () => {
  await request(app)
    .post('/auth/login')
    .send({ email: 'demo@example.com', password: 'salahpassword' })
    .expect(401);
});

test('route privat tanpa token ditolak 401', async () => {
  await request(app).get('/favorites').expect(401);
});

test('simpan favorit lalu nyalakan langganan', async () => {
  const created = await request(app)
    .post('/favorites')
    .set('Authorization', `Bearer ${token}`)
    .send({
      location_id: 1633419,
      name: 'Kota Padang',
      admin1: 'Sumatera Barat',
      country: 'Indonesia',
      latitude: -0.94924,
      longitude: 100.35427,
      timezone: 'Asia/Jakarta',
    })
    .expect(201);
  favoriteId = created.body.data.id;
  assert.equal(created.body.data.subscribed, false);

  const sub = await request(app)
    .put(`/favorites/${favoriteId}/subscription`)
    .set('Authorization', `Bearer ${token}`)
    .send({ active: true })
    .expect(200);
  assert.equal(sub.body.data.is_active, true);

  const list = await request(app)
    .get('/favorites')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.equal(list.body.data[0].subscribed, true);
});

test('notifikasi bisa dibaca dan ditandai sudah dibaca', async () => {
  const user = await pool.query('SELECT id FROM users WHERE email = $1', ['demo@example.com']);
  const inserted = await pool.query(
    `INSERT INTO notifications (user_id, favorite_id, event_id, title, message)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [user.rows[0].id, favoriteId, 'test-event-1', 'Cuaca Kota Padang diperbarui', '28,3°C, Gerimis']
  );

  const list = await request(app)
    .get('/notifications')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.equal(list.body.meta.unread, 1);

  await request(app)
    .patch(`/notifications/${inserted.rows[0].id}/read`)
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
});

test('event weather.updated membuat notifikasi dan idempoten', async () => {
  const { processWeatherEvent } = require('../src/consumer');
  const fields = {
    event_id: 'event-test-1',
    location_key: 'geo:-0.949,100.354',
    name: 'Kota Padang',
    temperature: '28.3',
    humidity: '81',
    condition: 'Gerimis',
  };
  const first = await processWeatherEvent(fields);
  const second = await processWeatherEvent(fields);
  assert.equal(first, 1);
  assert.equal(second, 0);

  const list = await request(app)
    .get('/notifications')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  const titles = list.body.data.map((n) => n.title);
  assert.ok(titles.includes('Cuaca Kota Padang diperbarui'));
});

test('ganti password butuh password saat ini yang benar', async () => {
  await request(app)
    .patch('/auth/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ current_password: 'salahpassword', new_password: 'passwordbaru123' })
    .expect(401);

  await request(app)
    .patch('/auth/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ current_password: 'password123', new_password: 'passwordbaru123' })
    .expect(200);

  await request(app)
    .post('/auth/login')
    .send({ email: 'demo@example.com', password: 'password123' })
    .expect(401);
  await request(app)
    .post('/auth/login')
    .send({ email: 'demo@example.com', password: 'passwordbaru123' })
    .expect(200);
});
test('preferensi kota terisolasi antar-akun', async () => {
  await request(app).get('/preferences/location').expect(401);

  const other = await request(app)
    .post('/auth/register')
    .send({ name: 'Lain', email: 'lain@example.com', password: 'password123' })
    .expect(201);
  const otherToken = other.body.data.token;

  const empty = await request(app)
    .get('/preferences/location')
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(200);
  assert.equal(empty.body.data.location, null);

  await request(app)
    .put('/preferences/location')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Kota Bandung',
      admin1: 'Jawa Barat',
      admin2: 'Kota Bandung',
      country: 'Indonesia',
      latitude: -6.9175,
      longitude: 107.6191,
      timezone: 'Asia/Jakarta',
    })
    .expect(200);

  const mine = await request(app)
    .get('/preferences/location')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.equal(mine.body.data.location.name, 'Kota Bandung');

  const theirs = await request(app)
    .get('/preferences/location')
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(200);
  assert.equal(theirs.body.data.location, null);

  await request(app)
    .put('/preferences/location')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Rusak', latitude: 999, longitude: 107 })
    .expect(422);
});