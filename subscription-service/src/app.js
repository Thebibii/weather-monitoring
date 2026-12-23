const express = require('express');
const { pool } = require('./db');
const { contextMiddleware } = require('./context');
const { notFound, errorHandler } = require('./middleware/error');
const authRoutes = require('./routes/auth');
const favoritesRoutes = require('./routes/favorites');
const notificationsRoutes = require('./routes/notifications');
const preferencesRoutes = require('./routes/preferences');

// App ramping: wiring middleware dan route saja.
const app = express();
app.use(contextMiddleware);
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
app.use('/preferences', preferencesRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;