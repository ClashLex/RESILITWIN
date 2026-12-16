import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldUpdateShadow, vibrationOffset } from './viewport.js';

test('skips shadow updates on stationary frames under normal vibration, stale telemetry, or paused motion', () => {
  const stationaryCases = [
    { name: 'normal vibration below threshold', vibration: 1.8, animate: true, stale: false },
    { name: 'normal vibration at threshold', vibration: 2.5, animate: true, stale: false },
    { name: 'stale telemetry with elevated vibration', vibration: 8.4, animate: true, stale: true },
    { name: 'paused motion with elevated vibration', vibration: 8.4, animate: false, stale: false },
  ];

  for (const { name, vibration, animate, stale } of stationaryCases) {
    let rootX = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      const elapsed = frame / 60;
      const nextX = vibrationOffset({ elapsed, vibration, animate, stale });
      assert.equal(nextX, 0, `${name}: offset remains 0`);
      assert.equal(shouldUpdateShadow(rootX, nextX), false, `${name}: frame ${frame} should not update shadows`);
      rootX = nextX;
    }
  }
});

test('updates shadows when elevated vibration displaces the root and when it resets to zero', () => {
  let rootX = 0;

  // Elevated vibration moves root.position.x away from 0
  const displacedX = vibrationOffset({ elapsed: 0.1, vibration: 7.5, animate: true, stale: false });
  assert.notEqual(displacedX, 0);
  assert.equal(shouldUpdateShadow(rootX, displacedX), true);
  rootX = displacedX;

  // Next frame at a different phase moves root.position.x again
  const nextDisplacedX = vibrationOffset({ elapsed: 0.1 + 1 / 60, vibration: 7.5, animate: true, stale: false });
  assert.notEqual(nextDisplacedX, rootX);
  assert.equal(shouldUpdateShadow(rootX, nextDisplacedX), true);
  rootX = nextDisplacedX;

  // Dropping back to normal vibration triggers one final shadow update as root.position.x resets to 0
  const normalResetX = vibrationOffset({ elapsed: 0.2, vibration: 2.5, animate: true, stale: false });
  assert.equal(normalResetX, 0);
  assert.equal(shouldUpdateShadow(rootX, normalResetX), true);
  rootX = normalResetX;

  // Subsequent stationary frame requires no shadow update
  const steadyX = vibrationOffset({ elapsed: 0.25, vibration: 2.5, animate: true, stale: false });
  assert.equal(shouldUpdateShadow(rootX, steadyX), false);
});

test('updates shadows once on reset to zero when telemetry becomes stale or motion pauses', () => {
  const displacedX = vibrationOffset({ elapsed: 0.1, vibration: 9.0, animate: true, stale: false });
  assert.notEqual(displacedX, 0);

  for (const resetCase of [
    { name: 'stale telemetry', animate: true, stale: true },
    { name: 'paused motion', animate: false, stale: false },
  ]) {
    const resetX = vibrationOffset({ elapsed: 0.15, vibration: 9.0, ...resetCase });
    assert.equal(resetX, 0, `${resetCase.name}: resets offset to 0`);
    assert.equal(shouldUpdateShadow(displacedX, resetX), true, `${resetCase.name}: triggers final shadow pass on reset`);
    assert.equal(shouldUpdateShadow(resetX, 0), false, `${resetCase.name}: skips subsequent stationary shadow passes`);
  }
});
