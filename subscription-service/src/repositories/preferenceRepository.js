const { pool } = require('../db');

// Repository preferensi pengguna: satu baris per akun.
async function getByUser(userId) {
  const { rows } = await pool.query(
    'SELECT * FROM user_preferences WHERE user_id = $1',
    [userId]
  );
  return rows[0] || null;
}

async function upsert(userId, location) {
  const { rows } = await pool.query(
    `INSERT INTO user_preferences
       (user_id, location_key, provider_location_id, name, admin1, admin2,
        country, latitude, longitude, timezone, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())
     ON CONFLICT (user_id) DO UPDATE SET
       location_key = EXCLUDED.location_key,
       provider_location_id = EXCLUDED.provider_location_id,
       name = EXCLUDED.name,
       admin1 = EXCLUDED.admin1,
       admin2 = EXCLUDED.admin2,
       country = EXCLUDED.country,
       latitude = EXCLUDED.latitude,
       longitude = EXCLUDED.longitude,
       timezone = EXCLUDED.timezone,
       updated_at = now()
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

module.exports = { getByUser, upsert };