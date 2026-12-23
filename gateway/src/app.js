const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { contextMiddleware } = require('./context');
const { accessLog } = require('./accesslog');
const { authenticate } = require('./auth');
const { policy } = require('./policy');
const { proxy, checkDownstream, circuitStates } = require('./upstream');
const { metrics } = require('./metrics');
const { notFound, errorHandler } = require('./failures');
const { favoritesWeather } = require('./favoritesWeather');

// Gateway ramping: wiring middleware dan route saja. Logika tiap
// tanggung jawab ada di modulnya masing-masing.
const app = express();
app.use(contextMiddleware);
app.use(accessLog);
app.use(express.json());

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && config.corsOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-Id');
  res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id');
  if (req.method === 'OPTIONS') return res.status(204).send();
  return next();
});

app.use(authenticate);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan. Coba lagi nanti.' },
});

app.get(['/health', '/api/health'], async (req, res) => {
  const [weather, subscription] = await Promise.all([
    checkDownstream('weather'),
    checkDownstream('subscription'),
  ]);
  const ok = weather === 'ok' && subscription === 'ok';
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'api-gateway',
    downstream: { weather, subscription },
    timestamp: new Date().toISOString(),
  });
});

app.use(policy);

app.get('/metrics', (req, res) => {
  res.setHeader('Content-Type', 'text/plain; version=0.0.4');
  res.send(metrics.render());
});
app.get('/health/circuits', (req, res) => {
  res.json({ data: circuitStates() });
});

app.get('/api/locations/search', proxy('weather', { keepApiPrefix: true }));
app.get('/api/weather/current', proxy('weather', { keepApiPrefix: true }));
app.post('/api/auth/register', loginLimiter, proxy('subscription'));
app.post('/api/auth/login', loginLimiter, proxy('subscription'));
app.get('/api/auth/me', proxy('subscription'));
app.patch('/api/auth/me', proxy('subscription'));
app.patch('/api/auth/password', proxy('subscription'));
app.get('/api/preferences/location', proxy('subscription'));
app.put('/api/preferences/location', proxy('subscription'));
app.post('/api/auth/logout', proxy('subscription'));
app.get('/api/favorites/weather', favoritesWeather);
app.all('/api/favorites', proxy('subscription'));
app.all('/api/favorites/:id', proxy('subscription'));
app.all('/api/favorites/:id/subscription', proxy('subscription'));
app.all('/api/notifications', proxy('subscription'));
app.patch('/api/notifications/read-all', proxy('subscription'));
app.all('/api/notifications/:id/read', proxy('subscription'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;