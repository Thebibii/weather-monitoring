const { pool } = require('../db');

// Repository notifikasi. Insert idempoten lewat unique (event_id, user_id).
async function listByUser(userId, limit = 50) {
  const { rows } = await pool.query(
    `SELECT id, favorite_id, title, message, payload, is_read, created_at
     FROM notifications WHERE user_id = $1
     ORDER BY created_at DESC LIMIT $2`,
    [userId, limit]
  );
  return rows;
}

async function markRead(userId, notificationId) {
  const { rowCount } = await pool.query(
    'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
    [notificationId, userId]
  );
  return rowCount > 0;
}

async function createIdempotent({ userId, favoriteId, eventId, title, message, payload }) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, favorite_id, event_id, title, message, payload)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (event_id, user_id) DO NOTHING`,
    [userId, favoriteId, eventId, title, message, JSON.stringify(payload)]
  );
  return result.rowCount;
}

module.exports = { listByUser, markRead, createIdempotent };