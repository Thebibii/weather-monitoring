// Penyimpanan token terpisah dari lapisan API, pola yang sama dengan
// ecommerce-ui di microservice lama.
const KEY = 'token';

export const tokenStore = {
  get: () => localStorage.getItem(KEY),
  set: (token) => {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  },
  clear: () => localStorage.removeItem(KEY),
};