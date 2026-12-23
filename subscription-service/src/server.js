const app = require('./app');
const config = require('./config');
const { migrate } = require('./migrate');
const { log } = require('./logger');

migrate()
  .then(() => {
    app.listen(config.port, () => {
      log('info', 'server.started', { port: config.port });
    });
  })
  .catch((err) => {
    log('error', 'server.start_failed', { error: err.message });
    process.exit(1);
  });