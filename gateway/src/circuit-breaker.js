// Circuit breaker sederhana per downstream service.
//
// Setelah beberapa kegagalan beruntun, sirkuit dibuka: request berikutnya
// langsung ditolak 503 tanpa menunggu timeout, memberi downstream waktu
// pulih. Setelah masa tunggu, satu request percobaan (half-open) boleh
// lewat; sukses menutup sirkuit, gagal membukanya lagi.
class CircuitBreaker {
  constructor(name, { failureThreshold = 3, resetTimeoutMs = 30000 } = {}) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.failures = 0;
    this.state = 'closed'; // closed | open | half-open
    this.openedAt = null;
  }

  canRequest() {
    if (this.state === 'open') {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = 'half-open';
        return true;
      }
      return false;
    }
    return true;
  }

  onSuccess() {
    this.failures = 0;
    this.state = 'closed';
    this.openedAt = null;
  }

  onFailure() {
    this.failures += 1;
    if (this.state === 'half-open' || this.failures >= this.failureThreshold) {
      this.state = 'open';
      this.openedAt = Date.now();
    }
  }
  snapshot() {
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      failure_threshold: this.failureThreshold,
      reset_timeout_ms: this.resetTimeoutMs,
    };
  }
}

module.exports = { CircuitBreaker };