import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSimulation, HISTORY_LIMIT } from '../shared/simulation.mjs';
import { getMachineHistory, insertHistorySample, openHistory, telemetryAvailability } from './history.js';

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

test('insertHistorySample appends chronologically without re-parsing stored samples and enforces HISTORY_LIMIT', t => {
  const base = Date.parse('2025-01-01T00:00:00.000Z');
  const history = [];
  for (let i = 0; i < HISTORY_LIMIT; i++) {
    insertHistorySample(history, { timestamp: new Date(base + i * 1000).toISOString(), vibration: i });
  }
  assert.equal(history.length, HISTORY_LIMIT);

  const originalParse = Date.parse;
  let parseCalls = 0;
  Date.parse = (...args) => {
    parseCalls += 1;
    return originalParse(...args);
  };
  t.after(() => { Date.parse = originalParse; });

  const appends = 100;
  for (let i = 0; i < appends; i++) {
    insertHistorySample(history, {
      timestamp: new Date(base + (HISTORY_LIMIT + i) * 1000).toISOString(),
      vibration: HISTORY_LIMIT + i,
    });
  }

  // Only the incoming sample's timestamp is parsed (1 call per append, 0 calls over stored items)
  assert.equal(parseCalls, appends);
  assert.equal(history.length, HISTORY_LIMIT);
  assert.equal(history[0].vibration, appends);
  assert.equal(history.at(-1).vibration, HISTORY_LIMIT + appends - 1);
});

test('insertHistorySample handles out-of-order insertion, duplicate replacement, and equal-millisecond tie-breaking', () => {
  const history = [];
  const t1 = { timestamp: '2025-01-01T00:00:01.000Z', vibration: 1 };
  const t3 = { timestamp: '2025-01-01T00:00:03.000Z', vibration: 3 };
  const t2 = { timestamp: '2025-01-01T00:00:02.000Z', vibration: 2 };
  const t2Alt = { timestamp: '2025-01-01T00:00:02.000+00:00', vibration: 2.5 };
  const t2Replace = { timestamp: '2025-01-01T00:00:02.000Z', vibration: 2.9 };
  const t3Replace = { timestamp: '2025-01-01T00:00:03.000Z', vibration: 3.9 };

  insertHistorySample(history, t1);
  insertHistorySample(history, t3);
  insertHistorySample(history, t2);
  assert.deepEqual(history, [t1, t2, t3]);

  // Tail duplicate replacement
  insertHistorySample(history, t3Replace);
  assert.deepEqual(history, [t1, t2, t3Replace]);

  // Same numeric millisecond with different ISO string representation inserts after existing tie
  insertHistorySample(history, t2Alt);
  assert.deepEqual(history, [t1, t2, t2Alt, t3Replace]);

  // Replacing earlier string in a millisecond tie moves replacement after remaining tie (matching splice+findIndex)
  insertHistorySample(history, t2Replace);
  assert.deepEqual(history, [t1, t2Alt, t2Replace, t3Replace]);
});
