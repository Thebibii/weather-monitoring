const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CircuitBreaker } = require('../src/circuit-breaker');

// Pola uji mengikuti scenarios pada project microservice lama: kegagalan
// beruntun membuka sirkuit, masa tunggu memberi satu probe half-open,
// sukses menutup sirkuit, dan kegagalan probe membukanya lagi.

test('circuit breaker membuka setelah ambang kegagalan beruntun', () => {
  const breaker = new CircuitBreaker('subscription-service', {
    failureThreshold: 3,
    resetTimeoutMs: 30000,
  });

  breaker.onFailure();
  breaker.onFailure();
  assert.equal(breaker.snapshot().state, 'closed');
  assert.equal(breaker.canRequest(), true);

  breaker.onFailure();
  assert.equal(breaker.snapshot().state, 'open');
  assert.equal(breaker.snapshot().failures, 3);
  assert.equal(breaker.canRequest(), false);
});

test('probe half-open yang sukses menutup circuit breaker', async () => {
  const breaker = new CircuitBreaker('weather-service', {
    failureThreshold: 1,
    resetTimeoutMs: 10,
  });

  breaker.onFailure();
  assert.equal(breaker.canRequest(), false);

  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(breaker.canRequest(), true);
  assert.equal(breaker.snapshot().state, 'half-open');

  breaker.onSuccess();
  assert.equal(breaker.snapshot().state, 'closed');
  assert.equal(breaker.snapshot().failures, 0);
});

test('probe half-open yang gagal membuka circuit breaker lagi', async () => {
  const breaker = new CircuitBreaker('weather-service', {
    failureThreshold: 3,
    resetTimeoutMs: 10,
  });

  breaker.onFailure();
  breaker.onFailure();
  breaker.onFailure();
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(breaker.canRequest(), true);
  assert.equal(breaker.snapshot().state, 'half-open');

  breaker.onFailure();
  assert.equal(breaker.snapshot().state, 'open');
  assert.equal(breaker.canRequest(), false);
});