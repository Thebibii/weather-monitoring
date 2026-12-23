// Pembungkus fetch yang dipakai semua client API: token login, timeout,
// parsing JSON, X-Request-Id, dan penyeragaman error menjadi ApiError.
// Semua panggilan hanya ke API Gateway.
import { tokenStore } from '../auth/tokenStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8080/api';
const TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(message, { status = 0, requestId = undefined } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.requestId = requestId;
  }
}

let unauthorizedHandler = null;
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function request(path, options = {}) {
  const token = tokenStore.get();
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    throw new ApiError(
      err.name === 'TimeoutError'
        ? 'Permintaan ke server terlalu lama. Coba lagi.'
        : 'Tidak bisa menghubungi server. Periksa koneksi dan pastikan gateway berjalan.',
      { status: 0 }
    );
  }

  const requestId = response.headers.get('x-request-id') || undefined;
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(body.message || `Permintaan gagal (${response.status})`, {
      status: response.status,
      requestId,
    });
  }
  return body;
}