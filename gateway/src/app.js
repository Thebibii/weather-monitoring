const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { log } = require('./logger');
const { CircuitBreaker } = require('./circuit-breaker');

const app = express();
app.use(express.json());

// CORS hanya untuk origin frontend.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).send();
  return next();
});

const breakers = {
  weather: new CircuitBreaker('weather-service'),
  subscription: new CircuitBreaker('subscription-service'),
};

// Verifikasi JWT di gateway untuk route privat, sebelum diteruskan.
// Token diterbitkan Subscription Service; gateway dan service memakai
// secret yang sama untuk verifikasi.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Token tidak ditemukan. Silakan login.' });
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa.' });
  }
}

// Proxy generik dengan timeout dan circuit breaker.
function proxy(serviceKey, baseUrl, { keepApiPrefix = false } = {}) {
  return async (req, res) => {
    const breaker = breakers[serviceKey];
    if (!breaker.canRequest()) {
      log('warn', 'gateway.circuit_open', { downstream: serviceKey, path: req.path });
      return res.status(503).json({
        message: 'Layanan sedang tidak tersedia. Coba lagi sebentar.',
      });
    }

    const path = keepApiPrefix ? req.originalUrl : req.originalUrl.replace(/^\/api/, '');
    const target = `${baseUrl}${path}`;
    const started = Date.now();
    try {
      const hasBody = !['GET', 'HEAD'].includes(req.method)
        && req.body && Object.keys(req.body).length > 0;
      const upstream = await fetch(target, {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          ...(req.headers.authorization
            ? { Authorization: req.headers.authorization }
            : {}),
        },
        body: hasBody ? JSON.stringify(req.body) : undefined,
        signal: AbortSignal.timeout(config.upstreamTimeoutMs),
      });

      if (upstream.status >= 500) breaker.onFailure();
      else breaker.onSuccess();

      log('info', 'gateway.proxy', {
        downstream: serviceKey,
        method: req.method,
        path: req.path,
        status: upstream.status,
        duration_ms: Date.now() - started,
      });

      if (upstream.status === 204) return res.status(204).send();
      const text = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      return res.send(text);
    } catch (err) {
      breaker.onFailure();
      log('error', 'gateway.upstream_failed', {
        downstream: serviceKey,
        path: req.path,
        error: err.message,
        duration_ms: Date.now() - started,
      });
      return res.status(502).json({
        message: 'Layanan di belakang gateway tidak merespons.',
      });
    }
  };
}

async function checkDownstream(url) {
  // Weather Service health di /api/health, Subscription di /health.
  for (const path of ['/api/health', '/health']) {
    try {
      const res = await fetch(`${url}${path}`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) return 'ok';
    } catch {
      // coba path berikutnya
    }
  }
  return 'unavailable';
}

app.get(['/health', '/api/health'], async (req, res) => {
  const [weather, subscription] = await Promise.all([
    checkDownstream(config.weatherServiceUrl),
    checkDownstream(config.subscriptionServiceUrl),
  ]);
  const ok = weather === 'ok' && subscription === 'ok';
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'api-gateway',
    downstream: { weather, subscription },
    timestamp: new Date().toISOString(),
  });
});

// Route publik cuaca: tanpa login, sesuai soal.
app.get('/api/locations/search', proxy('weather', config.weatherServiceUrl, { keepApiPrefix: true }));
app.get('/api/weather/current', proxy('weather', config.weatherServiceUrl, { keepApiPrefix: true }));

// Auth publik untuk masuk; token diterbitkan Subscription Service.
app.post('/api/auth/register', proxy('subscription', config.subscriptionServiceUrl));
app.post('/api/auth/login', proxy('subscription', config.subscriptionServiceUrl));

// Route privat: JWT diverifikasi gateway dulu, baru diteruskan.
app.get('/api/auth/me', requireAuth, proxy('subscription', config.subscriptionServiceUrl));
app.all('/api/favorites', requireAuth, proxy('subscription', config.subscriptionServiceUrl));
app.all('/api/favorites/:id', requireAuth, proxy('subscription', config.subscriptionServiceUrl));
app.all('/api/favorites/:id/subscription', requireAuth, proxy('subscription', config.subscriptionServiceUrl));
app.all('/api/notifications', requireAuth, proxy('subscription', config.subscriptionServiceUrl));
app.all('/api/notifications/:id/read', requireAuth, proxy('subscription', config.subscriptionServiceUrl));

app.use((req, res) => {
  res.status(404).json({ message: 'Route tidak ditemukan.' });
});

module.exports = app;