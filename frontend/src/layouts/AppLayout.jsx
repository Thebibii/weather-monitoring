import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import TabBar from '../components/TabBar';

// Layout shell: sidebar di desktop, tab bar di mobile, tema langit
// diteruskan dari halaman cuaca lewat outlet context.
export default function AppLayout() {
  const [theme, setTheme] = useState('theme-cloudy');
  return (
    <div className={`app ${theme}`}>
      <Sidebar />
      <main className="content">
        <Outlet context={{ setTheme }} />
      </main>
      <TabBar />
    </div>
  );
}