const authService = require('../services/authService');
const { asyncHandler } = require('../middleware/error');

// Controller tipis: membaca request, memanggil service, membentuk envelope.
const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body || {});
  res.status(201).json({ message: 'Registrasi berhasil.', data });
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body || {});
  res.json({ message: 'Login berhasil.', data });
});

function me(req, res) {
  res.json({ message: 'Profil pengguna.', data: { user: req.user } });
}

module.exports = { register, login, me };