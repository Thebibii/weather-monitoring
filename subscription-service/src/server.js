const app = require('./app');
const config = require('./config');
const { migrate } = require('./migrate');
const { startConsumer } = require('./consumer');
const { log } = require('./logger');

migrate()
  .then(() => {
    app.listen(config.port, () => {
      log('info', 'server.started', { port: config.port });
    });
    startConsumer().catch((err) => {
      log('error', 'consumer.start_failed', { error: err.message });
    });
  })
  .catch((err) => {
    log('error', 'server.start_failed', { error: err.message });
    process.exit(1);
  });