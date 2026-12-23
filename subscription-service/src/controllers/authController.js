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

const updateMe = asyncHandler(async (req, res) => {
  const data = await authService.updateProfile(req.user.id, req.body || {});
  res.json({ message: 'Profil diperbarui.', data });
});

function logout(req, res) {
  // JWT bersifat stateless; klien membuang tokennya. Endpoint ini
  // memberi titik akhir yang jelas untuk alur keluar.
  res.json({ message: 'Sampai jumpa.' });
}

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body || {});
  res.json({ message: 'Password berhasil diubah.' });
});

module.exports = { register, login, me, updateMe, logout, changePassword };