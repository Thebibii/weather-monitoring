const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { log } = require('../logger');

const router = express.Router();

function issueToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function presentUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(422).json({ message: 'Nama, email, dan password wajib diisi.' });
    }
    if (String(password).length < 8) {
      return res.status(422).json({ message: 'Password minimal 8 karakter.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [String(name).trim(), String(email).trim().toLowerCase(), passwordHash]
    );
    const user = rows[0];
    log('info', 'auth.registered', { user_id: user.id });
    return res.status(201).json({ data: { user: presentUser(user), token: issueToken(user) } });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Email sudah terdaftar. Silakan login.' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(422).json({ message: 'Email dan password wajib diisi.' });
    }
    const { rows } = await pool.query(
      'SELECT id, name, email, password_hash FROM users WHERE lower(email) = lower($1)',
      [String(email).trim()]
    );
    const user = rows[0];
    // Pesan dibuat sama untuk email tidak ada dan password salah,
    // supaya tidak membocorkan email mana yang terdaftar.
    if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
      return res.status(401).json({ message: 'Email atau password salah.' });
    }
    log('info', 'auth.login', { user_id: user.id });
    return res.json({ data: { user: presentUser(user), token: issueToken(user) } });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ data: { user: req.user } });
});

module.exports = router;