import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCameraInput,
  DEFAULT_PHI,
  DEFAULT_ZOOM,
  MAX_PHI,
  MIN_PHI,
  ORBIT_STEP,
  ZOOM_KEY_STEP,
} from './viewport.js';

function createHarness(initial = {}) {
  const state = {
    theta: initial.theta ?? 0.5,
    phi: initial.phi ?? DEFAULT_PHI,
    zoom: initial.zoom ?? DEFAULT_ZOOM,
  };
  let interactions = 0;
  const zoomCalls = [];

  const input = createCameraInput({
    getState: () => state,
    setState: next => {
      state.theta = next.theta;
      state.phi = next.phi;
    },
    setZoom: value => {
      state.zoom = Math.min(100, Math.max(0, value));
      zoomCalls.push(state.zoom);
      interactions += 1;
    },
    interact: () => {
      interactions += 1;
    },
  });

  return {
    state,
    zoomCalls,
    get interactions() { return interactions; },
    ...input,
  };
}

test('stepOrbit updates theta and phi and triggers interact', () => {
  const harness = createHarness({ theta: 1.0, phi: 1.0 });

  harness.stepOrbit(ORBIT_STEP, 0);
  assert.ok(Math.abs(harness.state.theta - (1.0 + ORBIT_STEP)) < 1e-9);
  assert.equal(harness.state.phi, 1.0);
  assert.equal(harness.interactions, 1);

  harness.stepOrbit(-ORBIT_STEP, -0.1);
  assert.ok(Math.abs(harness.state.theta - 1.0) < 1e-9);
  assert.ok(Math.abs(harness.state.phi - 0.9) < 1e-9);
  assert.equal(harness.interactions, 2);
});

test('stepOrbit clamps phi between 0.28 and 1.52 without corrupting orientation', () => {
  const harness = createHarness({ theta: 0, phi: MIN_PHI + 0.05 });

  harness.stepOrbit(0, -ORBIT_STEP);
  assert.equal(harness.state.phi, MIN_PHI);

  // Repeated steps at the lower clamp stay bounded and finite.
  harness.stepOrbit(0, -ORBIT_STEP);
  assert.equal(harness.state.phi, MIN_PHI);
  assert.ok(Number.isFinite(harness.state.phi));

  harness.state.phi = MAX_PHI - 0.05;
  harness.stepOrbit(0, ORBIT_STEP);
  assert.equal(harness.state.phi, MAX_PHI);

  // Repeated steps at the upper clamp stay bounded and finite.
  harness.stepOrbit(0, ORBIT_STEP);
  assert.equal(harness.state.phi, MAX_PHI);
  assert.ok(Number.isFinite(harness.state.phi));
});

test('handleKey maps arrow keys to orbit steps with phi clamping', () => {
  const harness = createHarness({ theta: 0.5, phi: 1.0 });

  assert.equal(harness.handleKey('ArrowLeft'), true);
  assert.ok(Math.abs(harness.state.theta - (0.5 + ORBIT_STEP)) < 1e-9);

  assert.equal(harness.handleKey('ArrowRight'), true);
  assert.ok(Math.abs(harness.state.theta - 0.5) < 1e-9);

  assert.equal(harness.handleKey('ArrowUp'), true);
  assert.ok(Math.abs(harness.state.phi - (1.0 - ORBIT_STEP)) < 1e-9);

  assert.equal(harness.handleKey('ArrowDown'), true);
  assert.ok(Math.abs(harness.state.phi - 1.0) < 1e-9);

  for (let i = 0; i < 20; i += 1) harness.handleKey('ArrowUp');
  assert.equal(harness.state.phi, MIN_PHI);

  for (let i = 0; i < 20; i += 1) harness.handleKey('ArrowDown');
  assert.equal(harness.state.phi, MAX_PHI);
});

test('handleKey handles +, =, and - zoom keys and ignores unrelated keys', () => {
  const harness = createHarness({ zoom: DEFAULT_ZOOM });

  assert.equal(harness.handleKey('+'), true);
  assert.equal(harness.state.zoom, DEFAULT_ZOOM + ZOOM_KEY_STEP);

  assert.equal(harness.handleKey('='), true);
  assert.equal(harness.state.zoom, DEFAULT_ZOOM + 2 * ZOOM_KEY_STEP);

  assert.equal(harness.handleKey('-'), true);
  assert.equal(harness.state.zoom, DEFAULT_ZOOM + ZOOM_KEY_STEP);

  const before = { ...harness.state, interactions: harness.interactions };
  assert.equal(harness.handleKey('Tab'), false);
  assert.equal(harness.handleKey('Enter'), false);
  assert.equal(harness.handleKey('a'), false);
  assert.equal(harness.state.theta, before.theta);
  assert.equal(harness.state.phi, before.phi);
  assert.equal(harness.state.zoom, before.zoom);
  assert.equal(harness.interactions, before.interactions);
});
