const { pool } = require('../db');

// Repository: satu-satunya layer yang menulis SQL untuk tabel users.
async function createUser({ name, email, passwordHash }) {
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
    [name, email, passwordHash]
  );
  return rows[0];
}

async function findByEmail(email) {
  const { rows } = await pool.query(
    'SELECT id, name, email, password_hash FROM users WHERE lower(email) = lower($1)',
    [email]
  );
  return rows[0] || null;
}

async function updateName(userId, name) {
  const { rows } = await pool.query(
    'UPDATE users SET name = $2 WHERE id = $1 RETURNING id, name, email',
    [userId, name]
  );
  return rows[0] || null;
}

async function findByIdWithHash(userId) {
  const { rows } = await pool.query(
    'SELECT id, name, email, password_hash FROM users WHERE id = $1',
    [userId]
  );
  return rows[0] || null;
}

async function updatePassword(userId, passwordHash) {
  await pool.query(
    'UPDATE users SET password_hash = $2 WHERE id = $1',
    [userId, passwordHash]
  );
}

module.exports = {
  createUser, findByEmail, updateName, findByIdWithHash, updatePassword,
};