import { CloudSun, Star, Bell, UserRound } from 'lucide-react';

const TABS = [
  { id: 'cuaca', label: 'Cuaca', icon: CloudSun },
  { id: 'favorit', label: 'Favorit', icon: Star },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'profil', label: 'Profil', icon: UserRound },
];

// Tab bar melayang ala iOS: kapsul glass dengan indikator aktif.
export default function TabBar({ tab, unread, onChange }) {
  return (
    <nav className="tabbar glass" aria-label="Navigasi utama">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? 'active' : ''}
          onClick={() => onChange(id)}
          aria-current={tab === id ? 'page' : undefined}
        >
          <span className="tab-icon">
            <Icon
              size={21}
              strokeWidth={tab === id ? 2.3 : 1.9}
              fill={id === 'favorit' && tab === id ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {id === 'notifikasi' && unread > 0 && (
              <span className="badge" aria-label={`${unread} belum dibaca`}>{unread}</span>
            )}
          </span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}