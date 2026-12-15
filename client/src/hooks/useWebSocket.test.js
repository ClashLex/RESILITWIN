import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeSamples, normalizeSample, visibleSamples } from './useWebSocket.js';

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
