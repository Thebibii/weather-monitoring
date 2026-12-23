import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { notificationsApi } from '../api/notifications';
import { setUnauthorizedHandler } from '../api/http';
import { tokenStore } from '../auth/tokenStore';

// Konteks autentikasi global untuk semua halaman.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);

  const refreshUnread = useCallback(async () => {
    if (!tokenStore.get()) return;
    try {
      const body = await notificationsApi.list();
      setUnread(body.meta.unread);
    } catch {
      // badge bersifat tambahan
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setUser(null);
      setUnread(0);
    });
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    authApi.me()
      .then((body) => setUser(body.data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true));
    refreshUnread();
  }, [refreshUnread]);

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
    refreshUnread();
    return body.data.user;
  }, [refreshUnread]);

  const register = useCallback(async (payload) => {
    const body = await authApi.register(payload);
    tokenStore.set(body.data.token);
    setUser(body.data.user);
    refreshUnread();
    return body.data.user;
  }, [refreshUnread]);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* token tetap dibuang */ }
    tokenStore.clear();
    setUser(null);
    setUnread(0);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const body = await authApi.updateMe(payload);
    setUser(body.data.user);
    return body.data.user;
  }, []);

  const changePassword = useCallback(async (payload) => {
    await authApi.changePassword(payload);
  }, []);

  return (
    <AuthContext.Provider value={{
      user, unread, setUnread, ready, login, register, logout, updateProfile, changePassword, refreshUnread,
    }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}