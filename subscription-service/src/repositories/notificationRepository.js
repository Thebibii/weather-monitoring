const { pool } = require('../db');

// Repository notifikasi. Insert idempoten lewat unique (event_id, user_id).
async function listByUser(userId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT id, favorite_id, title, message, payload, is_read, created_at
     FROM notifications WHERE user_id = $1
     ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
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

async function countByUser(userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE is_read = false)::int AS unread
     FROM notifications WHERE user_id = $1`,
    [userId]
  );
  return rows[0];
}

async function markAllRead(userId) {
  const { rowCount } = await pool.query(
    'UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false',
    [userId]
  );
  return rowCount;
}

async function recentDuplicate(userId, favoriteId, title, message, minutes = 5) {
  const { rows } = await pool.query(
    `SELECT id FROM notifications
     WHERE user_id = $1 AND favorite_id = $2 AND title = $3 AND message = $4
       AND created_at > now() - ($5 || ' minutes')::interval
     LIMIT 1`,
    [userId, favoriteId, title, message, String(minutes)]
  );
  return rows.length > 0;
}

module.exports = {
  listByUser, markRead, createIdempotent, countByUser, markAllRead, recentDuplicate,
};