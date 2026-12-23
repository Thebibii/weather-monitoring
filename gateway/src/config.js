require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 8080),
  weatherServiceUrl: process.env.WEATHER_SERVICE_URL || 'http://127.0.0.1:8000',
  subscriptionServiceUrl: process.env.SUBSCRIPTION_SERVICE_URL || 'http://127.0.0.1:3001',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-ganti-di-env',
  corsOrigin: process.env.CORS_ORIGIN || 'http://127.0.0.1:5173',
  upstreamTimeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS || 5000),
};