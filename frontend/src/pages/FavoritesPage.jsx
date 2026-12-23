import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Star, Bell, BellOff, Lock, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { favoritesApi } from '../api/favorites';
import { useAuth } from '../context/AuthContext';
import { ConditionIcon } from '../components/icons';
import { DEGREE } from '../lib/format';
import { locationSearch } from './WeatherPage';

// Halaman favorit: kartu kota beserta cuaca dari endpoint agregasi.
export default function FavoritesPage() {
  const { user, ready, savePreferredLocation } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastRemoved, setLastRemoved] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const body = await favoritesApi.weather();
      setItems(body.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  // Aksi kartu bersifat optimistis: tampilan berubah seketika tanpa
  // memuat ulang seluruh daftar, dan dibatalkan bila server menolak.
  async function toggleSubscription(item) {
    if (busyId) return;
    setBusyId(item.id);
    setError('');
    setItems((current) => current.map(
      (entry) => (entry.id === item.id
        ? { ...entry, subscribed: !entry.subscribed }
        : entry)
    ));
    try {
      await favoritesApi.setSubscription(item.id, !item.subscribed);
    } catch (err) {
      setItems((current) => current.map(
        (entry) => (entry.id === item.id
          ? { ...entry, subscribed: item.subscribed }
          : entry)
      ));
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item) {
    if (busyId) return;
    setBusyId(item.id);
    setError('');
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    try {
      await favoritesApi.remove(item.id);
      setLastRemoved(item);
    } catch (err) {
      setItems((current) => [...current, item]);
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function undoRemove() {
    if (!lastRemoved || busyId) return;
    setBusyId(lastRemoved.id);
    setError('');
    try {
      const body = await favoritesApi.add(lastRemoved);
      if (lastRemoved.subscribed) {
        await favoritesApi.setSubscription(body.data.id, true);
      }
      setItems((current) => [
        ...current,
        { ...lastRemoved, id: body.data.id },
      ]);
      setLastRemoved(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (ready && !user) {
    return (
      <Card className="glass-card glass">
        <h2>Lokasi favorit</h2>
        <p className="empty">
          <Lock size={18} strokeWidth={2} aria-hidden="true" />
          Login untuk melihat dan mengelola lokasi favorit.
        </p>
        <Button asChild className="primary page-cta">
          <Link to="/login?next=%2Ffavorit">Masuk</Link>
        </Button>
      </Card>
    );
  }

  return (
    <section>
      <header className="page-head">
        <h1>Lokasi favorit</h1>
        <p>Kota yang Anda simpan beserta cuaca terkininya.</p>
      </header>
      {error && <p className="error glass">{error}</p>}
      {lastRemoved && (
        <p className="notice glass undo-bar">
          {lastRemoved.name} dihapus dari favorit.
          <Button type="button" variant="ghost" className="glass-button small" onClick={undoRemove} disabled={busyId !== null}>
            Urungkan
          </Button>
        </p>
      )}
      {loading && items.length === 0 && (
        <div className="favorites-grid" aria-hidden="true">
          <Skeleton className="favorite-skeleton" />
          <Skeleton className="favorite-skeleton" />
          <Skeleton className="favorite-skeleton" />
        </div>
      )}
      {!loading && items.length === 0 && (
        <Card className="glass-card glass">
          <p className="empty">
            <Star size={18} strokeWidth={2} aria-hidden="true" />
            Belum ada favorit. Simpan lokasi dari halaman Cuaca.
          </p>
          <Button asChild className="primary page-cta">
            <Link to="/">Cari kota</Link>
          </Button>
        </Card>
      )}
      <div className="favorites-grid">
        {items.map((item) => (
          <Card key={item.id} className="favorite-card glass">
            <button
              type="button"
              className="favorite-open"
              onClick={() => { savePreferredLocation(item); navigate(locationSearch(item)); }}
            >
              <span className="favorite-name">{item.name}</span>
              <span className="favorite-region">
                {[item.admin2, item.admin1, item.country].filter(Boolean).join(', ')}
              </span>
              {item.weather ? (
                <>
                  <span className="favorite-temp">
                    {Math.round(item.weather.current.temperature)}{DEGREE}
                  </span>
                  <span className="favorite-condition">
                    <ConditionIcon condition={item.weather.current.condition} size={18} />
                    {item.weather.current.condition}
                  </span>
                </>
              ) : (
                <span className="favorite-condition">{item.weather_error}</span>
              )}
            </button>
            <div className="favorite-actions">
              <Badge
                variant={item.subscribed ? 'default' : 'secondary'}
                className={`status-pill ${item.subscribed ? 'on' : ''}`}
              >
                {item.subscribed
                  ? <Bell size={13} strokeWidth={2.2} aria-hidden="true" />
                  : <BellOff size={13} strokeWidth={2.2} aria-hidden="true" />}
                {item.subscribed ? 'Notifikasi aktif' : 'Notifikasi mati'}
              </Badge>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="glass-button small"
                onClick={() => toggleSubscription(item)}
                disabled={busyId === item.id}
              >
                {item.subscribed ? 'Matikan' : 'Nyalakan'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="icon-button"
                onClick={() => setPendingDelete(item)}
                disabled={busyId === item.id}
                aria-label={`Hapus ${item.name} dari favorit`}
              >
                <Trash2 size={16} strokeWidth={2.1} aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
      >
        <AlertDialogContent className="alert-dialog-glass">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Hapus {pendingDelete?.name} dari favorit?
            </AlertDialogTitle>
            <AlertDialogDescription className="alert-dialog-description">
              Lokasi ini akan dihapus dari daftar favorit
              {pendingDelete?.subscribed
                ? ' dan notifikasi cuacanya berhenti'
                : ''}
              . Anda masih bisa mengurungkannya setelah dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="glass-button">Batal</AlertDialogCancel>
            <AlertDialogAction
              className="alert-dialog-danger"
              onClick={() => {
                const item = pendingDelete;
                setPendingDelete(null);
                if (item) remove(item);
              }}
            >
              Hapus favorit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}