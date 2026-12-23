import { formatTime } from '../lib/format';

export default function NotificationsTab({ user, notifications, onMarkRead }) {
  return (
    <section className="card">
      <h2>Notifikasi cuaca</h2>
      {!user && <p>Login untuk melihat notifikasi lokasi yang kamu langganan.</p>}
      {user && notifications.length === 0 && (
        <p>Belum ada notifikasi. Nyalakan notifikasi pada lokasi favorit, lalu perbarui cuacanya.</p>
      )}
      <ul className="list">
        {notifications.map((item) => (
          <li key={item.id} className={item.is_read ? 'read' : 'unread'}>
            <strong>{item.title}</strong>
            <span>{item.message}</span>
            <small>{formatTime(item.created_at)}</small>
            {!item.is_read && (
              <button type="button" onClick={() => onMarkRead(item.id)}>
                Tandai sudah dibaca
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}