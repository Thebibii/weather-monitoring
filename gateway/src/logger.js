function log(level, event, context = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    service: 'api-gateway',
    level,
    event,
    ...context,
  }));
}

module.exports = { log };