const { createClient } = require('redis');
const { pool } = require('./db');
const config = require('./config');
const { log } = require('./logger');

const STREAM = process.env.WEATHER_EVENT_STREAM || 'weather.updated';
const GROUP = 'subscription-service';
const CONSUMER = process.env.CONSUMER_NAME || 'consumer-1';

/**
 * Proses satu event weather.updated: buat notifikasi untuk setiap
 * pengguna yang berlangganan aktif lokasi tersebut.
 *
 * Idempoten: unique (event_id, user_id) + ON CONFLICT DO NOTHING
 * membuat event yang terproses ulang tidak menggandakan notifikasi.
 */
async function processWeatherEvent(fields) {
  const { rows } = await pool.query(
    `SELECT f.id AS favorite_id, f.user_id, f.name
     FROM favorite_locations f
     JOIN subscriptions s ON s.favorite_id = f.id AND s.user_id = f.user_id
     WHERE f.location_key = $1 AND s.is_active = true`,
    [fields.location_key]
  );

  let created = 0;
  for (const row of rows) {
    const temperature = fields.temperature
      ? `${Number(fields.temperature).toLocaleString('id-ID', { maximumFractionDigits: 1 })}Â°C`
      : 'Suhu tidak diketahui';
    const message = `${temperature}, ${fields.condition || 'kondisi tidak diketahui'}`
      + (fields.humidity ? `, kelembapan ${fields.humidity}%` : '');
    const result = await pool.query(
      `INSERT INTO notifications (user_id, favorite_id, event_id, title, message, payload)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (event_id, user_id) DO NOTHING`,
      [
        row.user_id,
        row.favorite_id,
        fields.event_id,
        `Cuaca ${row.name} diperbarui`,
        message,
        JSON.stringify(fields),
      ]
    );
    created += result.rowCount;
  }

  log('info', 'event.weather_updated_processed', {
    event_id: fields.event_id,
    location_key: fields.location_key,
    subscribers: rows.length,
    notifications_created: created,
  });
  return created;
}

async function startConsumer() {
  // RESP 2 supaya kompatibel dengan Redis lama (Laragon 5.0) dan Redis modern.
  const client = createClient({ url: config.redisUrl, RESP: 2 });
  client.on('error', (err) => log('error', 'consumer.redis_error', { error: err.message }));
  await client.connect();

  try {
    // MKSTREAM: buat stream bila belum ada. $ artinya mulai dari event baru.
    await client.xGroupCreate(STREAM, GROUP, '$', { MKSTREAM: true });
    log('info', 'consumer.group_created', { stream: STREAM, group: GROUP });
  } catch (err) {
    if (!String(err.message).includes('BUSYGROUP')) throw err;
  }

  log('info', 'consumer.started', { stream: STREAM, group: GROUP, consumer: CONSUMER });

  // Loop baca: '>' berarti event baru yang belum pernah dikirim ke group.
  // Event yang gagal diproses tidak di-ACK, jadi tetap pending dan bisa
  // diambil ulang, tidak hilang.
  for (;;) {
    try {
      const response = await client.xReadGroup(
        GROUP,
        CONSUMER,
        [{ key: STREAM, id: '>' }],
        { COUNT: 10, BLOCK: 5000 }
      );
      if (!response) continue;
      for (const stream of response) {
        for (const entry of stream.messages) {
          try {
            await processWeatherEvent(entry.message);
            await client.xAck(STREAM, GROUP, entry.id);
          } catch (err) {
            log('error', 'consumer.process_failed', {
              entry_id: entry.id,
              error: err.message,
            });
          }
        }
      }
    } catch (err) {
      log('error', 'consumer.read_failed', { error: err.message });
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

module.exports = { processWeatherEvent, startConsumer, STREAM, GROUP };