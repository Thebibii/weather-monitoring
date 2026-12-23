const jwt = require('jsonwebtoken');
const config = require('../config');

// Verifikasi JWT untuk route privat. Nanti API Gateway juga memverifikasi
// token yang sama sebagai single entry point; service tetap memeriksa
// sendiri supaya tidak percaya buta pada pemanggil.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Token tidak ditemukan. Silakan login.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    return next();
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa.' });
  }
}

module.exports = { requireAuth };