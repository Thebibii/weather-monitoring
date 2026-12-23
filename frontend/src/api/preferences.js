import { request } from './http';

export const preferencesApi = {
  getLocation: () => request('/preferences/location'),
  saveLocation: (location) => request('/preferences/location', {
    method: 'PUT',
    body: JSON.stringify({
      location_id: location.id || location.location_id || null,
      name: location.name,
      admin1: location.admin1 || null,
      admin2: location.admin2 || null,
      country: location.country || null,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone || null,
    }),
  }),
};