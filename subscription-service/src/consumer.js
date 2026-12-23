const { createClient } = require('redis');
const notificationService = require('./services/notificationService');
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
  return notificationService.createFromWeatherEvent(fields);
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