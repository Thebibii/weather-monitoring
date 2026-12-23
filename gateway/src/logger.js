const { requestId } = require('./context');

// Structured logging satu baris JSON, selalu membawa requestId bila ada.
function log(level, event, context = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    service: 'api-gateway',
    level,
    event,
    ...(requestId() ? { requestId: requestId() } : {}),
    ...context,
  }));
}

module.exports = { log };