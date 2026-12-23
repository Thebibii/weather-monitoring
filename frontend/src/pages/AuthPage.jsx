import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CloudSun, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '../context/AuthContext';

// Tujuan setelah masuk hanya boleh path internal aplikasi ini.
function safeNext(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  if (value.startsWith('/login') || value.startsWith('/register')) return '/';
  return value;
}

// Halaman masuk dan daftar terpisah dari profil. Profil khusus akun
// yang sudah login.
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, ready, login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setError('');
    setShowPassword(false);
  }, [mode]);

  if (ready && user) return <Navigate to={next} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    if (isRegister && form.get('password') !== form.get('confirm_password')) {
      setError('Konfirmasi password tidak sama.');
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await register({
          name: form.get('name'),
          email: form.get('email'),
          password: form.get('password'),
        });
      } else {
        await login({ email: form.get('email'), password: form.get('password') });
      }
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const switchTo = isRegister ? '/login' : '/register';
  const switchHref = next === '/' ? switchTo : `${switchTo}?next=${encodeURIComponent(next)}`;

  return (
    <section className="auth-layout">
      <Card className="glass-card glass auth-card">
        <span className="auth-icon">
          <CloudSun size={30} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <h1>{isRegister ? 'Buat akun' : 'Selamat datang kembali'}</h1>
        <p className="auth-subtitle">
          {isRegister
            ? 'Daftar untuk menyimpan lokasi favorit dan menerima notifikasi cuaca.'
            : 'Masuk untuk membuka favorit, langganan, dan notifikasi Anda.'}
        </p>
        {error && <p className="error glass">{error}</p>}
        <form key={mode} className="auth" onSubmit={handleSubmit}>
          {isRegister && (
            <div className="field">
              <Label htmlFor="auth-name">Nama</Label>
              <Input id="auth-name" name="name" placeholder="Nama lengkap" required autoComplete="name" className="glass-input" />
            </div>
          )}
          <div className="field">
            <Label htmlFor="auth-email">Email</Label>
            <Input id="auth-email" name="email" type="email" placeholder="nama@email.com" required autoComplete="email" className="glass-input" />
          </div>
          <div className="field">
            <Label htmlFor="auth-password">Password</Label>
            <span className="password-field">
            <Input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder={isRegister ? 'Minimal 8 karakter' : 'Password'}
              minLength={isRegister ? 8 : undefined}
              required
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              className="glass-input"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="icon-button password-eye"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            >
              {showPassword
                ? <EyeOff size={17} strokeWidth={2.1} aria-hidden="true" />
                : <Eye size={17} strokeWidth={2.1} aria-hidden="true" />}
            </Button>
            </span>
          </div>
          {isRegister && (
            <div className="field">
              <Label htmlFor="auth-confirm">Ulangi password</Label>
              <Input id="auth-confirm" name="confirm_password" type={showPassword ? 'text' : 'password'} placeholder="Ulangi password" minLength={8} required autoComplete="new-password" className="glass-input" />
            </div>
          )}
          <Button type="submit" className="primary" disabled={submitting}>
            {isRegister
              ? <UserPlus size={17} strokeWidth={2.2} aria-hidden="true" />
              : <LogIn size={17} strokeWidth={2.2} aria-hidden="true" />}
            {submitting ? 'Memproses...' : isRegister ? 'Daftar' : 'Masuk'}
          </Button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
          <Link to={switchHref}>{isRegister ? 'Masuk' : 'Daftar'}</Link>
        </p>
      </Card>
    </section>
  );
}