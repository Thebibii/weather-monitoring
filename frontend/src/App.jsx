import { useCallback, useEffect, useMemo, useState } from 'react';
import { weatherApi } from './api/weather';
import { authApi } from './api/auth';
import { favoritesApi } from './api/favorites';
import { notificationsApi } from './api/notifications';
import { setUnauthorizedHandler } from './api/http';
import { tokenStore } from './auth/tokenStore';
import WeatherHero from './components/WeatherHero';
import SearchBar from './components/SearchBar';
import Forecast from './components/Forecast';
import FavoritesTab from './components/FavoritesTab';
import NotificationsTab from './components/NotificationsTab';
import ProfileTab from './components/ProfileTab';
import TabBar from './components/TabBar';
import { skyTheme } from './components/icons';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import './App.css';

// Lokasi awal: Padang. Pengunjung langsung melihat cuaca tanpa login.
const DEFAULT_LOCATION = {
  id: 1633419,
  name: 'Kota Padang',
  admin1: 'Sumatera Barat',
  country: 'Indonesia',
  latitude: -0.94924,
  longitude: 100.35427,
  timezone: 'Asia/Jakarta',
};

// App hanya orkestrasi state; pengambilan data lewat client API per
// resource, tampilan lewat komponen presentasi.
export default function App() {
  const [tab, setTab] = useState('cuaca');
  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [user, setUser] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [notice, setNotice] = useState('');

  const loadWeather = useCallback(async (loc, refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const body = await weatherApi.currentWeather(loc, refresh);
      setWeather(body.data);
      if (refresh) setNotice('Cuaca diperbarui. Notifikasi dikirim ke pelanggan lokasi ini.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFavorites = useCallback(async () => {
    if (!tokenStore.get()) return;
    const body = await favoritesApi.list();
    setFavorites(body.data);
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!tokenStore.get()) return;
    const body = await notificationsApi.list();
    setNotifications(body.data);
    setUnread(body.meta.unread);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setUser(null);
      setNotice('Sesi berakhir. Silakan login lagi.');
    });
    loadWeather(DEFAULT_LOCATION);
    if (tokenStore.get()) {
      authApi.me()
        .then((body) => setUser(body.data.user))
        .catch(() => tokenStore.clear());
      loadFavorites().catch(() => {});
      loadNotifications().catch(() => {});
    }
  }, [loadWeather, loadFavorites, loadNotifications]);

  const currentFavorite = useMemo(
    () => favorites.find((f) => f.location_id === location.id
      || (Math.abs(f.latitude - location.latitude) < 0.001
        && Math.abs(f.longitude - location.longitude) < 0.001)),
    [favorites, location]
  );

  async function handleSearch(event) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    try {
      const body = await weatherApi.searchLocations(query.trim());
      setResults(body.data);
    } catch (err) {
      setError(err.message);
    }
  }

  function chooseLocation(loc) {
    setLocation(loc);
    setResults([]);
    setQuery('');
    setTab('cuaca');
    loadWeather(loc);
  }

  function requireLogin() {
    if (user) return true;
    setNotice('Login dulu untuk menyimpan favorit dan langganan.');
    setTab('profil');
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

  async function handleAuth(event, mode) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      name: form.get('name'),
      email: form.get('email'),
      password: form.get('password'),
    };
    try {
      const body = mode === 'register'
        ? await authApi.register(payload)
        : await authApi.login({ email: payload.email, password: payload.password });
      tokenStore.set(body.data.token);
      setUser(body.data.user);
      setNotice(`Halo, ${body.data.user.name}.`);
      await Promise.all([loadFavorites(), loadNotifications()]);
      setTab('cuaca');
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    tokenStore.clear();
    setUser(null);
    setFavorites([]);
    setNotifications([]);
    setUnread(0);
    setNotice('Kamu sudah keluar.');
  }

  async function markRead(id) {
    await notificationsApi.markRead(id);
    await loadNotifications();
  }

  function changeTab(next) {
    setTab(next);
    if (next === 'favorit') loadFavorites().catch(() => {});
    if (next === 'notifikasi') loadNotifications().catch(() => {});
  }

  return (
    <div className={`app ${skyTheme(weather)}`}>
      <WeatherHero
        location={location}
        weather={weather}
        loading={loading}
        currentFavorite={currentFavorite}
        onRefresh={() => loadWeather(location, true)}
        onToggleFavorite={toggleFavorite}
        onToggleSubscription={toggleSubscription}
      />
      {notice && <Alert className="notice glass"><CircleCheck size={17} strokeWidth={2.1} aria-hidden="true" /><AlertDescription>{notice}</AlertDescription></Alert>}
      {error && <Alert variant="destructive" className="error glass"><CircleAlert size={17} strokeWidth={2.1} aria-hidden="true" /><AlertDescription>{error}</AlertDescription></Alert>}
      {tab === 'cuaca' && (
        <main>
          <SearchBar
            query={query}
            setQuery={setQuery}
            results={results}
            onSearch={handleSearch}
            onChoose={chooseLocation}
          />
          <Forecast weather={weather} loading={loading} />
        </main>
      )}
      {tab === 'favorit' && (
        <main>
          <FavoritesTab user={user} favorites={favorites} onChoose={chooseLocation} />
        </main>
      )}
      {tab === 'notifikasi' && (
        <main>
          <NotificationsTab user={user} notifications={notifications} onMarkRead={markRead} />
        </main>
      )}
      {tab === 'profil' && (
        <main>
          <ProfileTab user={user} onAuth={handleAuth} onLogout={logout} />
        </main>
      )}
      <TabBar tab={tab} unread={unread} onChange={changeTab} />
    </div>
  );
}