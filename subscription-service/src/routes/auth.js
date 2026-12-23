const express = require('express');
const controller = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

// Route hanya memetakan URL ke controller.
const router = express.Router();
router.post('/register', controller.register);
router.post('/login', controller.login);
router.get('/me', requireAuth, controller.me);
router.patch('/me', requireAuth, controller.updateMe);
router.post('/logout', requireAuth, controller.logout);
router.patch('/password', requireAuth, controller.changePassword);

module.exports = router;