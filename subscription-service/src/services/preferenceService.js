const preferenceRepository = require('../repositories/preferenceRepository');
const { ValidationError } = require('../exceptions');
const { log } = require('../logger');

// Kota terakhir pilihan pengguna login. Identitas lokasi memakai kunci
// koordinat yang sama dengan favorit dan Weather Service.
function present(row) {
  if (!row) return null;
  return {
    id: row.provider_location_id ? Number(row.provider_location_id) : null,
    location_id: row.provider_location_id ? Number(row.provider_location_id) : null,
    name: row.name,
    admin1: row.admin1,
    admin2: row.admin2,
    country: row.country,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    timezone: row.timezone,
    updated_at: row.updated_at,
  };
}

async function getLocation(userId) {
  return present(await preferenceRepository.getByUser(userId));
}

async function saveLocation(userId, body = {}) {
  const name = String(body.name || '').trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (!name || name.length > 100 || Number.isNaN(latitude) || Number.isNaN(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ValidationError('Nama dan koordinat lokasi tidak valid.');
  }
  const row = await preferenceRepository.upsert(userId, {
    ...body,
    name,
    latitude,
    longitude,
    locationKey: `geo:${latitude.toFixed(3)},${longitude.toFixed(3)}`,
  });
  log('info', 'preference.location_saved', { user_id: userId, name });
  return present(row);
}

module.exports = { getLocation, saveLocation };