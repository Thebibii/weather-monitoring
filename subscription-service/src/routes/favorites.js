const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { log } = require('../logger');

const router = express.Router();
router.use(requireAuth);

function locationKey(body) {
  if (body.location_id) return `om:${body.location_id}`;
  return `geo:${Number(body.latitude).toFixed(4)},${Number(body.longitude).toFixed(4)}`;
}

function present(row) {
  return {
    id: row.id,
    location_id: row.provider_location_id ? Number(row.provider_location_id) : null,
    name: row.name,
    admin1: row.admin1,
    country: row.country,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    timezone: row.timezone,
    subscribed: Boolean(row.subscribed),
    created_at: row.created_at,
  };
}

const SELECT_WITH_SUBSCRIPTION = `
  SELECT f.*, COALESCE(s.is_active, false) AS subscribed
  FROM favorite_locations f
  LEFT JOIN subscriptions s
    ON s.favorite_id = f.id AND s.user_id = f.user_id
`;

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `${SELECT_WITH_SUBSCRIPTION} WHERE f.user_id = $1 ORDER BY f.created_at DESC`,
      [req.user.id]
    );
    res.json({ data: rows.map(present) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!body.name || Number.isNaN(latitude) || Number.isNaN(longitude)
        || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(422).json({ message: 'Nama dan koordinat lokasi tidak valid.' });
    }
    const { rows } = await pool.query(
      `INSERT INTO favorite_locations
         (user_id, location_key, provider_location_id, name, admin1, country, latitude, longitude, timezone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (user_id, location_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING *`,
      [req.user.id, locationKey(body), body.location_id || null, body.name,
       body.admin1 || null, body.country || null, latitude, longitude, body.timezone || null]
    );
    log('info', 'favorite.saved', { user_id: req.user.id, favorite_id: rows[0].id });
    return res.status(201).json({ data: present({ ...rows[0], subscribed: false }) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM favorite_locations WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ message: 'Lokasi favorit tidak ditemukan.' });
    log('info', 'favorite.deleted', { user_id: req.user.id, favorite_id: Number(req.params.id) });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// Nyalakan/matikan langganan notifikasi untuk satu lokasi favorit.
router.put('/:id/subscription', async (req, res, next) => {
  try {
    const active = req.body?.active;
    if (typeof active !== 'boolean') {
      return res.status(422).json({ message: 'Field active wajib boolean.' });
    }
    const fav = await pool.query(
      'SELECT id FROM favorite_locations WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!fav.rowCount) return res.status(404).json({ message: 'Lokasi favorit tidak ditemukan.' });

    const { rows } = await pool.query(
      `INSERT INTO subscriptions (user_id, favorite_id, is_active)
       VALUES ($1,$2,$3)
       ON CONFLICT (user_id, favorite_id)
       DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = now()
       RETURNING id, favorite_id, is_active`,
      [req.user.id, req.params.id, active]
    );
    log('info', 'subscription.updated', {
      user_id: req.user.id, favorite_id: Number(req.params.id), active,
    });
    return res.json({ data: rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;