// Preferensi kota tamu hanya untuk browser ini. Pengguna login memakai
// preferensi akun dari backend agar tidak tercampur antar-akun.
const GUEST_KEY = 'weather:last-location:guest';

export const DEFAULT_LOCATION = {
  id: 1633419,
  name: 'Kota Padang',
  admin1: 'Sumatera Barat',
  admin2: 'Kota Padang',
  country: 'Indonesia',
  latitude: -0.94924,
  longitude: 100.35427,
  timezone: 'Asia/Jakarta',
};

export function normalizeLocation(location) {
  if (!location) return null;
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const name = String(location.name || '').trim();
  if (!name || Number.isNaN(latitude) || Number.isNaN(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }
  return {
    id: location.id || location.location_id || null,
    name,
    admin1: location.admin1 || null,
    admin2: location.admin2 || null,
    country: location.country || null,
    latitude,
    longitude,
    timezone: location.timezone || null,
  };
}

export function readGuestLocationPreference() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null');
    if (parsed?.version !== 1) return null;
    return normalizeLocation(parsed.location);
  } catch {
    return null;
  }
}

export function writeGuestLocationPreference(location) {
  const normalized = normalizeLocation(location);
  if (!normalized) return;
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify({
      version: 1,
      location: normalized,
      saved_at: new Date().toISOString(),
    }));
  } catch {
    // Penyimpanan browser bisa tidak tersedia; cuaca tetap berjalan.
  }
}