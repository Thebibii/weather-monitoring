const app = require('./app');
const config = require('./config');
const { log } = require('./logger');

app.listen(config.port, () => {
  log('info', 'server.started', { port: config.port });
});