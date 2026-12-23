import { RefreshCw, Star, Bell, BellRing, MapPin } from 'lucide-react';
import { DEGREE, formatUpdated } from '../lib/format';
import { ConditionIcon } from './icons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

// Hero ala aplikasi Cuaca iOS: nama kota, suhu raksasa tipis, kondisi,
// lalu aksi glass. Ikon semuanya SVG.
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
      <p className="eyebrow">
        <MapPin size={13} strokeWidth={2.2} aria-hidden="true" />
        {[location.admin1, location.country].filter(Boolean).join(', ') || 'Weather Monitoring'}
      </p>
      <h1>{weather?.location?.name || location.name}</h1>
      {weather ? (
        <>
          <div className="temperature" aria-label={`Suhu ${Math.round(weather.current.temperature)} derajat`}>
            {Math.round(weather.current.temperature)}<span className="degree">{DEGREE}</span>
          </div>
          <p className="condition">
            <ConditionIcon condition={weather.current.condition} size={20} />
            {weather.current.condition}
            <span className="condition-sep" aria-hidden="true" />
            Terasa {Math.round(weather.current.apparent_temperature)}{DEGREE}
          </p>
          <p className="meta">
            {weather.meta.stale
              ? `Data terakhir \u00B7 diperbarui ${formatUpdated(weather.meta.fetched_at, weather.location.timezone)}`
              : `Diperbarui ${formatUpdated(weather.meta.fetched_at, weather.location.timezone)}`}
          </p>
        </>
      ) : (
        <div className="hero-skeleton" aria-hidden="true">
          <Skeleton className="skeleton-temp" />
          <Skeleton className="skeleton-line" />
        </div>
      )}
      <div className="actions">
        <Button type="button" variant="ghost" className="glass-button" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} strokeWidth={2.1} className={loading ? 'spin' : ''} aria-hidden="true" />
          {loading ? 'Memuat' : 'Perbarui'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className={`glass-button ${currentFavorite ? 'is-active' : ''}`}
          onClick={onToggleFavorite}
          aria-pressed={Boolean(currentFavorite)}
        >
          <Star
            size={16}
            strokeWidth={2.1}
            fill={currentFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          Favorit
        </Button>
        <Button
          type="button"
          variant="ghost"
          className={`glass-button ${currentFavorite?.subscribed ? 'is-active' : ''}`}
          onClick={onToggleSubscription}
          aria-pressed={Boolean(currentFavorite?.subscribed)}
        >
          {currentFavorite?.subscribed
            ? <BellRing size={16} strokeWidth={2.1} aria-hidden="true" />
            : <Bell size={16} strokeWidth={2.1} aria-hidden="true" />}
          Notifikasi
        </Button>
      </div>
    </header>
  );
}