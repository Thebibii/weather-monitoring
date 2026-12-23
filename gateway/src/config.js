require('dotenv').config();

function number(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

// Konfigurasi terpusat gateway, mengikuti pola gateway microservice lama:
// alamat upstream, timeout, retry, circuit breaker, dan CORS dalam satu tempat.
module.exports = {
  port: number('PORT', 8080),
  services: {
    weather: {
      name: 'weather-service',
      url: process.env.WEATHER_SERVICE_URL || 'http://127.0.0.1:8000',
    },
    subscription: {
      name: 'subscription-service',
      url: process.env.SUBSCRIPTION_SERVICE_URL || 'http://127.0.0.1:3001',
    },
  },
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-ganti-di-env',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',').map((origin) => origin.trim()).filter(Boolean),
  proxyTimeoutMs: number('UPSTREAM_TIMEOUT_MS', 12000),
  retries: number('UPSTREAM_RETRIES', 1),
  retryBaseMs: number('RETRY_BASE_MS', 150),
  breakerThreshold: number('BREAKER_THRESHOLD', 3),
  breakerResetMs: number('BREAKER_RESET_MS', 30000),
};