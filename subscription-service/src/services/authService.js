const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const userRepository = require('../repositories/userRepository');
const {
  ValidationError,
  ConflictError,
  UnauthorizedError,
} = require('../exceptions');
const { log } = require('../logger');

// Service layer autentikasi: aturan bisnis register/login dan penerbitan JWT.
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

async function register({ name, email, password }) {
  if (!name || !email || !password) {
    throw new ValidationError('Nama, email, dan password wajib diisi.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    throw new ValidationError('Format email tidak valid.');
  }
  if (String(password).length < 8) {
    throw new ValidationError('Password minimal 8 karakter.');
  }
  const passwordHash = await bcrypt.hash(String(password), 10);
  try {
    const user = await userRepository.createUser({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
    });
    log('info', 'auth.registered', { user_id: user.id });
    return { user: presentUser(user), token: issueToken(user) };
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError('Email sudah terdaftar. Silakan login.');
    }
    throw err;
  }
}

async function login({ email, password }) {
  if (!email || !password) {
    throw new ValidationError('Email dan password wajib diisi.');
  }
  const user = await userRepository.findByEmail(String(email).trim());
  // Pesan sama untuk email tidak ada dan password salah.
  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    throw new UnauthorizedError('Email atau password salah.');
  }
  log('info', 'auth.login', { user_id: user.id });
  return { user: presentUser(user), token: issueToken(user) };
}

async function updateProfile(userId, { name }) {
  const trimmed = String(name || '').trim();
  if (trimmed.length < 2) {
    throw new ValidationError('Nama minimal 2 karakter.');
  }
  const user = await userRepository.updateName(userId, trimmed);
  return { user: presentUser(user) };
}

async function changePassword(userId, { current_password, new_password }) {
  if (!current_password || !new_password) {
    throw new ValidationError('Password saat ini dan password baru wajib diisi.');
  }
  if (String(new_password).length < 8) {
    throw new ValidationError('Password baru minimal 8 karakter.');
  }
  if (String(current_password) === String(new_password)) {
    throw new ValidationError('Password baru harus berbeda dari password saat ini.');
  }
  const user = await userRepository.findByIdWithHash(userId);
  if (!user || !(await bcrypt.compare(String(current_password), user.password_hash))) {
    throw new UnauthorizedError('Password saat ini salah.');
  }
  const passwordHash = await bcrypt.hash(String(new_password), 10);
  await userRepository.updatePassword(userId, passwordHash);
  log('info', 'auth.password_changed', { user_id: userId });
  return { user: presentUser(user) };
}

module.exports = { register, login, updateProfile, changePassword };