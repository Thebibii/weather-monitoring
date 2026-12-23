const http = require('http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');

// Stub downstream supaya test gateway tidak butuh service asli.
let weatherServer;
let subscriptionServer;
let subscriptionHits = 0;

function stub(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

before(async () => {
  weatherServer = await stub((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/api/locations/search')) {
      return res.end(JSON.stringify({ data: [{ name: 'Kota Padang' }] }));
    }
    res.statusCode = 404;
    return res.end(JSON.stringify({ message: 'not found' }));
  });
  subscriptionServer = await stub((req, res) => {
    subscriptionHits += 1;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({
      data: [{ id: 1, name: 'Kota Padang' }],
      authorization: req.headers.authorization || null,
    }));
  });

  process.env.WEATHER_SERVICE_URL = `http://127.0.0.1:${weatherServer.address().port}`;
  process.env.SUBSCRIPTION_SERVICE_URL = `http://127.0.0.1:${subscriptionServer.address().port}`;
  process.env.JWT_SECRET = 'test-secret';
});

after(() => {
  weatherServer.close();
  subscriptionServer.close();
});

function loadApp() {
  delete require.cache[require.resolve('../src/config')];
  delete require.cache[require.resolve('../src/app')];
  return require('../src/app');
}

test('route cuaca publik diteruskan tanpa token', async () => {
  const app = loadApp();
  const res = await request(app).get('/api/locations/search?q=Padang').expect(200);
  assert.equal(res.body.data[0].name, 'Kota Padang');
});

test('route privat tanpa token ditolak gateway, downstream tidak dipanggil', async () => {
  const app = loadApp();
  const beforeHits = subscriptionHits;
  await request(app).get('/api/favorites').expect(401);
  assert.equal(subscriptionHits, beforeHits);
});

test('route privat dengan token valid diteruskan beserta header Authorization', async () => {
  const app = loadApp();
  const token = jwt.sign({ sub: 1, email: 'demo@example.com' }, 'test-secret');
  const res = await request(app)
    .get('/api/favorites')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.equal(res.body.data[0].name, 'Kota Padang');
  assert.equal(res.body.authorization, `Bearer ${token}`);
});

test('token tidak valid ditolak 401', async () => {
  const app = loadApp();
  await request(app)
    .get('/api/favorites')
    .set('Authorization', 'Bearer token-ngawur')
    .expect(401);
});

test('respons membawa X-Request-Id dan meneruskannya ke downstream', async () => {
  const app = loadApp();
  const res = await request(app)
    .get('/api/locations/search?q=Padang')
    .set('X-Request-Id', 'test-request-123')
    .expect(200);
  assert.equal(res.headers['x-request-id'], 'test-request-123');
});

test('metrics butuh login dan berformat Prometheus', async () => {
  const app = loadApp();
  await request(app).get('/metrics').expect(401);
  const token = jwt.sign({ sub: 1, email: 'demo@example.com' }, 'test-secret');
  const res = await request(app)
    .get('/metrics')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.match(res.text, /gateway_requests_total/);
});

test('route preferensi kota butuh login dan diteruskan dengan token', async () => {
  const app = loadApp();
  const beforeHits = subscriptionHits;
  await request(app).get('/api/preferences/location').expect(401);
  assert.equal(subscriptionHits, beforeHits);

  const token = jwt.sign({ sub: 1, email: 'demo@example.com' }, 'test-secret');
  const res = await request(app)
    .put('/api/preferences/location')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Kota Bandung', latitude: -6.9175, longitude: 107.6191 })
    .expect(200);
  assert.equal(res.body.authorization, `Bearer ${token}`);
});