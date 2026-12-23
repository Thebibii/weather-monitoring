const crypto = require('crypto');
const { AsyncLocalStorage } = require('async_hooks');

// Konteks request: satu X-Request-Id untuk menelusuri request yang sama
// di log gateway dan service di belakangnya.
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

function requestIdHeader() {
  const id = requestId();
  return id ? { 'X-Request-Id': id } : {};
}

module.exports = { contextMiddleware, requestId, requestIdHeader };