const { log } = require('./logger');

// Penanganan error terpusat dengan envelope yang sama: { message }.
function notFound(req, res) {
  res.status(404).json({ message: 'Route tidak ditemukan.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  log('error', 'gateway.unhandled', { path: req.path, error: err.message });
  res.status(500).json({ message: 'Terjadi kesalahan pada gateway.' });
}

module.exports = { notFound, errorHandler };