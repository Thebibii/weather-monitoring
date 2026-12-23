import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from '../components/TopBar';
import TabBar from '../components/TabBar';

// Layout shell: top bar glass di semua ukuran, tab bar bawah khusus
// mobile, tema langit diteruskan dari halaman cuaca.
export default function AppLayout() {
  const [theme, setTheme] = useState('theme-cloudy');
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