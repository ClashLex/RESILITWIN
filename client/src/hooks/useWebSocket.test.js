import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeSamples, normalizeSample, recordAlerts, visibleSamples } from './useWebSocket.js';

const sample = (timestamp, status = 'NORMAL', dataSource = 'device') => ({
  timestamp,
  vibration: 1,
  temperature: 60,
  voltage: 230,
  current: 10,
  status,
  dataSource,
});

test('valid live samples are accepted independently of browser wall-clock skew', () => {
  const skewedTimestamp = new Date(Date.now() + 8_000).toISOString();
  assert.equal(normalizeSample(sample(skewedTimestamp))?.timestamp, skewedTimestamp);
});

test('sample merging sorts timestamps and replaces duplicates without shifting history', () => {
  const old = sample('2025-01-01T00:00:00.000Z');
  const later = sample('2025-01-01T00:00:02.000Z');
  const reordered = sample('2025-01-01T00:00:01.000Z', 'WARNING');
  const replacement = sample('2025-01-01T00:00:02.000Z', 'CRITICAL');
  assert.deepEqual(mergeSamples([later, old], [reordered, replacement]), [old, reordered, replacement]);
});

test('live mode never publishes an earlier simulation as a device reading', () => {
  const device = sample('2025-01-01T00:00:00.000Z');
  const simulation = sample('2025-01-01T00:00:01.000Z', 'NORMAL', 'simulation');
  assert.deepEqual(visibleSamples([simulation], true), []);
  assert.deepEqual(visibleSamples([device, simulation], true), [device]);
  assert.deepEqual(visibleSamples([device, simulation], false), [simulation]);
});

test('recordAlerts records transitions in a single pass with deduplication, ALERT_LIMIT cap, and zero Date.parse calls', t => {
  const base = Date.parse('2025-01-01T00:00:00.000Z');
  const knownSampleKeys = new Set();

  // Seed 200 existing alerts using normalized samples so timestamps are cached
  let existingAlerts = [];
  let history = [];
  const seedSamples = [];
  for (let i = 0; i < 200; i++) {
    const status = i % 2 === 0 ? 'WARNING' : 'CRITICAL';
    const s = normalizeSample({
      ...sample(new Date(base + i * 1000).toISOString(), status, 'simulation'),
      vibration: status === 'CRITICAL' ? 8.2 : 5.1,
    });
    seedSamples.push(s);
  }
  existingAlerts = recordAlerts(seedSamples, seedSamples, existingAlerts, knownSampleKeys);
  assert.equal(existingAlerts.length, 200);
  assert.equal(existingAlerts[0].timestamp, seedSamples.at(-1).timestamp);

  // Create a 60-sample reconnect batch with transitions and an already-known sample
  const incoming = [];
  for (let i = 0; i < 60; i++) {
    const status = i % 3 === 0 ? 'CRITICAL' : i % 3 === 1 ? 'WARNING' : 'NORMAL';
    incoming.push(normalizeSample({
      ...sample(new Date(base + (200 + i) * 1000).toISOString(), status, 'simulation'),
      vibration: status === 'CRITICAL' ? 8.5 : status === 'WARNING' ? 4.8 : 1.2,
    }));
  }

  // Verify normalizeSample kept exact plain object keys
  assert.deepEqual(Object.keys(incoming[0]).sort(), [
    'current', 'dataSource', 'rul', 'status', 'temperature', 'timestamp', 'vibration', 'voltage',
  ]);

  const merged = mergeSamples(history, incoming);

  const originalParse = Date.parse;
  let parseCalls = 0;
  Date.parse = (...args) => {
    parseCalls += 1;
    return originalParse(...args);
  };
  t.after(() => { Date.parse = originalParse; });

  const updatedAlerts = recordAlerts(incoming, merged, existingAlerts, knownSampleKeys);
  assert.equal(parseCalls, 0);
  assert.equal(updatedAlerts.length, 200);
  assert.equal(updatedAlerts[0].timestamp, incoming.at(-1).timestamp);
  assert.equal(updatedAlerts[0].severity, incoming.at(-1).status);

  // Re-running with already-known samples keeps the exact same array reference
  const repeated = recordAlerts(incoming, merged, updatedAlerts, knownSampleKeys);
  assert.equal(repeated, updatedAlerts);
  assert.equal(parseCalls, 0);
});
