import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { useAuth } from '../context/AuthContext';
import TabBar from '../components/TabBar';

// Layout shell: top bar glass di semua ukuran, tab bar bawah khusus
// mobile, tema langit diteruskan dari halaman cuaca.
export default function AppLayout() {
  const [theme, setTheme] = useState('theme-cloudy');
  const { pathname } = useLocation();
  const { refreshUnread } = useAuth();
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
  return (
    <div className={`app ${theme}`}>
      <TopBar />
      <main className="content">
        <Outlet context={{ setTheme }} />
      </main>
      <TabBar />
    </div>
  );
}