// Metrik in-memory sederhana format teks Prometheus:
// counter request, gauge in-flight, dan ringkasan durasi per route.
const requests = new Map();
const durations = new Map();
let inflight = 0;

function key(route, status) {
  return `${route}|${status}`;
}

const metrics = {
  inflight: {
    inc: () => { inflight += 1; },
    dec: () => { inflight = Math.max(0, inflight - 1); },
    value: () => inflight,
  },
  requests: {
    inc({ route, status }) {
      const k = key(route, status);
      requests.set(k, (requests.get(k) || 0) + 1);
    },
  },
  duration: {
    observe({ route }, seconds) {
      const current = durations.get(route) || { count: 0, sum: 0, max: 0 };
      current.count += 1;
      current.sum += seconds;
      current.max = Math.max(current.max, seconds);
      durations.set(route, current);
    },
  },
  render() {
    const lines = [
      '# HELP gateway_requests_total Total request gateway',
      '# TYPE gateway_requests_total counter',
    ];
    for (const [k, value] of requests.entries()) {
      const [route, status] = k.split('|');
      lines.push(`gateway_requests_total{route="${route}",status="${status}"} ${value}`);
    }
    lines.push('# HELP gateway_inflight_requests Request sedang berjalan');
    lines.push('# TYPE gateway_inflight_requests gauge');
    lines.push(`gateway_inflight_requests ${inflight}`);
    lines.push('# HELP gateway_request_duration_seconds Durasi request gateway');
    lines.push('# TYPE gateway_request_duration_seconds summary');
    for (const [route, value] of durations.entries()) {
      lines.push(`gateway_request_duration_seconds_count{route="${route}"} ${value.count}`);
      lines.push(`gateway_request_duration_seconds_sum{route="${route}"} ${value.sum.toFixed(3)}`);
      lines.push(`gateway_request_duration_seconds_max{route="${route}"} ${value.max.toFixed(3)}`);
    }
    return `${lines.join('\n')}\n`;
  },
};

function routeLabel(req) {
  return req.path
    .replace(/\/\d+(?=\/|$)/g, '/:id')
    .replace(/\/[0-9a-f-]{36}(?=\/|$)/gi, '/:id');
}

module.exports = { metrics, routeLabel };