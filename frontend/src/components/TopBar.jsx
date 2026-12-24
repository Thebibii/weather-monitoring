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

// Top bar glass: menu aplikasi hanya muncul setelah login. Tamu hanya
// melihat brand serta tombol Masuk dan Daftar.
export default function TopBar() {
  const { user, unread, ready, authError } = useAuth();
  const hasSession = Boolean(user || authError);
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

      {ready && hasSession && (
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
      )}

      {ready && (hasSession ? (
        <Link to="/profil" className="top-profile" aria-label="Profil">
          <span className="top-user-name">{user?.name || 'Akun'}</span>
          <Avatar className="top-avatar">
            <AvatarFallback className="avatar-fallback">{initials || '?'}</AvatarFallback>
          </Avatar>
        </Link>
      ) : (
        <div className="top-auth-actions">
          <Link to="/login" className="top-login-ghost">Masuk</Link>
          <Link to="/register" className="top-login">Daftar</Link>
        </div>
      ))}
    </header>
  );
}