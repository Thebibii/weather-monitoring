require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 3001),
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:5432/subscription_db',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-ganti-di-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
};