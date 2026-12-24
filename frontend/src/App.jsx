import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import WeatherPage from './pages/WeatherPage';
import FavoritesPage from './pages/FavoritesPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import AuthPage from './pages/AuthPage';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import './App.css';

// Route privat: belum login diarahkan ke halaman masuk, lalu kembali
// ke tujuan semula setelah berhasil.
function ProtectedRoute({ children }) {
  const { user, ready, authError, retrySession } = useAuth();
  const location = useLocation();
  if (!ready) return <p className="notice glass">Memeriksa sesi...</p>;
  if (!user && authError) {
    return (
      <Card className="glass-card glass">
        <h2>Layanan akun sedang tidak tersedia</h2>
        <p className="empty">
          Sesi Anda tidak dihapus. Cuaca publik tetap dapat dibuka, dan
          halaman akun dapat dicoba lagi setelah layanan pulih.
        </p>
        <Button className="primary page-cta" onClick={retrySession}>
          Coba lagi
        </Button>
      </Card>
    );
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children;
}

function NotFoundPage() {
  return (
    <Card className="glass-card glass">
      <h2>Halaman tidak ditemukan</h2>
      <p className="empty">Alamat yang Anda buka tidak ada di aplikasi ini.</p>
      <Button asChild className="primary page-cta">
        <Link to="/">Kembali ke Cuaca</Link>
      </Button>
    </Card>
  );
}

// Router: cuaca publik, masuk/register terpisah, sisanya privat.
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<WeatherPage />} />
            <Route path="login" element={<AuthPage mode="login" />} />
            <Route path="register" element={<AuthPage mode="register" />} />
            <Route path="favorit" element={<ProtectedRoute><FavoritesPage /></ProtectedRoute>} />
            <Route path="notifikasi" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="profil" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}