import { request } from './http';

export const favoritesApi = {
  list: () => request('/favorites'),
  weather: () => request('/favorites/weather'),
  add: (location) => request('/favorites', {
    method: 'POST',
    body: JSON.stringify({
      location_id: location.id || null,
      name: location.name,
      admin1: location.admin1 || null,
      admin2: location.admin2 || null,
      country: location.country || null,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone || null,
    }),
  }),
  remove: (id) => request(`/favorites/${id}`, { method: 'DELETE' }),
  setSubscription: (favoriteId, active) => request(`/favorites/${favoriteId}/subscription`, {
    method: 'PUT',
    body: JSON.stringify({ active }),
  }),
};