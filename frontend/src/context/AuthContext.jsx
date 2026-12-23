import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { notificationsApi } from '../api/notifications';
import { preferencesApi } from '../api/preferences';
import { setUnauthorizedHandler } from '../api/http';
import { tokenStore } from '../auth/tokenStore';
import {
  normalizeLocation,
  readGuestLocationPreference,
  writeGuestLocationPreference,
} from '../lib/locationPreference';

// Konteks autentikasi global untuk semua halaman.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);
  // Tamu membaca preferensi browser; akun login menggantinya dengan
  // preferensi backend milik akun tersebut.
  const [preferredLocation, setPreferredLocation] = useState(
    () => readGuestLocationPreference()
  );

  const refreshUnread = useCallback(async () => {
    if (!tokenStore.get()) return;
    try {
      const body = await notificationsApi.list();
      setUnread(body.meta.unread);
    } catch {
      // badge bersifat tambahan
    }
  }, []);

  const loadAccountPreference = useCallback(async () => {
    try {
      const body = await preferencesApi.getLocation();
      setPreferredLocation(normalizeLocation(body.data.location));
    } catch {
      // Jangan warisi kota tamu/akun sebelumnya bila preferensi gagal dimuat.
      setPreferredLocation(null);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setUser(null);
      setUnread(0);
      setPreferredLocation(readGuestLocationPreference());
    });
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    (async () => {
      try {
        const body = await authApi.me();
        setUser(body.data.user);
        await loadAccountPreference();
      } catch {
        tokenStore.clear();
        setUser(null);
        setPreferredLocation(readGuestLocationPreference());
      } finally {
        setReady(true);
      }
    })();
    refreshUnread();
  }, [refreshUnread, loadAccountPreference]);

  useEffect(() => {
    if (!user) return undefined;
    const timer = setInterval(refreshUnread, 15000);
    const onFocus = () => refreshUnread();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [user, refreshUnread]);

  const login = useCallback(async (payload) => {
    const body = await authApi.login(payload);
    tokenStore.set(body.data.token);
    setUser(body.data.user);
    await loadAccountPreference();
    refreshUnread();
    return body.data.user;
  }, [refreshUnread, loadAccountPreference]);

  const register = useCallback(async (payload) => {
    const body = await authApi.register(payload);
    tokenStore.set(body.data.token);
    setUser(body.data.user);
    // Akun baru belum punya preferensi; kota tamu tidak diadopsi diam-diam.
    setPreferredLocation(null);
    refreshUnread();
    return body.data.user;
  }, [refreshUnread]);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* token tetap dibuang */ }
    tokenStore.clear();
    setUser(null);
    setUnread(0);
    setPreferredLocation(readGuestLocationPreference());
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const body = await authApi.updateMe(payload);
    setUser(body.data.user);
    return body.data.user;
  }, []);

  const changePassword = useCallback(async (payload) => {
    await authApi.changePassword(payload);
  }, []);

  const savePreferredLocation = useCallback(async (location) => {
    const normalized = normalizeLocation(location);
    if (!normalized) return;
    setPreferredLocation(normalized);
    if (tokenStore.get()) {
      try {
        await preferencesApi.saveLocation(normalized);
      } catch {
        // Pilihan tetap berlaku selama sesi; penyimpanan dicoba lagi
        // pada pilihan kota berikutnya.
      }
    } else {
      writeGuestLocationPreference(normalized);
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      unread,
      setUnread,
      ready,
      preferredLocation,
      savePreferredLocation,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      refreshUnread,
    }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}