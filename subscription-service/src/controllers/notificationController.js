const notificationService = require('../services/notificationService');
const { asyncHandler } = require('../middleware/error');

const index = asyncHandler(async (req, res) => {
  const { data, meta } = await notificationService.list(req.user.id, req.query);
  res.json({ message: 'Daftar notifikasi.', data, meta });
});

const markRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markRead(req.user.id, req.params.id);
  res.json({ message: 'Notifikasi ditandai sudah dibaca.', data });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead(req.user.id);
  res.json({ message: 'Semua notifikasi ditandai sudah dibaca.', data });
});

module.exports = { index, markRead, markAllRead };