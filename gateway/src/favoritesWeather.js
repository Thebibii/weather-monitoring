const config = require('./config');
const { log } = require('./logger');
const { requestIdHeader } = require('./context');

// Agregasi favorit + cuaca: satu panggilan frontend untuk kartu banyak
// kota, bukan satu panggilan per kota. Kegagalan cuaca satu kota tidak
// menggagalkan seluruh daftar.
async function favoritesWeather(req, res) {
  const headers = {
    'Content-Type': 'application/json',
    ...requestIdHeader(),
    ...(req.headers.authorization
      ? { Authorization: req.headers.authorization }
      : {}),
  };

  let favorites;
  try {
    const upstream = await fetch(`${config.services.subscription.url}/favorites`, {
      headers,
      signal: AbortSignal.timeout(config.proxyTimeoutMs),
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json(await upstream.json().catch(() => ({
        message: 'Gagal mengambil lokasi favorit.',
      })));
    }
    favorites = (await upstream.json()).data || [];
  } catch (err) {
    log('error', 'gateway.favorites_weather_failed', { error: err.message });
    return res.status(502).json({
      message: 'Layanan di belakang gateway tidak merespons.',
    });
  }

  const data = await Promise.all(favorites.map(async (favorite) => {
    const params = new URLSearchParams({
      latitude: favorite.latitude,
      longitude: favorite.longitude,
      name: favorite.name,
      ...(favorite.admin1 ? { admin1: favorite.admin1 } : {}),
      ...(favorite.country ? { country: favorite.country } : {}),
      ...(favorite.location_id ? { location_id: favorite.location_id } : {}),
      ...(favorite.timezone ? { timezone: favorite.timezone } : {}),
    });
    try {
      const upstream = await fetch(
        `${config.services.weather.url}/api/weather/current?${params}`,
        { headers, signal: AbortSignal.timeout(config.proxyTimeoutMs) }
      );
      if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
      const body = await upstream.json();
      return { ...favorite, weather: body.data, weather_error: null };
    } catch (err) {
      log('warn', 'gateway.favorite_weather_degraded', {
        favorite_id: favorite.id,
        error: err.message,
      });
      return { ...favorite, weather: null, weather_error: 'Cuaca tidak tersedia.' };
    }
  }));

  return res.json({ message: 'Lokasi favorit beserta cuacanya.', data });
}

module.exports = { favoritesWeather };