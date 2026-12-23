const config = require('./config');
const { log } = require('./logger');
const { requestIdHeader } = require('./context');
const { CircuitBreaker } = require('./circuit-breaker');

const breakers = {
  weather: new CircuitBreaker('weather-service', {
    failureThreshold: config.breakerThreshold,
    resetTimeoutMs: config.breakerResetMs,
  }),
  subscription: new CircuitBreaker('subscription-service', {
    failureThreshold: config.breakerThreshold,
    resetTimeoutMs: config.breakerResetMs,
  }),
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Proxy ke upstream dengan timeout, retry terbatas untuk GET (idempoten),
// circuit breaker per service, dan propagasi X-Request-Id.
function proxy(serviceKey, { keepApiPrefix = false } = {}) {
  return async (req, res) => {
    const breaker = breakers[serviceKey];
    if (!breaker.canRequest()) {
      log('warn', 'gateway.circuit_open', { downstream: serviceKey, path: req.path });
      return res.status(503).json({
        message: 'Layanan sedang tidak tersedia. Coba lagi sebentar.',
      });
    }

    const baseUrl = config.services[serviceKey].url;
    const path = keepApiPrefix ? req.originalUrl : req.originalUrl.replace(/^\/api/, '');
    const target = `${baseUrl}${path}`;
    const maxAttempts = req.method === 'GET' ? config.retries + 1 : 1;
    const started = Date.now();
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const hasBody = !['GET', 'HEAD'].includes(req.method)
          && req.body && Object.keys(req.body).length > 0;
        const upstream = await fetch(target, {
          method: req.method,
          headers: {
            'Content-Type': 'application/json',
            ...requestIdHeader(),
            ...(req.headers.authorization
              ? { Authorization: req.headers.authorization }
              : {}),
          },
          body: hasBody ? JSON.stringify(req.body) : undefined,
          signal: AbortSignal.timeout(config.proxyTimeoutMs),
        });

        if (upstream.status >= 500 && attempt < maxAttempts) {
          await upstream.text().catch(() => '');
          await sleep(config.retryBaseMs * attempt);
          continue;
        }

        if (upstream.status >= 500) breaker.onFailure();
        else breaker.onSuccess();

        log('info', 'gateway.proxy', {
          downstream: serviceKey,
          method: req.method,
          path: req.path,
          status: upstream.status,
          attempt,
          duration_ms: Date.now() - started,
        });

        if (upstream.status === 204) return res.status(204).send();
        const text = await upstream.text();
        res.status(upstream.status);
        res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
        return res.send(text);
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await sleep(config.retryBaseMs * attempt);
          continue;
        }
      }
    }

    breaker.onFailure();
    log('error', 'gateway.upstream_failed', {
      downstream: serviceKey,
      path: req.path,
      error: lastError?.message,
      duration_ms: Date.now() - started,
    });
    return res.status(502).json({
      message: 'Layanan di belakang gateway tidak merespons.',
    });
  };
}

async function checkDownstream(serviceKey) {
  const url = config.services[serviceKey].url;
  for (const path of ['/api/health', '/health']) {
    try {
      const res = await fetch(`${url}${path}`, {
        headers: requestIdHeader(),
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) return 'ok';
    } catch {
      // coba path berikutnya
    }
  }
  return 'unavailable';
}

function circuitStates() {
  return Object.fromEntries(
    Object.entries(breakers).map(([key, breaker]) => [key, breaker.snapshot()])
  );
}

module.exports = { proxy, checkDownstream, circuitStates };