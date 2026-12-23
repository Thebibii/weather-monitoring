const { pool } = require('../db');

// Repository favorit dan langganan: semua SQL di sini, service layer
// hanya mengatur aturan bisnisnya.
const SELECT_WITH_SUBSCRIPTION = `
  SELECT f.*, COALESCE(s.is_active, false) AS subscribed
  FROM favorite_locations f
  LEFT JOIN subscriptions s
    ON s.favorite_id = f.id AND s.user_id = f.user_id
`;

async function listByUser(userId) {
  const { rows } = await pool.query(
    `${SELECT_WITH_SUBSCRIPTION} WHERE f.user_id = $1 ORDER BY f.created_at DESC`,
    [userId]
  );
  return rows;
}

async function upsert(userId, location) {
  const { rows } = await pool.query(
    `INSERT INTO favorite_locations
       (user_id, location_key, provider_location_id, name, admin1, admin2, country, latitude, longitude, timezone)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (user_id, location_key) DO UPDATE SET name = EXCLUDED.name
     RETURNING *`,
    [
      userId,
      location.locationKey,
      location.location_id || null,
      location.name,
      location.admin1 || null,
      location.admin2 || null,
      location.country || null,
      location.latitude,
      location.longitude,
      location.timezone || null,
    ]
  );
  return rows[0];
}

async function deleteById(userId, favoriteId) {
  const { rowCount } = await pool.query(
    'DELETE FROM favorite_locations WHERE id = $1 AND user_id = $2',
    [favoriteId, userId]
  );
  return rowCount > 0;
}

async function findOwned(userId, favoriteId) {
  const { rows } = await pool.query(
    'SELECT id FROM favorite_locations WHERE id = $1 AND user_id = $2',
    [favoriteId, userId]
  );
  return rows[0] || null;
}

async function setSubscription(userId, favoriteId, active) {
  const { rows } = await pool.query(
    `INSERT INTO subscriptions (user_id, favorite_id, is_active)
     VALUES ($1,$2,$3)
     ON CONFLICT (user_id, favorite_id)
     DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = now()
     RETURNING id, favorite_id, is_active`,
    [userId, favoriteId, active]
  );
  return rows[0];
}

async function activeSubscribers(locationKey) {
  const { rows } = await pool.query(
    `SELECT f.id AS favorite_id, f.user_id, f.name
     FROM favorite_locations f
     JOIN subscriptions s ON s.favorite_id = f.id AND s.user_id = f.user_id
     WHERE f.location_key = $1 AND s.is_active = true`,
    [locationKey]
  );
  return rows;
}

module.exports = {
  listByUser,
  upsert,
  deleteById,
  findOwned,
  setSubscription,
  activeSubscribers,
};