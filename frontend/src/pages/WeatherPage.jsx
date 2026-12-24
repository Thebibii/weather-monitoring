import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { CircleAlert, CircleCheck, SearchX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { weatherApi } from '../api/weather';
import { favoritesApi } from '../api/favorites';
import { useAuth } from '../context/AuthContext';
import WeatherHero from '../components/WeatherHero';
import SearchBar from '../components/SearchBar';
import Forecast from '../components/Forecast';
import { skyTheme } from '../components/icons';
import { DEFAULT_LOCATION } from '../lib/locationPreference';

const PENDING_ACTION_KEY = 'pending-weather-action';


function locationFromParams(params) {
  const latitude = Number(params.get('lat'));
  const longitude = Number(params.get('lon'));
  if (!params.get('name') || Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return null;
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

// Halaman cuaca: URL eksplisit menang; tanpa URL memakai kota terakhir
// milik akun/tamu; Padang hanya fallback pertama.
export default function WeatherPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { setTheme } = useOutletContext();
  const { user, ready, authError, preferredLocation, savePreferredLocation, refreshUnread } = useAuth();
  const explicitLocation = useMemo(() => locationFromParams(params), [params]);
  const location = explicitLocation
    || (ready ? (preferredLocation || DEFAULT_LOCATION) : null);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const pendingHandled = useRef(false);
  const weatherRequestId = useRef(0);

  const loadWeather = useCallback(async (loc, refresh = false) => {
    if (!loc) return;
    // Hanya permintaan terakhir yang boleh mengubah tampilan. Respons
    // kota lama yang datang terlambat tidak menimpa kota tujuan.
    const requestId = weatherRequestId.current + 1;
    weatherRequestId.current = requestId;
    setLoading(true);
    setError('');
    try {
      const body = await weatherApi.currentWeather(loc, refresh);
      if (weatherRequestId.current !== requestId) return;
      setWeather(body.data);
      setTheme(skyTheme(body.data), loc);
      if (refresh) {
        setNotice(user
          ? 'Cuaca diperbarui. Notifikasi dikirim ke pengguna yang berlangganan kota ini.'
          : 'Cuaca diperbarui.');
        setTimeout(refreshUnread, 1200);
      }
    } catch (err) {
      if (weatherRequestId.current === requestId) setError(err.message);
    } finally {
      if (weatherRequestId.current === requestId) setLoading(false);
    }
  }, [setTheme, refreshUnread, user]);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      setFavoritesReady(false);
      return;
    }
    try {
      const body = await favoritesApi.list();
      setFavorites(body.data);
    } catch {
      setFavorites([]);
    } finally {
      setFavoritesReady(true);
    }
  }, [user]);

  useEffect(() => { if (location) loadWeather(location); }, [location, loadWeather]);

  // Data kota sebelumnya tidak boleh tampil di bawah nama/wilayah kota
  // baru selama pemuatan. Refresh kota yang sama tetap menampilkan data
  // lama sampai data segar tiba.
  const visibleWeather = weather && location
    && Math.abs(Number(weather.location.latitude) - location.latitude) < 0.01
    && Math.abs(Number(weather.location.longitude) - location.longitude) < 0.01
    ? weather
    : null;
  useEffect(() => { loadFavorites(); }, [loadFavorites]);

  useEffect(() => {
    document.title = visibleWeather && location
      ? `${location.name} ${Math.round(visibleWeather.current.temperature)}\u00B0 \u2014 Cuaca`
      : 'Cuaca \u2014 Weather Monitoring & Subscription';
  }, [location, visibleWeather]);

  // Aksi tamu yang tertunda (bintang/lonceng sebelum login) dijalankan
  // otomatis setelah pengguna kembali dari halaman login.
  useEffect(() => {
    if (!user || !location || !favoritesReady || pendingHandled.current) return;
    let pending = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING_ACTION_KEY) || 'null');
    } catch {
      pending = null;
    }
    if (!pending?.location) return;
    const samePlace = Math.abs(pending.location.latitude - location.latitude) < 0.01
      && Math.abs(pending.location.longitude - location.longitude) < 0.01;
    if (!samePlace) return;
    pendingHandled.current = true;
    sessionStorage.removeItem(PENDING_ACTION_KEY);
    (async () => {
      try {
        let favorite = favorites.find(
          (f) => Math.abs(f.latitude - location.latitude) < 0.01
            && Math.abs(f.longitude - location.longitude) < 0.01
        );
        if (!favorite) {
          const body = await favoritesApi.add(location);
          favorite = body.data;
        }
        if (pending.action === 'subscription' && !favorite.subscribed) {
          await favoritesApi.setSubscription(favorite.id, true);
          setNotice(`${location.name} tersimpan dan notifikasinya dinyalakan.`);
        } else {
          setNotice(`${location.name} tersimpan sebagai favorit.`);
        }
        await loadFavorites();
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [user, favoritesReady, favorites, location, loadFavorites]);

  const currentFavorite = useMemo(
    () => (location ? favorites.find((f) => Math.abs(f.latitude - location.latitude) < 0.01
      && Math.abs(f.longitude - location.longitude) < 0.01) : undefined),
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
      if (body.data.length === 0) {
        setNotice('Lokasi tidak ditemukan. Coba nama kota atau kabupaten, misalnya Batusangkar.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  function chooseLocation(loc) {
    setResults([]);
    setQuery('');
    // Hanya pilihan eksplisit yang mengubah preferensi; membuka link
    // kota dari orang lain tidak menimpa kota pembuka pengguna.
    savePreferredLocation(loc);
    setParams(new URLSearchParams(locationSearch(loc).slice(2)));
  }

  function requireLogin(action) {
    if (user) return true;
    if (authError) {
      setError('Layanan akun sedang tidak tersedia. Sesi Anda tidak dihapus; coba lagi setelah layanan pulih.');
      return false;
    }
    sessionStorage.setItem(
      PENDING_ACTION_KEY,
      JSON.stringify({ action, location })
    );
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    navigate('/login?next=' + next);
    return false;
  }

  function handleQueryChange(value) {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      setNotice('');
      setError('');
    }
  }

  async function toggleFavorite() {
    if (!requireLogin('favorite')) return;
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
    if (!requireLogin('subscription')) return;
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

  if (!location) {
    return (
      <div className="weather-layout" aria-busy="true">
        <div className="weather-main">
          <div className="hero-skeleton" aria-hidden="true">
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-temp" />
            <Skeleton className="skeleton-line" />
          </div>
        </div>
        <div className="weather-side">
          <Forecast weather={null} loading />
        </div>
      </div>
    );
  }

  return (
    <div className="weather-layout">
      <div className="weather-main">
        <WeatherHero
          location={location}
          weather={visibleWeather}
          loading={loading}
          currentFavorite={currentFavorite}
          onRefresh={() => loadWeather(location, true)}
          onToggleFavorite={toggleFavorite}
          onToggleSubscription={toggleSubscription}
        />
        {notice && (
          <Alert className="notice glass">
            {notice.startsWith('Lokasi tidak ditemukan')
              ? <SearchX size={17} strokeWidth={2.1} aria-hidden="true" />
              : <CircleCheck size={17} strokeWidth={2.1} aria-hidden="true" />}
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive" className="error glass">
            <CircleAlert size={17} strokeWidth={2.1} aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
            {!visibleWeather && (
              <Button
                type="button"
                variant="ghost"
                className="glass-button small retry-button"
                onClick={() => loadWeather(location)}
                disabled={loading}
              >
                <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
                Coba lagi
              </Button>
            )}
          </Alert>
        )}
        <SearchBar
          query={query}
          setQuery={handleQueryChange}
          results={results}
          searching={searching}
          onSearch={handleSearch}
          onChoose={chooseLocation}
        />
      </div>
      <div className="weather-side">
        <Forecast weather={visibleWeather} loading={loading || !visibleWeather} />
      </div>
    </div>
  );
}