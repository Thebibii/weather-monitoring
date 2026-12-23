import { NavLink } from 'react-router-dom';
import { CloudSun, Star, Bell, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/', label: 'Cuaca', icon: CloudSun, end: true },
  { to: '/favorit', label: 'Favorit', icon: Star },
  { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
  { to: '/profil', label: 'Profil', icon: UserRound },
];

// Sidebar desktop; di mobile digantikan tab bar bawah.
export default function Sidebar() {
  const { user, unread } = useAuth();
  return (
    <aside className="sidebar glass">
      <div className="brand">
        <span className="brand-icon">
          <CloudSun size={24} strokeWidth={2} aria-hidden="true" />
        </span>
        <span>
          <strong>Weather</strong>
          <small>Monitoring &amp; Subscription</small>
        </span>
      </div>
      <nav className="side-nav" aria-label="Navigasi utama">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
            {label === 'Notifikasi' && unread > 0 && (
              <Badge variant="destructive" className="side-badge">{unread}</Badge>
            )}
          </NavLink>
        ))}
      </nav>
      <p className="side-user">
        {user ? `Halo, ${user.name}` : 'Tamu \u00B7 cuaca publik tanpa login'}
      </p>
    </aside>
  );
}