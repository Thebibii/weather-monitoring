import { UserRound, LogOut, LogIn, UserPlus } from 'lucide-react';

export default function ProfileTab({ user, onAuth, onLogout }) {
  return (
    <section className="card glass">
      <h2>Profil</h2>
      {user ? (
        <div className="profile">
          <span className="avatar" aria-hidden="true">
            <UserRound size={26} strokeWidth={1.9} />
          </span>
          <div>
            <p className="profile-name">{user.name}</p>
            <p className="profile-email">{user.email}</p>
          </div>
          <button type="button" className="glass-button danger" onClick={onLogout}>
            <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
            Keluar
          </button>
        </div>
      ) : (
        <>
          <form className="auth" onSubmit={(e) => onAuth(e, 'login')}>
            <h3>Masuk</h3>
            <input name="email" type="email" placeholder="Email" required autoComplete="email" />
            <input name="password" type="password" placeholder="Password" required autoComplete="current-password" />
            <button type="submit" className="primary">
              <LogIn size={16} strokeWidth={2.2} aria-hidden="true" />
              Masuk
            </button>
          </form>
          <form className="auth" onSubmit={(e) => onAuth(e, 'register')}>
            <h3>Daftar</h3>
            <input name="name" placeholder="Nama" required autoComplete="name" />
            <input name="email" type="email" placeholder="Email" required autoComplete="email" />
            <input name="password" type="password" placeholder="Password minimal 8 karakter" minLength={8} required autoComplete="new-password" />
            <button type="submit" className="primary">
              <UserPlus size={16} strokeWidth={2.2} aria-hidden="true" />
              Daftar
            </button>
          </form>
        </>
      )}
    </section>
  );
}