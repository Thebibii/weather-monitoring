// Structured logging: satu baris JSON per event supaya mudah ditelusuri
// antar-service (service, level, event, konteks).
function log(level, event, context = {}) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    service: 'subscription-service',
    level,
    event,
    ...context,
  }));
}

module.exports = { log };