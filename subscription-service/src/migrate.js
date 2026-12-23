const fs = require('fs');
const path = require('path');
const { pool } = require('./db');
const { log } = require('./logger');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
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