import { LogOut, LogIn, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';

export default function ProfileTab({ user, onAuth, onLogout }) {
  const initials = user?.name
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <Card className="glass-card glass">
      <h2>Profil</h2>
      {user ? (
        <div className="profile">
          <Avatar className="avatar">
            <AvatarFallback className="avatar-fallback">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="profile-name">{user.name}</p>
            <p className="profile-email">{user.email}</p>
          </div>
          <Button type="button" variant="ghost" className="glass-button danger" onClick={onLogout}>
            <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
            Keluar
          </Button>
        </div>
      ) : (
        <>
          <form className="auth" onSubmit={(e) => onAuth(e, 'login')}>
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
          <form className="auth" onSubmit={(e) => onAuth(e, 'register')}>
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
  );
}