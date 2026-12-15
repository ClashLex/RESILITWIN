import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSimulation, HISTORY_LIMIT } from '../shared/simulation.mjs';
import { getMachineHistory, openHistory, telemetryAvailability } from './history.js';

test('persistence restores a bounded history and keeps sources isolated by machine', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'resilitwin-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'history.json');
  const simulate = createSimulation('Motor MK7');
  const start = Date.now() - (HISTORY_LIMIT + 5) * 1000;
  const history = Array.from({ length: HISTORY_LIMIT + 1 }, (_, i) => simulate(start + 1000 * i));
  history.at(-1).dataSource = 'device';
  const states = new Map([['Motor MK7', { history }], ['Pump PX1', { history: [] }]]);
  const save = await openHistory(path, states);
  await save();

  const restored = new Map([['Motor MK7', { history: [] }], ['Pump PX1', { history: [] }]]);
  await openHistory(path, restored);
  assert.deepEqual(restored.get('Motor MK7').history, history.slice(-HISTORY_LIMIT));
  assert.deepEqual(restored.get('Pump PX1').history, []);
});

test('restored device samples remain historical until a live sample arrives', () => {
  const history = [{ dataSource: 'device', timestamp: '2025-01-01T00:00:00.000Z' }];
  assert.deepEqual(telemetryAvailability({ liveMode: true, connected: false, history }), {
    liveMode: true,
    deviceStatus: 'disconnected',
    hasDeviceHistory: true,
    lastSampleCurrent: false,
    stale: true,
    staleReason: 'device-disconnected',
  });
  assert.equal(telemetryAvailability({ liveMode: true, connected: true, history }).lastSampleCurrent, true);
  const mixedHistory = [...history, { dataSource: 'simulation', timestamp: '2025-01-01T00:00:01.000Z' }];
  const mixedAvailability = telemetryAvailability({ liveMode: true, connected: true, history: mixedHistory });
  assert.equal(mixedAvailability.hasDeviceHistory, true);
  assert.equal(mixedAvailability.lastSampleCurrent, false);
  assert.equal(mixedAvailability.stale, true);
});

test('history lookup never substitutes a different machine', () => {
  const history = [];
  const states = new Map([['Motor MK7', { history }]]);
  assert.equal(getMachineHistory(states, 'Motor MK7'), history);
  assert.equal(getMachineHistory(states, 'Pump PX1'), null);
});

test('an unreadable snapshot is left intact', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'resilitwin-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'history.json');
  const snapshot = '{"version":2}';
  await writeFile(path, snapshot);
  assert.equal(await openHistory(path, new Map()), null);
  assert.equal(await readFile(path, 'utf8'), snapshot);
});
