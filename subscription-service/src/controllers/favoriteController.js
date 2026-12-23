const favoriteService = require('../services/favoriteService');
const { asyncHandler } = require('../middleware/error');

const index = asyncHandler(async (req, res) => {
  const data = await favoriteService.list(req.user.id);
  res.json({ message: 'Daftar lokasi favorit.', data });
});

const store = asyncHandler(async (req, res) => {
  const data = await favoriteService.save(req.user.id, req.body || {});
  res.status(201).json({ message: 'Lokasi favorit disimpan.', data });
});

const destroy = asyncHandler(async (req, res) => {
  await favoriteService.remove(req.user.id, req.params.id);
  res.status(204).send();
});

const updateSubscription = asyncHandler(async (req, res) => {
  const data = await favoriteService.setSubscription(
    req.user.id,
    req.params.id,
    req.body?.active
  );
  res.json({ message: 'Langganan diperbarui.', data });
});

module.exports = { index, store, destroy, updateSubscription };