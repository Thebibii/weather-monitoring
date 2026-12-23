export default function FavoritesTab({ user, favorites, onChoose }) {
  return (
    <section className="card">
      <h2>Lokasi favorit</h2>
      {!user && <p>Login untuk melihat dan mengelola lokasi favorit.</p>}
      {user && favorites.length === 0 && <p>Belum ada favorit. Simpan lokasi dari tab Cuaca.</p>}
      <ul className="list">
        {favorites.map((fav) => (
          <li key={fav.id}>
            <button
              type="button"
              onClick={() => onChoose({ ...fav, id: fav.location_id })}
            >
              <strong>{fav.name}</strong>
              <span>{[fav.admin1, fav.country].filter(Boolean).join(', ')}</span>
              <span>{fav.subscribed ? '\uD83D\uDD14 Notifikasi aktif' : '\uD83D\uDD15 Notifikasi mati'}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}