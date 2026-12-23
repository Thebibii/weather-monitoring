import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from './api';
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

const CONDITION_ICONS = {
  Cerah: 'â˜€ï¸',
  'Cerah berawan': 'ðŸŒ¤ï¸',
  'Berawan sebagian': 'â›…',
  Mendung: 'â˜ï¸',
  Kabut: 'ðŸŒ«ï¸',
  Gerimis: 'ðŸŒ¦ï¸',
  Hujan: 'ðŸŒ§ï¸',
  'Hujan deras': 'â›ˆï¸',
  'Badai petir': 'â›ˆï¸',
};

function formatTime(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function formatHour(iso) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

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
      const body = await api.currentWeather(loc, refresh);
      setWeather(body.data);
      if (refresh) setNotice('Cuaca diperbarui. Notifikasi dikirim ke pelanggan lokasi ini.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFavorites = useCallback(async () => {
    if (!getToken()) return;
    const body = await api.favorites();
    setFavorites(body.data);
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!getToken()) return;
    const body = await api.notifications();
    setNotifications(body.data);
    setUnread(body.meta.unread);
  }, []);

  useEffect(() => {
    loadWeather(DEFAULT_LOCATION);
    if (getToken()) {
      api.me()
        .then((body) => setUser(body.data.user))
        .catch(() => setToken(null));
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
      const body = await api.searchLocations(query.trim());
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
        await api.deleteFavorite(currentFavorite.id);
        setNotice(`${location.name} dihapus dari favorit.`);
      } else {
        await api.addFavorite(location);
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
        const body = await api.addFavorite(location);
        favorite = body.data;
      }
      await api.setSubscription(favorite.id, !favorite.subscribed);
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
        ? await api.register(payload)
        : await api.login({ email: payload.email, password: payload.password });
      setToken(body.data.token);
      setUser(body.data.user);
      setNotice(`Halo, ${body.data.user.name}.`);
      await Promise.all([loadFavorites(), loadNotifications()]);
      setTab('cuaca');
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setFavorites([]);
    setNotifications([]);
    setUnread(0);
    setNotice('Kamu sudah keluar.');
  }

  async function markRead(id) {
    await api.markNotificationRead(id);
    await loadNotifications();
  }

  const hourly = weather?.forecast?.hourly;
  const hourlyItems = hourly?.time
    ? hourly.time.slice(0, 24).map((time, i) => ({
      time,
      temperature: hourly.temperature_2m?.[i],
      rain: hourly.precipitation_probability?.[i],
    }))
    : [];
  const daily = weather?.forecast?.daily;
  const dailyItems = daily?.time
    ? daily.time.map((time, i) => ({
      time,
      max: daily.temperature_2m_max?.[i],
      min: daily.temperature_2m_min?.[i],
      rain: daily.precipitation_probability_max?.[i],
    }))
    : [];

  return (
    <div className="app">
      <header className="hero">
        <p className="eyebrow">Weather Monitoring &amp; Subscription</p>
        <h1>{weather?.location?.name || location.name}</h1>
        <p className="subtitle">
          {[location.admin1, location.country].filter(Boolean).join(', ')}
        </p>
        {weather && (
          <>
            <div className="temperature">
              {Math.round(weather.current.temperature)}Â°
            </div>
            <p className="condition">
              {CONDITION_ICONS[weather.current.condition] || 'ðŸŒ¡ï¸'}{' '}
              {weather.current.condition} Â· Terasa {Math.round(weather.current.apparent_temperature)}Â°
            </p>
            <p className="meta">
              {weather.meta.stale
                ? `Data terakhir Â· diperbarui ${formatTime(weather.meta.fetched_at)}`
                : `Sumber ${weather.meta.source} Â· ${formatTime(weather.meta.fetched_at)}`}
            </p>
          </>
        )}
        <div className="actions">
          <button type="button" onClick={() => loadWeather(location, true)} disabled={loading}>
            {loading ? 'Memuatâ€¦' : 'â†» Perbarui'}
          </button>
          <button
            type="button"
            className={currentFavorite ? 'active' : ''}
            onClick={toggleFavorite}
            aria-label="Simpan sebagai favorit"
          >
            {currentFavorite ? 'â˜… Favorit aktif' : 'â˜† Favorit'}
          </button>
          <button
            type="button"
            className={currentFavorite?.subscribed ? 'active' : ''}
            onClick={toggleSubscription}
            aria-label="Nyalakan notifikasi lokasi ini"
          >
            {currentFavorite?.subscribed ? 'ðŸ”” Notifikasi aktif' : 'ðŸ”• Nyalakan Notifikasi'}
          </button>
        </div>
      </header>

      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {tab === 'cuaca' && (
        <main>
          <form className="search" onSubmit={handleSearch}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kota, misalnya Bukittinggi"
              aria-label="Cari lokasi"
            />
            <button type="submit">Cari</button>
          </form>
          {results.length > 0 && (
            <ul className="results">
              {results.map((loc) => (
                <li key={`${loc.id}-${loc.latitude}-${loc.longitude}`}>
                  <button type="button" onClick={() => chooseLocation(loc)}>
                    <strong>{loc.name}</strong>
                    <span>{[loc.admin1, loc.country].filter(Boolean).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {weather && (
            <>
              <section className="card">
                <h2>Detail saat ini</h2>
                <div className="metrics">
                  <div><span>Kelembapan</span><strong>{weather.current.humidity}%</strong></div>
                  <div><span>Angin</span><strong>{weather.current.wind_speed} km/j</strong></div>
                  <div><span>Terasa seperti</span><strong>{Math.round(weather.current.apparent_temperature)}Â°C</strong></div>
                  <div><span>Diamati</span><strong>{formatTime(weather.current.observed_at)}</strong></div>
                </div>
              </section>

              <section className="card">
                <h2>Prakiraan per jam</h2>
                <div className="hourly">
                  {hourlyItems.map((item) => (
                    <div key={item.time} className="hour">
                      <span>{formatHour(item.time)}</span>
                      <strong>{Math.round(item.temperature)}Â°</strong>
                      <small>{item.rain ?? 0}% hujan</small>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card">
                <h2>7 hari ke depan</h2>
                <ul className="daily">
                  {dailyItems.map((item) => (
                    <li key={item.time}>
                      <span>{new Date(item.time).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                      <span>{item.rain ?? 0}% hujan</span>
                      <strong>{Math.round(item.min)}Â° â€“ {Math.round(item.max)}Â°</strong>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </main>
      )}

      {tab === 'favorit' && (
        <main>
          <section className="card">
            <h2>Lokasi favorit</h2>
            {!user && <p>Login untuk melihat dan mengelola lokasi favorit.</p>}
            {user && favorites.length === 0 && <p>Belum ada favorit. Simpan lokasi dari tab Cuaca.</p>}
            <ul className="list">
              {favorites.map((fav) => (
                <li key={fav.id}>
                  <button
                    type="button"
                    onClick={() => chooseLocation({ ...fav, id: fav.location_id })}
                  >
                    <strong>{fav.name}</strong>
                    <span>{[fav.admin1, fav.country].filter(Boolean).join(', ')}</span>
                    <span>{fav.subscribed ? 'ðŸ”” Notifikasi aktif' : 'ðŸ”• Notifikasi mati'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}

      {tab === 'notifikasi' && (
        <main>
          <section className="card">
            <h2>Notifikasi cuaca</h2>
            {!user && <p>Login untuk melihat notifikasi lokasi yang kamu langganan.</p>}
            {user && notifications.length === 0 && (
              <p>Belum ada notifikasi. Nyalakan notifikasi pada lokasi favorit, lalu perbarui cuacanya.</p>
            )}
            <ul className="list">
              {notifications.map((item) => (
                <li key={item.id} className={item.is_read ? 'read' : 'unread'}>
                  <strong>{item.title}</strong>
                  <span>{item.message}</span>
                  <small>{formatTime(item.created_at)}</small>
                  {!item.is_read && (
                    <button type="button" onClick={() => markRead(item.id)}>
                      Tandai sudah dibaca
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}

      {tab === 'profil' && (
        <main>
          <section className="card">
            <h2>Profil</h2>
            {user ? (
              <>
                <p><strong>{user.name}</strong></p>
                <p>{user.email}</p>
                <button type="button" className="primary" onClick={logout}>Keluar</button>
              </>
            ) : (
              <>
                <form className="auth" onSubmit={(e) => handleAuth(e, 'login')}>
                  <h3>Masuk</h3>
                  <input name="email" type="email" placeholder="Email" required />
                  <input name="password" type="password" placeholder="Password" required />
                  <button type="submit" className="primary">Masuk</button>
                </form>
                <form className="auth" onSubmit={(e) => handleAuth(e, 'register')}>
                  <h3>Daftar</h3>
                  <input name="name" placeholder="Nama" required />
                  <input name="email" type="email" placeholder="Email" required />
                  <input name="password" type="password" placeholder="Password minimal 8 karakter" minLength={8} required />
                  <button type="submit" className="primary">Daftar</button>
                </form>
              </>
            )}
          </section>
        </main>
      )}

      <nav className="tabbar" aria-label="Navigasi utama">
        <button type="button" className={tab === 'cuaca' ? 'active' : ''} onClick={() => setTab('cuaca')}>ðŸŒ¤ï¸<span>Cuaca</span></button>
        <button type="button" className={tab === 'favorit' ? 'active' : ''} onClick={() => { setTab('favorit'); loadFavorites().catch(() => {}); }}>â˜…<span>Favorit</span></button>
        <button type="button" className={tab === 'notifikasi' ? 'active' : ''} onClick={() => { setTab('notifikasi'); loadNotifications().catch(() => {}); }}>
          ðŸ””<span>Notifikasi{unread > 0 ? ` (${unread})` : ''}</span>
        </button>
        <button type="button" className={tab === 'profil' ? 'active' : ''} onClick={() => setTab('profil')}>ðŸ‘¤<span>Profil</span></button>
      </nav>
    </div>
  );
}