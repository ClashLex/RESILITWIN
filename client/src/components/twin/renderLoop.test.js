import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewportLoop } from './renderLoop.js';

function fakeAnimationFrames() {
  const pending = new Map();
  let nextId = 0;

  return {
    pending,
    requestFrame(callback) {
      const id = nextId++;
      pending.set(id, callback);
      return id;
    },
    cancelFrame(id) {
      pending.delete(id);
    },
    step(timestamp) {
      for (const id of [...pending.keys()]) {
        const callback = pending.get(id);
        if (!callback) continue;
        pending.delete(id);
        callback(timestamp);
      }
    },
  };
}

test('coalesces invalidations and draws nothing while idle', () => {
  const raf = fakeAnimationFrames();
  const timestamps = [];
  const loop = createViewportLoop((timestamp) => {
    timestamps.push(timestamp);
    return false;
  }, raf);

  assert.equal(raf.pending.size, 0);
  loop.invalidate();
  loop.invalidate();
  assert.equal(raf.pending.size, 1);
  raf.step(12.5);
  raf.step(29);
  assert.equal(raf.pending.size, 0);

  loop.invalidate();
  raf.step(2_500);
  assert.deepEqual(timestamps, [12.5, 2_500]);
  assert.equal(raf.pending.size, 0);
});

test('schedules one frame at a time until continuous work settles', () => {
  const raf = fakeAnimationFrames();
  const timestamps = [];
  const loop = createViewportLoop((timestamp) => {
    timestamps.push(timestamp);
    return timestamps.length < 3;
  }, raf);

  loop.invalidate();
  raf.step(10);
  assert.equal(raf.pending.size, 1);
  loop.invalidate();
  raf.step(20);
  assert.equal(raf.pending.size, 1);
  raf.step(30);
  assert.equal(raf.pending.size, 0);
  assert.deepEqual(timestamps, [10, 20, 30]);
});

test('keeps an invalidation made during an otherwise idle frame', () => {
  const raf = fakeAnimationFrames();
  const timestamps = [];
  const loop = createViewportLoop((timestamp) => {
    timestamps.push(timestamp);
    if (timestamps.length === 1) {
      loop.invalidate();
      loop.invalidate();
    }
    return false;
  }, raf);

  loop.invalidate();
  raf.step(10);
  assert.equal(raf.pending.size, 1);
  raf.step(20);
  assert.equal(raf.pending.size, 0);
  assert.deepEqual(timestamps, [10, 20]);
});

test('cancels hidden frames and draws once on visibility restoration', () => {
  const raf = fakeAnimationFrames();
  const timestamps = [];
  const loop = createViewportLoop((timestamp) => {
    timestamps.push(timestamp);
    return false;
  }, raf);

  loop.invalidate();
  const canceled = raf.pending.get(0);
  loop.setVisible(false);
  loop.invalidate();
  assert.equal(raf.pending.size, 0);
  raf.step(5_000);
  assert.deepEqual(timestamps, []);

  loop.setVisible(true);
  loop.setVisible(true);
  canceled(5_010);
  assert.equal(raf.pending.size, 1);
  raf.step(5_020);
  assert.equal(raf.pending.size, 0);
  assert.deepEqual(timestamps, [5_020]);
});

test('disposal cancels pending work and prevents scheduling from an active frame', () => {
  const raf = fakeAnimationFrames();
  let draws = 0;
  const loop = createViewportLoop(() => {
    draws++;
    loop.invalidate();
    loop.dispose();
    return true;
  }, raf);

  loop.invalidate();
  raf.step(10);
  loop.dispose();
  loop.setVisible(false);
  loop.setVisible(true);
  loop.invalidate();
  assert.equal(raf.pending.size, 0);
  raf.step(20);
  assert.equal(draws, 1);
});
