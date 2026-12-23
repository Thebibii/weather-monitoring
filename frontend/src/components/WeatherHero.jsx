import { DEGREE, formatTime } from '../lib/format';

const CONDITION_ICONS = {
  Cerah: '\u2600\uFE0F',
  'Cerah berawan': '\uD83C\uDF24\uFE0F',
  'Berawan sebagian': '\u26C5',
  Mendung: '\u2601\uFE0F',
  Kabut: '\uD83C\uDF2B\uFE0F',
  Gerimis: '\uD83C\uDF26\uFE0F',
  Hujan: '\uD83C\uDF27\uFE0F',
  'Hujan deras': '\u26C8\uFE0F',
  'Badai petir': '\u26C8\uFE0F',
};

// Komponen presentasi: hanya menerima props, tidak memanggil API.
export default function WeatherHero({
  location,
  weather,
  loading,
  currentFavorite,
  onRefresh,
  onToggleFavorite,
  onToggleSubscription,
}) {
  return (
    <header className="hero">
      <p className="eyebrow">Weather Monitoring &amp; Subscription</p>
      <h1>{weather?.location?.name || location.name}</h1>
      <p className="subtitle">
        {[location.admin1, location.country].filter(Boolean).join(', ')}
      </p>
      {weather && (
        <>
          <div className="temperature">
            {Math.round(weather.current.temperature)}{DEGREE}
          </div>
          <p className="condition">
            {CONDITION_ICONS[weather.current.condition] || '\uD83C\uDF21\uFE0F'}{' '}
            {weather.current.condition} Â· Terasa {Math.round(weather.current.apparent_temperature)}{DEGREE}
          </p>
          <p className="meta">
            {weather.meta.stale
              ? `Data terakhir Â· diperbarui ${formatTime(weather.meta.fetched_at)}`
              : `Sumber ${weather.meta.source} Â· ${formatTime(weather.meta.fetched_at)}`}
          </p>
        </>
      )}
      <div className="actions">
        <button type="button" onClick={onRefresh} disabled={loading}>
          {loading ? 'Memuat\u2026' : '\u21BB Perbarui'}
        </button>
        <button
          type="button"
          className={currentFavorite ? 'active' : ''}
          onClick={onToggleFavorite}
          aria-label="Simpan sebagai favorit"
        >
          {currentFavorite ? '\u2605 Favorit aktif' : '\u2606 Favorit'}
        </button>
        <button
          type="button"
          className={currentFavorite?.subscribed ? 'active' : ''}
          onClick={onToggleSubscription}
          aria-label="Nyalakan notifikasi lokasi ini"
        >
          {currentFavorite?.subscribed
            ? '\uD83D\uDD14 Notifikasi aktif'
            : '\uD83D\uDD15 Nyalakan Notifikasi'}
        </button>
      </div>
    </header>
  );
}