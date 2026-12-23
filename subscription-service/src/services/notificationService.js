const notificationRepository = require('../repositories/notificationRepository');
const favoriteRepository = require('../repositories/favoriteRepository');
const { NotFoundError } = require('../exceptions');
const { log } = require('../logger');

// Service layer notifikasi, termasuk pembuatan dari event weather.updated.
async function list(userId) {
  const rows = await notificationRepository.listByUser(userId);
  return {
    data: rows,
    meta: { unread: rows.filter((row) => !row.is_read).length },
  };
}

async function markRead(userId, notificationId) {
  const updated = await notificationRepository.markRead(userId, notificationId);
  if (!updated) throw new NotFoundError('Notifikasi tidak ditemukan.');
  return { id: Number(notificationId), is_read: true };
}

async function createFromWeatherEvent(fields) {
  const subscribers = await favoriteRepository.activeSubscribers(fields.location_key);
  let created = 0;
  for (const row of subscribers) {
    const temperature = fields.temperature
      ? `${Number(fields.temperature).toLocaleString('id-ID', { maximumFractionDigits: 1 })}${String.fromCharCode(0x00B0)}C`
      : 'Suhu tidak diketahui';
    const message = `${temperature}, ${fields.condition || 'kondisi tidak diketahui'}`
      + (fields.humidity ? `, kelembapan ${fields.humidity}%` : '');
    created += await notificationRepository.createIdempotent({
      userId: row.user_id,
      favoriteId: row.favorite_id,
      eventId: fields.event_id,
      title: `Cuaca ${row.name} diperbarui`,
      message,
      payload: fields,
    });
  }
  log('info', 'event.weather_updated_processed', {
    event_id: fields.event_id,
    location_key: fields.location_key,
    subscribers: subscribers.length,
    notifications_created: created,
  });
  return created;
}

module.exports = { list, markRead, createFromWeatherEvent };