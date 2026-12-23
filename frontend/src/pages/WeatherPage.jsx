import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { weatherApi } from '../api/weather';
import { favoritesApi } from '../api/favorites';
import { useAuth } from '../context/AuthContext';
import WeatherHero from '../components/WeatherHero';
import SearchBar from '../components/SearchBar';
import Forecast from '../components/Forecast';
import { skyTheme } from '../components/icons';

const DEFAULT_LOCATION = {
  id: 1633419,
  name: 'Kota Padang',
  admin1: 'Sumatera Barat',
  admin2: 'Kota Padang',
  country: 'Indonesia',
  latitude: -0.94924,
  longitude: 100.35427,
  timezone: 'Asia/Jakarta',
};

function locationFromParams(params) {
  const latitude = Number(params.get('lat'));
  const longitude = Number(params.get('lon'));
  if (!params.get('name') || Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return DEFAULT_LOCATION;
  }
  return {
    id: params.get('id') ? Number(params.get('id')) : null,
    name: params.get('name'),
    admin1: params.get('admin1') || null,
    admin2: params.get('admin2') || null,
    country: params.get('country') || null,
    latitude,
    longitude,
    timezone: params.get('tz') || null,
  };
}

export function locationSearch(loc) {
  const params = new URLSearchParams({
    name: loc.name,
    lat: loc.latitude,
    lon: loc.longitude,
    ...(loc.id || loc.location_id ? { id: loc.id || loc.location_id } : {}),
    ...(loc.admin1 ? { admin1: loc.admin1 } : {}),
    ...(loc.admin2 ? { admin2: loc.admin2 } : {}),
    ...(loc.country ? { country: loc.country } : {}),
    ...(loc.timezone ? { tz: loc.timezone } : {}),
  });
  return `/?${params}`;
}

// Halaman cuaca: lokasi terpilih hidup di URL agar bisa di-refresh
// dan dibagikan.
export default function WeatherPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { setTheme } = useOutletContext();
  const { user, refreshUnread } = useAuth();
  const location = useMemo(() => locationFromParams(params), [params]);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [favorites, setFavorites] = useState([]);

  const loadWeather = useCallback(async (loc, refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const body = await weatherApi.currentWeather(loc, refresh);
      setWeather(body.data);
      setTheme(skyTheme(body.data));
      if (refresh) {
        setNotice('Cuaca diperbarui. Notifikasi dikirim ke pelanggan lokasi ini.');
        setTimeout(refreshUnread, 1200);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [setTheme, refreshUnread]);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      return;
    }
    try {
      const body = await favoritesApi.list();
      setFavorites(body.data);
    } catch {
      setFavorites([]);
    }
  }, [user]);

  useEffect(() => { loadWeather(location); }, [location, loadWeather]);
  useEffect(() => { loadFavorites(); }, [loadFavorites]);

  const currentFavorite = useMemo(
    () => favorites.find((f) => Math.abs(f.latitude - location.latitude) < 0.01
      && Math.abs(f.longitude - location.longitude) < 0.01),
    [favorites, location]
  );

  async function handleSearch(event) {
    event.preventDefault();
    if (searching || query.trim().length < 2) return;
    setSearching(true);
    setResults([]);
    setError('');
    setNotice('');
    try {
      const body = await weatherApi.searchLocations(query.trim());
      setResults(body.data);
      if (body.data.length === 0) setNotice('Lokasi tidak ditemukan.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  function chooseLocation(loc) {
    setResults([]);
    setQuery('');
    setParams(new URLSearchParams(locationSearch(loc).slice(2)));
  }

  function requireLogin() {
    if (user) return true;
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    navigate('/login?next=' + next);
    return false;
  }

  async function toggleFavorite() {
    if (!requireLogin()) return;
    try {
      if (currentFavorite) {
        await favoritesApi.remove(currentFavorite.id);
        setNotice(`${location.name} dihapus dari favorit.`);
      } else {
        await favoritesApi.add(location);
        setNotice(`${location.name} disimpan sebagai favorit.`);
      }
      await loadFavorites();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleSubscription() {
    if (!requireLogin()) return;
    try {
      let favorite = currentFavorite;
      if (!favorite) {
        const body = await favoritesApi.add(location);
        favorite = body.data;
      }
      await favoritesApi.setSubscription(favorite.id, !favorite.subscribed);
      setNotice(!favorite.subscribed
        ? `Notifikasi ${location.name} dinyalakan.`
        : `Notifikasi ${location.name} dimatikan.`);
      await loadFavorites();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="weather-layout">
      <div className="weather-main">
        <WeatherHero
          location={location}
          weather={weather}
          loading={loading}
          currentFavorite={currentFavorite}
          onRefresh={() => loadWeather(location, true)}
          onToggleFavorite={toggleFavorite}
          onToggleSubscription={toggleSubscription}
        />
        {notice && (
          <Alert className="notice glass">
            <CircleCheck size={17} strokeWidth={2.1} aria-hidden="true" />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive" className="error glass">
            <CircleAlert size={17} strokeWidth={2.1} aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <SearchBar
          query={query}
          setQuery={setQuery}
          results={results}
          searching={searching}
          onSearch={handleSearch}
          onChoose={chooseLocation}
        />
      </div>
      <div className="weather-side">
        <Forecast weather={weather} loading={loading} />
      </div>
    </div>
  );
}