const express = require('express');
const controller = require('../controllers/favoriteController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);
router.get('/', controller.index);
router.post('/', controller.store);
router.delete('/:id', controller.destroy);
router.put('/:id/subscription', controller.updateSubscription);

module.exports = router;