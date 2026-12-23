// Semua akses frontend ke backend lewat API Gateway saja.
// Frontend tidak pernah memanggil Weather/Subscription Service langsung.
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8080/api';

export function getToken() {
  return localStorage.getItem('token');
}

export function setToken(token) {
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
}

async function request(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || `Permintaan gagal (${response.status})`);
  }
  return body;
}

export const api = {
  searchLocations: (q) => request(`/locations/search?q=${encodeURIComponent(q)}`),
  currentWeather: (location, refresh = false) => {
    const params = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      name: location.name,
      ...(location.admin1 ? { admin1: location.admin1 } : {}),
      ...(location.country ? { country: location.country } : {}),
      ...(location.id ? { location_id: location.id } : {}),
      ...(location.timezone ? { timezone: location.timezone } : {}),
      ...(refresh ? { refresh: 1 } : {}),
    });
    return request(`/weather/current?${params}`);
  },
  register: (payload) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  login: (payload) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  me: () => request('/auth/me'),
  favorites: () => request('/favorites'),
  addFavorite: (location) => request('/favorites', {
    method: 'POST',
    body: JSON.stringify({
      location_id: location.id || null,
      name: location.name,
      admin1: location.admin1 || null,
      country: location.country || null,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone || null,
    }),
  }),
  deleteFavorite: (id) => request(`/favorites/${id}`, { method: 'DELETE' }),
  setSubscription: (favoriteId, active) => request(`/favorites/${favoriteId}/subscription`, {
    method: 'PUT',
    body: JSON.stringify({ active }),
  }),
  notifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
};