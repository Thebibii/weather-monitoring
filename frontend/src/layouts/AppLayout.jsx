import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { useAuth } from '../context/AuthContext';
import TabBar from '../components/TabBar';
import { weatherApi } from '../api/weather';
import { skyTheme } from '../components/icons';
import { DEFAULT_LOCATION } from '../lib/locationPreference';
import { tokenStore } from '../auth/tokenStore';

const THEMES = new Set([
  'theme-clear', 'theme-cloudy', 'theme-rain',
  'theme-storm', 'theme-fog', 'theme-night',
]);

function themeCacheKey(identity, location) {
  return `weather:sky-theme:${identity}:`
    + `${Number(location.latitude).toFixed(3)},${Number(location.longitude).toFixed(3)}`;
}

function readCachedTheme(identity, location) {
  try {
    const theme = sessionStorage.getItem(themeCacheKey(identity, location));
    return THEMES.has(theme) ? theme : null;
  } catch {
    return null;
  }
}

const LAST_THEME_KEY = 'weather:last-sky-theme';

function readLastTheme() {
  try {
    const theme = localStorage.getItem(LAST_THEME_KEY);
    return THEMES.has(theme) ? theme : null;
  } catch {
    return null;
  }
}

function writeCachedTheme(identity, location, theme) {
  try {
    sessionStorage.setItem(themeCacheKey(identity, location), theme);
    // Tema terakhir dipakai sebagai warna awal render berikutnya agar
    // refresh tidak berkedip dari tema bawaan ke tema cuaca sebenarnya.
    localStorage.setItem(LAST_THEME_KEY, theme);
  } catch {
    // Cache tema hanya mencegah kedipan warna.
  }
}

// Layout shell: top bar glass di semua ukuran, tab bar bawah khusus
// mobile. Tema langit global mengikuti kota preferensi/default pada
// halaman non-cuaca dan kota yang sedang dibuka pada halaman cuaca.
export default function AppLayout() {
  const { pathname } = useLocation();
  const { user, ready, preferredLocation, refreshUnread } = useAuth();
  const identity = user?.id || 'guest';
  const themeRequestId = useRef(0);
  const [theme, setThemeState] = useState(() => {
    const last = readLastTheme();
    if (last) return last;
    if (tokenStore.get()) return 'theme-night';
    const location = preferredLocation || DEFAULT_LOCATION;
    return readCachedTheme('guest', location) || 'theme-night';
  });

  const applyTheme = useCallback((nextTheme, location) => {
    if (!THEMES.has(nextTheme)) return;
    setThemeState(nextTheme);
    if (location) writeCachedTheme(identity, location, nextTheme);
  }, [identity]);

  useEffect(() => { refreshUnread(); }, [pathname, refreshUnread]);

  useEffect(() => {
    const titles = {
      '/favorit': 'Favorit \u2014 Cuaca',
      '/notifikasi': 'Notifikasi \u2014 Cuaca',
      '/profil': 'Profil \u2014 Cuaca',
      '/login': 'Masuk \u2014 Cuaca',
      '/register': 'Daftar \u2014 Cuaca',
    };
    if (titles[pathname]) document.title = titles[pathname];
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/' || !ready) return undefined;
    const location = preferredLocation || DEFAULT_LOCATION;
    const cached = readCachedTheme(identity, location);
    if (cached) setThemeState(cached);

    const requestId = themeRequestId.current + 1;
    themeRequestId.current = requestId;
    weatherApi.currentWeather(location, false)
      .then((body) => {
        if (themeRequestId.current === requestId) {
          applyTheme(skyTheme(body.data), location);
        }
      })
      .catch(() => {
        if (themeRequestId.current === requestId && !cached) {
          setThemeState('theme-night');
        }
      });
    return undefined;
  }, [pathname, ready, preferredLocation, identity, applyTheme]);

  return (
    <div className={`app ${theme}`}>
      <TopBar />
      <main className="content">
        <Outlet context={{ setTheme: applyTheme }} />
      </main>
      <TabBar />
    </div>
  );
}