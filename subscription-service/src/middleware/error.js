const { ApiError } = require('../exceptions');
const { log } = require('../logger');

function notFound(req, res) {
  res.status(404).json({ message: 'Route tidak ditemukan.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ message: err.message });
  }
  log('error', 'http.unhandled', { path: req.path, error: err.message });
  return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
}

// Bungkus handler async agar exception diteruskan ke error handler.
function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = { notFound, errorHandler, asyncHandler };