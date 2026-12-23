const preferenceService = require('../services/preferenceService');
const { asyncHandler } = require('../middleware/error');

const getLocation = asyncHandler(async (req, res) => {
  const location = await preferenceService.getLocation(req.user.id);
  res.json({ message: 'Preferensi kota pengguna.', data: { location } });
});

const saveLocation = asyncHandler(async (req, res) => {
  const location = await preferenceService.saveLocation(req.user.id, req.body || {});
  res.json({ message: 'Preferensi kota disimpan.', data: { location } });
});

module.exports = { getLocation, saveLocation };