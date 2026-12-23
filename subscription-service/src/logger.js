const { requestId } = require('./context');

// Structured logging satu baris JSON dengan requestId untuk penelusuran.
function log(level, event, context = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    service: 'subscription-service',
    level,
    event,
    ...(requestId() ? { requestId: requestId() } : {}),
    ...context,
  }));
}

module.exports = { log };