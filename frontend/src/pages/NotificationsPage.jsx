import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff, Check, CheckCheck, Lock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { notificationsApi } from '../api/notifications';
import { useAuth } from '../context/AuthContext';
import { formatTime } from '../lib/format';

export default function NotificationsPage() {
  const { user, ready, refreshUnread, setUnread } = useAuth();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ unread: 0, total: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const body = await notificationsApi.list();
      setItems(body.data);
      setMeta(body.meta);
      setUnread(body.meta.unread);
    } catch (err) {
      setError(err.message);
    }
  }, [user, setUnread]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  async function markRead(id) {
    setError('');
    try {
      await notificationsApi.markRead(id);
      await load();
      refreshUnread();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markAll() {
    setError('');
    setNotice('');
    try {
      await notificationsApi.markAllRead();
      await load();
      refreshUnread();
      setNotice('Semua notifikasi ditandai sudah dibaca.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (ready && !user) {
    return (
      <Card className="glass-card glass">
        <h2>Notifikasi cuaca</h2>
        <p className="empty">
          <Lock size={18} strokeWidth={2} aria-hidden="true" />
          Login untuk melihat notifikasi lokasi yang Anda langganan.
        </p>
        <Button asChild className="primary page-cta">
          <Link to="/login?next=%2Fnotifikasi">Masuk</Link>
        </Button>
      </Card>
    );
  }

  return (
    <section>
      <header className="page-head with-action">
        <div>
          <h1>Notifikasi</h1>
          <p>{meta.unread} belum dibaca dari {meta.total} notifikasi.</p>
        </div>
        {meta.unread > 0 && (
          <Button type="button" variant="ghost" className="glass-button" onClick={markAll}>
            <CheckCheck size={16} strokeWidth={2.1} aria-hidden="true" />
            Tandai semua
          </Button>
        )}
      </header>
      {notice && <p className="notice glass">{notice}</p>}
      {error && <p className="error glass">{error}</p>}
      <Card className="glass-card glass">
        {items.length === 0 && (
          <p className="empty">
            <BellOff size={18} strokeWidth={2} aria-hidden="true" />
            Belum ada notifikasi. Nyalakan notifikasi pada lokasi favorit, lalu perbarui cuacanya.
          </p>
        )}
        <ul className="list">
          {items.map((item) => (
            <li key={item.id} className={`notification ${item.is_read ? 'read' : 'unread'}`}>
              <span className="list-icon">
                <Bell size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="result-text">
                <strong>{item.title}</strong>
                <small>{item.message}</small>
                <small className="notification-time">{formatTime(item.created_at)}</small>
              </span>
              {!item.is_read && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="icon-button"
                  onClick={() => markRead(item.id)}
                  aria-label="Tandai sudah dibaca"
                >
                  <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}