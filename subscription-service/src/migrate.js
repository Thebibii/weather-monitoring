const fs = require('fs');
const path = require('path');
const { pool } = require('./db');
const { log } = require('./logger');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  await pool.query(
    'ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_event_id_key'
  );
  await pool.query(
    'CREATE UNIQUE INDEX IF NOT EXISTS notifications_event_user_unique ON notifications (event_id, user_id)'
  );
  log('info', 'db.migrated');
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((err) => {
      log('error', 'db.migrate_failed', { error: err.message });
      process.exit(1);
    });
}

module.exports = { migrate };