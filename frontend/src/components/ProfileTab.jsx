export default function ProfileTab({ user, onAuth, onLogout }) {
  return (
    <section className="card">
      <h2>Profil</h2>
      {user ? (
        <>
          <p><strong>{user.name}</strong></p>
          <p>{user.email}</p>
          <button type="button" className="primary" onClick={onLogout}>Keluar</button>
        </>
      ) : (
        <>
          <form className="auth" onSubmit={(e) => onAuth(e, 'login')}>
            <h3>Masuk</h3>
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password" required />
            <button type="submit" className="primary">Masuk</button>
          </form>
          <form className="auth" onSubmit={(e) => onAuth(e, 'register')}>
            <h3>Daftar</h3>
            <input name="name" placeholder="Nama" required />
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password minimal 8 karakter" minLength={8} required />
            <button type="submit" className="primary">Daftar</button>
          </form>
        </>
      )}
    </section>
  );
}