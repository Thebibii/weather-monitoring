import { useState } from 'react';
import { LogOut, LogIn, UserPlus, Save } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, login, register, logout, updateProfile } = useAuth();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const initials = user?.name
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  async function handleAuth(event, mode) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      if (mode === 'register') {
        await register({
          name: form.get('name'),
          email: form.get('email'),
          password: form.get('password'),
        });
      } else {
        await login({ email: form.get('email'), password: form.get('password') });
      }
      setNotice('Berhasil masuk.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdate(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await updateProfile({ name: form.get('name') });
      setNotice('Profil diperbarui.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="profile-layout">
      <header className="page-head">
        <h1>Profil</h1>
        <p>Akun untuk favorit dan langganan notifikasi.</p>
      </header>
      {notice && <p className="notice glass">{notice}</p>}
      {error && <p className="error glass">{error}</p>}
      <Card className="glass-card glass">
        {user ? (
          <>
            <div className="profile">
              <Avatar className="avatar">
                <AvatarFallback className="avatar-fallback">{initials}</AvatarFallback>
              </Avatar>
              <div>
                <p className="profile-name">{user.name}</p>
                <p className="profile-email">{user.email}</p>
              </div>
              <Button type="button" variant="ghost" className="glass-button danger" onClick={logout}>
                <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
                Keluar
              </Button>
            </div>
            <Separator className="auth-separator" />
            <form className="auth" onSubmit={handleUpdate}>
              <h3>Ubah nama</h3>
              <div className="field">
                <Label htmlFor="profile-name">Nama</Label>
                <Input
                  id="profile-name"
                  name="name"
                  defaultValue={user.name}
                  required
                  className="glass-input"
                />
              </div>
              <Button type="submit" className="primary">
                <Save size={16} strokeWidth={2.2} aria-hidden="true" />
                Simpan
              </Button>
            </form>
          </>
        ) : (
          <>
            <form className="auth" onSubmit={(e) => handleAuth(e, 'login')}>
              <h3>Masuk</h3>
              <div className="field">
                <Label htmlFor="login-email">Email</Label>
                <Input id="login-email" name="email" type="email" placeholder="nama@email.com" required autoComplete="email" className="glass-input" />
              </div>
              <div className="field">
                <Label htmlFor="login-password">Password</Label>
                <Input id="login-password" name="password" type="password" placeholder="Password" required autoComplete="current-password" className="glass-input" />
              </div>
              <Button type="submit" className="primary">
                <LogIn size={16} strokeWidth={2.2} aria-hidden="true" />
                Masuk
              </Button>
            </form>
            <Separator className="auth-separator" />
            <form className="auth" onSubmit={(e) => handleAuth(e, 'register')}>
              <h3>Daftar</h3>
              <div className="field">
                <Label htmlFor="register-name">Nama</Label>
                <Input id="register-name" name="name" placeholder="Nama lengkap" required autoComplete="name" className="glass-input" />
              </div>
              <div className="field">
                <Label htmlFor="register-email">Email</Label>
                <Input id="register-email" name="email" type="email" placeholder="nama@email.com" required autoComplete="email" className="glass-input" />
              </div>
              <div className="field">
                <Label htmlFor="register-password">Password</Label>
                <Input id="register-password" name="password" type="password" placeholder="Minimal 8 karakter" minLength={8} required autoComplete="new-password" className="glass-input" />
              </div>
              <Button type="submit" className="primary">
                <UserPlus size={16} strokeWidth={2.2} aria-hidden="true" />
                Daftar
              </Button>
            </form>
          </>
        )}
      </Card>
    </section>
  );
}