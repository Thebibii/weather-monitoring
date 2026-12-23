import { Link, NavLink } from 'react-router-dom';
import { CloudSun, Star, Bell, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/', label: 'Cuaca', icon: CloudSun, end: true },
  { to: '/favorit', label: 'Favorit', icon: Star },
  { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
  { to: '/profil', label: 'Profil', icon: UserRound },
];

// Top bar glass melayang: brand kiri, navigasi segmented di tengah,
// avatar kanan. Di mobile navigasi pindah ke tab bar bawah.
export default function TopBar() {
  const { user, unread } = useAuth();
  const initials = user?.name
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="topbar glass">
      <Link to="/" className="brand" aria-label="Weather Monitoring and Subscription">
        <span className="brand-icon">
          <CloudSun size={23} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="brand-text">
          <strong>Weather</strong>
          <small>Monitoring &amp; Subscription</small>
        </span>
      </Link>

      <nav className="top-nav" aria-label="Navigasi utama">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `top-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} strokeWidth={2.1} aria-hidden="true" />
            <span>{label}</span>
            {label === 'Notifikasi' && unread > 0 && (
              <Badge variant="destructive" className="top-badge">{unread}</Badge>
            )}
          </NavLink>
        ))}
      </nav>

      <Link to="/profil" className="top-profile" aria-label="Profil">
        {user ? (
          <>
            <span className="top-user-name">{user.name}</span>
            <Avatar className="top-avatar">
              <AvatarFallback className="avatar-fallback">{initials}</AvatarFallback>
            </Avatar>
          </>
        ) : (
          <span className="top-login">Masuk</span>
        )}
      </Link>
    </header>
  );
}