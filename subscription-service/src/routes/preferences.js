const express = require('express');
const controller = require('../controllers/preferenceController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.get('/location', requireAuth, controller.getLocation);
router.put('/location', requireAuth, controller.saveLocation);

module.exports = router;