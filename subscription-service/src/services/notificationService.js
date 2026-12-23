const notificationRepository = require('../repositories/notificationRepository');
const favoriteRepository = require('../repositories/favoriteRepository');
const { NotFoundError } = require('../exceptions');
const { log } = require('../logger');

// Service layer notifikasi, termasuk pembuatan dari event weather.updated.
async function list(userId, { limit = 50, offset = 0 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const [rows, counts] = await Promise.all([
    notificationRepository.listByUser(userId, safeLimit, safeOffset),
    notificationRepository.countByUser(userId),
  ]);
  return {
    data: rows,
    meta: {
      unread: counts.unread,
      total: counts.total,
      limit: safeLimit,
      offset: safeOffset,
    },
  };
}

async function markAllRead(userId) {
  const updated = await notificationRepository.markAllRead(userId);
  return { updated };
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
    const duplicate = await notificationRepository.recentDuplicate(
      row.user_id, row.favorite_id, `Cuaca ${row.name} diperbarui`, message, 5
    );
    if (duplicate) continue;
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

module.exports = { list, markRead, markAllRead, createFromWeatherEvent };