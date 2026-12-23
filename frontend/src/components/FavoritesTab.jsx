import { Star, Bell, BellOff, ChevronRight, Lock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function FavoritesTab({ user, favorites, onChoose }) {
  return (
    <Card className="glass-card glass">
      <h2>Lokasi favorit</h2>
      {!user && (
        <p className="empty">
          <Lock size={18} strokeWidth={2} aria-hidden="true" />
          Login untuk melihat dan mengelola lokasi favorit.
        </p>
      )}
      {user && favorites.length === 0 && (
        <p className="empty">
          <Star size={18} strokeWidth={2} aria-hidden="true" />
          Belum ada favorit. Simpan lokasi dari tab Cuaca.
        </p>
      )}
      <ul className="list">
        {favorites.map((fav) => (
          <li key={fav.id}>
            <Button
              type="button"
              variant="ghost"
              className="list-row"
              onClick={() => onChoose({ ...fav, id: fav.location_id })}
            >
              <span className="list-icon">
                <Star size={17} strokeWidth={2} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="result-text">
                <strong>{fav.name}</strong>
                <small>{[fav.admin1, fav.country].filter(Boolean).join(', ')}</small>
              </span>
              <Badge variant={fav.subscribed ? 'default' : 'secondary'} className={`status-pill ${fav.subscribed ? 'on' : ''}`}>
                {fav.subscribed
                  ? <Bell size={13} strokeWidth={2.2} aria-hidden="true" />
                  : <BellOff size={13} strokeWidth={2.2} aria-hidden="true" />}
                {fav.subscribed ? 'Aktif' : 'Mati'}
              </Badge>
              <ChevronRight size={17} strokeWidth={2} aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}