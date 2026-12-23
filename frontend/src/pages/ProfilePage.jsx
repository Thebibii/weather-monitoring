import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, KeyRound, Star, Bell, Mail, Eye, EyeOff } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { favoritesApi } from '../api/favorites';
import { useAuth } from '../context/AuthContext';

// Profil hanya untuk akun yang sudah login: identitas, ringkasan,
// ubah nama, ganti password, keluar. Masuk/register halaman sendiri.
export default function ProfilePage() {
  const { user, unread, logout, updateProfile, changePassword } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [stats, setStats] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const initials = user?.name
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  useEffect(() => {
    favoritesApi.list()
      .then((body) => setStats({
        favorites: body.data.length,
        subscriptions: body.data.filter((item) => item.subscribed).length,
      }))
      .catch(() => {});
  }, []);

  async function handleUpdate(event) {
    event.preventDefault();
    setError(''); setNotice('');
    const form = new FormData(event.currentTarget);
    try {
      await updateProfile({ name: form.get('name') });
      setNotice('Nama profil diperbarui.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePassword(event) {
    event.preventDefault();
    setError(''); setNotice('');
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get('new_password') !== data.get('confirm_password')) {
      setError('Konfirmasi password baru tidak sama.');
      return;
    }
    try {
      await changePassword({
        current_password: data.get('current_password'),
        new_password: data.get('new_password'),
      });
      form.reset();
      setNotice('Password berhasil diubah.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  if (!user) return null;

  return (
    <section className="profile-layout">
      <header className="page-head">
        <h1>Profil</h1>
        <p>Akun, favorit, dan langganan notifikasi Anda.</p>
      </header>
      {notice && <p className="notice glass">{notice}</p>}
      {error && <p className="error glass">{error}</p>}
      <div className="profile-grid">
      <Card className="glass-card glass profile-card">
        <div className="profile">
          <Avatar className="avatar">
            <AvatarFallback className="avatar-fallback">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="profile-name">{user.name}</p>
            <p className="profile-email">
              <Mail size={14} strokeWidth={2.1} aria-hidden="true" /> {user.email}
            </p>
          </div>
          <Button type="button" variant="ghost" className="glass-button danger" onClick={handleLogout}>
            <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
            Keluar
          </Button>
        </div>

        <div className="profile-stats">
          <div className="profile-stat">
            <Star size={18} strokeWidth={2.1} aria-hidden="true" />
            <strong>{stats ? stats.favorites : '\u2014'}</strong>
            <span>Lokasi favorit</span>
          </div>
          <div className="profile-stat">
            <Bell size={18} strokeWidth={2.1} aria-hidden="true" />
            <strong>{stats ? stats.subscriptions : '\u2014'}</strong>
            <span>Langganan aktif</span>
          </div>
          <div className="profile-stat">
            <Bell size={18} strokeWidth={2.1} aria-hidden="true" />
            <strong>{unread}</strong>
            <span>Belum dibaca</span>
          </div>
        </div>

        <Separator className="auth-separator" />
        <form className="auth" onSubmit={handleUpdate}>
          <h3>Ubah nama</h3>
          <div className="field">
            <Label htmlFor="profile-name">Nama</Label>
            <Input id="profile-name" name="name" defaultValue={user.name} required className="glass-input" />
          </div>
          <Button type="submit" className="primary">
            <Save size={16} strokeWidth={2.2} aria-hidden="true" />
            Simpan nama
          </Button>
        </form>
      </Card>

      <Card className="glass-card glass profile-card">
        <form className="auth" onSubmit={handlePassword}>
          <div className="card-head">
            <h3>Ganti password</h3>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="icon-button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            >
              {showPassword
                ? <EyeOff size={17} strokeWidth={2.1} aria-hidden="true" />
                : <Eye size={17} strokeWidth={2.1} aria-hidden="true" />}
            </Button>
          </div>
          <div className="field">
            <Label htmlFor="current-password">Password saat ini</Label>
            <Input id="current-password" name="current_password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" className="glass-input" />
          </div>
          <div className="field">
            <Label htmlFor="new-password">Password baru</Label>
            <Input id="new-password" name="new_password" type={showPassword ? 'text' : 'password'} placeholder="Minimal 8 karakter" minLength={8} required autoComplete="new-password" className="glass-input" />
          </div>
          <div className="field">
            <Label htmlFor="confirm-password">Ulangi password baru</Label>
            <Input id="confirm-password" name="confirm_password" type={showPassword ? 'text' : 'password'} minLength={8} required autoComplete="new-password" className="glass-input" />
          </div>
          <Button type="submit" className="primary">
            <KeyRound size={16} strokeWidth={2.2} aria-hidden="true" />
            Ganti password
          </Button>
        </form>
      </Card>
      </div>
    </section>
  );
}