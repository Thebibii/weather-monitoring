const favoriteRepository = require('../repositories/favoriteRepository');
const { ValidationError, NotFoundError } = require('../exceptions');
const { log } = require('../logger');

// Service layer favorit dan langganan.
// Kunci lokasi selalu berbasis koordinat, sama dengan Weather Service,
// agar favorit dari sumber geocoding mana pun tetap satu identitas.
function locationKey(body) {
  return `geo:${Number(body.latitude).toFixed(3)},${Number(body.longitude).toFixed(3)}`;
}

function present(row) {
  return {
    id: row.id,
    location_id: row.provider_location_id ? Number(row.provider_location_id) : null,
    name: row.name,
    admin1: row.admin1,
    admin2: row.admin2,
    country: row.country,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    timezone: row.timezone,
    subscribed: Boolean(row.subscribed),
    created_at: row.created_at,
  };
}

async function list(userId) {
  const rows = await favoriteRepository.listByUser(userId);
  return rows.map(present);
}

async function save(userId, body) {
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (!body.name || Number.isNaN(latitude) || Number.isNaN(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ValidationError('Nama dan koordinat lokasi tidak valid.');
  }
  const row = await favoriteRepository.upsert(userId, {
    ...body,
    latitude,
    longitude,
    locationKey: locationKey(body),
  });
  log('info', 'favorite.saved', { user_id: userId, favorite_id: row.id });
  return present({ ...row, subscribed: false });
}

async function remove(userId, favoriteId) {
  const deleted = await favoriteRepository.deleteById(userId, favoriteId);
  if (!deleted) throw new NotFoundError('Lokasi favorit tidak ditemukan.');
  log('info', 'favorite.deleted', { user_id: userId, favorite_id: Number(favoriteId) });
}

async function setSubscription(userId, favoriteId, active) {
  if (typeof active !== 'boolean') {
    throw new ValidationError('Field active wajib boolean.');
  }
  const favorite = await favoriteRepository.findOwned(userId, favoriteId);
  if (!favorite) throw new NotFoundError('Lokasi favorit tidak ditemukan.');
  const subscription = await favoriteRepository.setSubscription(userId, favoriteId, active);
  log('info', 'subscription.updated', {
    user_id: userId,
    favorite_id: Number(favoriteId),
    active,
  });
  return subscription;
}

module.exports = { list, save, remove, setSubscription };