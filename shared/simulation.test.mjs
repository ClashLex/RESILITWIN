import assert from 'node:assert/strict';
import test from 'node:test';
import { createSimulation, MACHINES, vibrationStatus } from './simulation.mjs';

test('simulated samples retain source and keep the life index within the shared scale', () => {
  for (const machine of Object.keys(MACHINES)) {
    const simulate = createSimulation(machine, 'demo');
    for (let i = 0; i < 250; i += 1) {
      const sample = simulate(i * 1000);
      assert.equal(sample.timestamp, new Date(i * 1000).toISOString());
      assert.equal(sample.dataSource, 'demo');
      assert.ok(sample.rul >= 0 && sample.rul <= 100);
      assert.ok(['vibration', 'temperature', 'voltage', 'current'].every(key => Number.isFinite(sample[key])));
    }
  }
});

test('anomalies are critical on all assets and the warning boundaries are inclusive', () => {
  for (const machine of Object.keys(MACHINES)) {
    const sample = createSimulation(machine)(0, true);
    assert.equal(sample.status, 'CRITICAL');
    assert.equal(sample.anomaly, true);
  }
  assert.equal(vibrationStatus(3.99), 'NORMAL');
  assert.equal(vibrationStatus(4), 'WARNING');
  assert.equal(vibrationStatus(7), 'WARNING');
  assert.equal(vibrationStatus(7.01), 'CRITICAL');
});
