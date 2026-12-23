const express = require('express');
const { pool } = require('./db');
const { log } = require('./logger');
const authRoutes = require('./routes/auth');
const favoritesRoutes = require('./routes/favorites');
const notificationsRoutes = require('./routes/notifications');

const app = express();
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      service: 'subscription-service',
      database: 'ok',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      service: 'subscription-service',
      database: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/auth', authRoutes);
app.use('/favorites', favoritesRoutes);
app.use('/notifications', notificationsRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route tidak ditemukan.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  log('error', 'http.unhandled', { path: req.path, error: err.message });
  res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
});

module.exports = app;