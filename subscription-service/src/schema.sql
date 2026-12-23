CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

CREATE TABLE IF NOT EXISTS favorite_locations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_key VARCHAR(64) NOT NULL,
  provider_location_id BIGINT,
  name VARCHAR(100) NOT NULL,
  admin1 VARCHAR(100),
  country VARCHAR(100),
  latitude NUMERIC(10,6) NOT NULL,
  longitude NUMERIC(10,6) NOT NULL,
  timezone VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, location_key)
);

-- Langganan menempel pada lokasi favorit: favorit adalah bookmark,
-- langganan adalah izin menerima notifikasi untuk lokasi itu.
CREATE TABLE IF NOT EXISTS subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  favorite_id INTEGER NOT NULL REFERENCES favorite_locations(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, favorite_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  favorite_id INTEGER REFERENCES favorite_locations(id) ON DELETE SET NULL,
  -- event_id unik membuat pemrosesan event idempoten: event yang sama
  -- tidak akan membuat notifikasi dobel.
  event_id VARCHAR(128),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  payload JSONB,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON notifications (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS notifications_event_user_unique
  ON notifications (event_id, user_id);

ALTER TABLE favorite_locations ADD COLUMN IF NOT EXISTS admin2 VARCHAR(160);

-- Preferensi kota terakhir per akun. Terpisah dari favorit: ini kota
-- pembuka saat pengguna masuk, bukan bookmark dan bukan langganan.
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  location_key VARCHAR(64) NOT NULL,
  provider_location_id BIGINT,
  name VARCHAR(100) NOT NULL,
  admin1 VARCHAR(100),
  admin2 VARCHAR(160),
  country VARCHAR(100),
  latitude NUMERIC(10,6) NOT NULL,
  longitude NUMERIC(10,6) NOT NULL,
  timezone VARCHAR(64),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);