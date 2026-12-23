import { Bell, BellOff, Check, Lock } from 'lucide-react';
import { formatTime } from '../lib/format';

export default function NotificationsTab({ user, notifications, onMarkRead }) {
  return (
    <section className="card glass">
      <h2>Notifikasi cuaca</h2>
      {!user && (
        <p className="empty">
          <Lock size={18} strokeWidth={2} aria-hidden="true" />
          Login untuk melihat notifikasi lokasi yang kamu langganan.
        </p>
      )}
      {user && notifications.length === 0 && (
        <p className="empty">
          <BellOff size={18} strokeWidth={2} aria-hidden="true" />
          Belum ada notifikasi. Nyalakan notifikasi pada lokasi favorit, lalu perbarui cuacanya.
        </p>
      )}
      <ul className="list">
        {notifications.map((item) => (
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
              <button
                type="button"
                className="icon-button"
                onClick={() => onMarkRead(item.id)}
                aria-label="Tandai sudah dibaca"
              >
                <Check size={17} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}