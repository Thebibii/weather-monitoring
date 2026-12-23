import { CloudSun, Star, Bell, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const TABS = [
  { id: 'cuaca', label: 'Cuaca', icon: CloudSun },
  { id: 'favorit', label: 'Favorit', icon: Star },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'profil', label: 'Profil', icon: UserRound },
];

export default function TabBar({ tab, unread, onChange }) {
  return (
    <nav className="tabbar glass" aria-label="Navigasi utama">
      {TABS.map(({ id, label, icon: Icon }) => (
        <Button
          key={id}
          type="button"
          variant="ghost"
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
              <Badge variant="destructive" className="badge" aria-label={`${unread} belum dibaca`}>
                {unread}
              </Badge>
            )}
          </span>
          <span>{label}</span>
        </Button>
      ))}
    </nav>
  );
}