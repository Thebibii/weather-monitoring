const crypto = require('crypto');
const { AsyncLocalStorage } = require('async_hooks');

// Konteks request yang sama seperti gateway: X-Request-Id diteruskan
// dari gateway, atau dibuat baru bila service dipanggil langsung.
const storage = new AsyncLocalStorage();

function contextMiddleware(req, res, next) {
  const incoming = String(req.get('x-request-id') || '');
  req.id = /^[A-Za-z0-9._-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  res.set('X-Request-Id', req.id);
  storage.run({ requestId: req.id }, next);
}

function requestId() {
  return storage.getStore()?.requestId;
}

module.exports = { contextMiddleware, requestId };