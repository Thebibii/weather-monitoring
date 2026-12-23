const express = require('express');
const controller = require('../controllers/notificationController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);
router.get('/', controller.index);
router.patch('/:id/read', controller.markRead);

module.exports = router;