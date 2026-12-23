const { log } = require('./logger');
const { metrics, routeLabel } = require('./metrics');

// Access log + metrik untuk setiap request yang selesai.
function accessLog(req, res, next) {
  const started = Date.now();
  const internal = /^\/(metrics|health)/.test(req.path);
  if (!internal) metrics.inflight.inc();
  res.on('finish', () => {
    const elapsed = Date.now() - started;
    const route = routeLabel(req);
    if (!internal) {
      metrics.inflight.dec();
      metrics.requests.inc({ route, status: res.statusCode });
      metrics.duration.observe({ route }, elapsed / 1000);
    }
    log('info', 'gateway.access', {
      method: req.method,
      route,
      status: res.statusCode,
      duration_ms: elapsed,
    });
  });
  next();
}

module.exports = { accessLog };