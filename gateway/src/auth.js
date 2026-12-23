const jwt = require('jsonwebtoken');
const config = require('./config');

// Autentikasi gateway: membaca JWT, menyimpan hasil di req.user atau
// req.authError. Penolakan diputuskan policy, bukan di sini.
function authenticate(req, res, next) {
  req.user = null;
  req.authError = null;
  const [scheme, token] = String(req.get('authorization') || '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return next();
  try {
    req.user = jwt.verify(token, config.jwtSecret);
  } catch (error) {
    req.authError = error.name === 'TokenExpiredError' ? 'expired' : 'invalid';
  }
  return next();
}

function rejectUnauthenticated(req, res) {
  const messages = {
    expired: 'Sesi sudah berakhir, silakan login lagi.',
    invalid: 'Token tidak valid.',
  };
  return res
    .set('WWW-Authenticate', 'Bearer')
    .status(401)
    .json({ message: messages[req.authError] || 'Token tidak ditemukan. Silakan login.' });
}

function requireAuth(req, res, next) {
  if (!req.user) return rejectUnauthenticated(req, res);
  return next();
}

module.exports = { authenticate, rejectUnauthenticated, requireAuth };