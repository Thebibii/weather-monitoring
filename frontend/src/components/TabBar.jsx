import { NavLink } from 'react-router-dom';
import { CloudSun, Star, Bell, UserRound, LogIn } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '../context/AuthContext';

const USER_TABS = [
  { to: '/', label: 'Cuaca', icon: CloudSun, end: true },
  { to: '/favorit', label: 'Favorit', icon: Star },
  { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
  { to: '/profil', label: 'Profil', icon: UserRound },
];
const GUEST_TABS = [
  { to: '/', label: 'Cuaca', icon: CloudSun, end: true },
  { to: '/login', label: 'Masuk', icon: LogIn },
];

// Tab bar mobile mengikuti status login, sama seperti top bar.
export default function TabBar() {
  const { user, unread, ready, authError } = useAuth();
  const tabs = ready && (user || authError) ? USER_TABS : GUEST_TABS;
  return (
    <nav className="tabbar glass" aria-label="Navigasi utama">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}
        >
          <span className="tab-icon">
            <Icon size={21} strokeWidth={2} aria-hidden="true" />
            {label === 'Notifikasi' && unread > 0 && (
              <Badge variant="destructive" className="badge">{unread}</Badge>
            )}
          </span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}