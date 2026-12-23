export default function TabBar({ tab, unread, onChange }) {
  return (
    <nav className="tabbar" aria-label="Navigasi utama">
      <button type="button" className={tab === 'cuaca' ? 'active' : ''} onClick={() => onChange('cuaca')}>
        {'\uD83C\uDF24\uFE0F'}<span>Cuaca</span>
      </button>
      <button type="button" className={tab === 'favorit' ? 'active' : ''} onClick={() => onChange('favorit')}>
        {'\u2605'}<span>Favorit</span>
      </button>
      <button type="button" className={tab === 'notifikasi' ? 'active' : ''} onClick={() => onChange('notifikasi')}>
        {'\uD83D\uDD14'}<span>Notifikasi{unread > 0 ? ` (${unread})` : ''}</span>
      </button>
      <button type="button" className={tab === 'profil' ? 'active' : ''} onClick={() => onChange('profil')}>
        {'\uD83D\uDC64'}<span>Profil</span>
      </button>
    </nav>
  );
}