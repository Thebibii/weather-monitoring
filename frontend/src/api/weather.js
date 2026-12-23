import { request } from './http';

// Client API per resource: komponen tidak tahu URL dan bentuk query.
export const weatherApi = {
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
};