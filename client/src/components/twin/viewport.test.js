import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import * as THREE from 'three';
import { createModelContext } from './modelContext.js';
import { twinMetaFor } from './machines.js';
import {
  createCameraInput,
  createLabelUpdater,
  DEFAULT_PHI,
  DEFAULT_ZOOM,
  MAX_PHI,
  MIN_PHI,
  ORBIT_STEP,
  shouldUpdateShadow,
  vibrationOffset,
  ZOOM_KEY_STEP,
} from './viewport.js';

function createMockLabelElement(id, { normal = [84, 18], selected = [108, 22] } = {}, log = null) {
  let isHidden = true;
  let isSelected = false;
  let widthOverride = null;
  let heightOverride = null;
  const styleProps = new Map();
  let transformValue = '';
  let layoutReads = 0;

  return {
    id,
    get hidden() {
      return isHidden;
    },
    set hidden(value) {
      isHidden = Boolean(value);
      log?.push({ op: 'write-hidden', id, value: isHidden });
    },
    toggleAttribute(name, force) {
      if (name === 'data-selected') {
        isSelected = Boolean(force);
        log?.push({ op: 'write-selected', id, value: isSelected });
      }
      return isSelected;
    },
    get offsetWidth() {
      layoutReads += 1;
      log?.push({ op: 'read-width', id });
      if (isHidden) return 0;
      if (widthOverride !== null) return widthOverride;
      return isSelected ? selected[0] : normal[0];
    },
    get offsetHeight() {
      layoutReads += 1;
      log?.push({ op: 'read-height', id });
      if (isHidden) return 0;
      if (heightOverride !== null) return heightOverride;
      return isSelected ? selected[1] : normal[1];
    },
    style: {
      setProperty(name, value) {
        styleProps.set(name, value);
        log?.push({ op: 'write-style', id, name, value });
      },
      getProperty(name) {
        return styleProps.get(name);
      },
      get transform() {
        return transformValue;
      },
      set transform(value) {
        transformValue = value;
        log?.push({ op: 'write-transform', id, value });
      },
    },
    get layoutReads() {
      return layoutReads;
    },
    resetReads() {
      layoutReads = 0;
    },
    setMeasuredSize(width, height) {
      widthOverride = width;
      heightOverride = height;
    },
  };
}

function createCameraForBounds(bounds, theta, phi = 1.13, aspect = 16 / 9) {
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.05, 120);
  const center = bounds.getCenter(new THREE.Vector3());
  const direction = new THREE.Vector3(
    Math.sin(phi) * Math.sin(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.cos(theta),
  );
  camera.position.copy(center).addScaledVector(direction, 7.5);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  return camera;
}

function setupMachine(machineName, { useOccluders = true, log = null } = {}) {
  const meta = twinMetaFor(machineName);
  const root = new THREE.Group();
  const rotor = new THREE.Group();
  root.add(rotor);
  const model = createModelContext({ root, rotor, dark: true });
  meta.build(model);
  const bounds = new THREE.Box3().setFromObject(root);
  const camera = createCameraForBounds(bounds, meta.viewingAngle);
  const labels = meta.parts.map(({ id }) => ({
    ...model.anchors.find(anchor => anchor.id === id),
    id,
    element: createMockLabelElement(id, undefined, log),
  }));
  const updater = createLabelUpdater({
    root,
    camera,
    labels,
    occluders: useOccluders ? model.occluders : [],
  });
  return { meta, root, model, bounds, camera, labels, updater };
}

test('steady-state frames perform zero layout reads and initial measurement batches writes before reads', () => {
  const log = [];
  const { bounds, camera, labels, updater } = setupMachine('Motor MK7', { log });
  const center = bounds.getCenter(new THREE.Vector3());

  // Frame 1: initial measurement should batch all hidden=false writes before any offsetWidth/offsetHeight reads.
  updater.update({ width: 960, height: 540, callouts: true, focusId: null });
  const readIndices = log
    .map((entry, index) => (entry.op.startsWith('read-') ? index : -1))
    .filter(index => index >= 0);
  assert.ok(readIndices.length > 0, 'initial frame measures visible labels');

  const firstRead = readIndices[0];
  const lastRead = readIndices[readIndices.length - 1];
  for (let i = firstRead; i <= lastRead; i += 1) {
    assert.ok(
      log[i].op.startsWith('read-'),
      `expected all layout reads to be batched without interleaved writes, saw ${log[i].op} at index ${i}`,
    );
  }

  // Steady-state orbit frames after every label has been seen at least once.
  for (let step = 0; step < 36; step += 1) {
    const theta = (step / 36) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(1.13) * Math.sin(theta), Math.cos(1.13), Math.sin(1.13) * Math.cos(theta));
    camera.position.copy(center).addScaledVector(dir, 7.5);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    updater.update({ width: 960, height: 540, callouts: true, focusId: null });
  }

  for (const label of labels) label.element.resetReads();

  // Subsequent full orbit must perform zero layout reads.
  for (let step = 0; step < 36; step += 1) {
    const theta = (step / 36) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(1.13) * Math.sin(theta), Math.cos(1.13), Math.sin(1.13) * Math.cos(theta));
    camera.position.copy(center).addScaledVector(dir, 7.5);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    updater.update({ width: 960, height: 540, callouts: true, focusId: null });
  }

  const totalSteadyReads = labels.reduce((sum, label) => sum + label.element.layoutReads, 0);
  assert.equal(totalSteadyReads, 0, 'steady-state orbit frames must perform zero layout reads');
});

test('caches normal and selected sizes separately, ignores zero dimensions, and invalidates cleanly', () => {
  const { labels, updater } = setupMachine('Pump PX1');
  const firstVisibleId = 'bearing';
  const target = labels.find(label => label.id === firstVisibleId).element;

  // Detached/unlaid-out element returning 0x0 must NOT be cached.
  target.setMeasuredSize(0, 0);
  updater.update({ width: 960, height: 540, callouts: true, focusId: firstVisibleId });
  assert.equal(target.layoutReads, 2);

  // Once laid out, it is measured once and then cached.
  target.setMeasuredSize(null, null);
  target.resetReads();
  updater.update({ width: 960, height: 540, callouts: true, focusId: firstVisibleId });
  assert.equal(target.layoutReads, 2);

  target.resetReads();
  updater.update({ width: 960, height: 540, callouts: true, focusId: firstVisibleId });
  assert.equal(target.layoutReads, 0, 'selected size is cached after non-zero measurement');

  // Switching to normal state measures normal size once, then caches both states.
  target.resetReads();
  updater.update({ width: 960, height: 540, callouts: true, focusId: null });
  assert.equal(target.layoutReads, 2);

  target.resetReads();
  updater.update({ width: 960, height: 540, callouts: true, focusId: firstVisibleId });
  assert.equal(target.layoutReads, 0, 'returning to selected state reuses cached selected size');

  // Invalidation clears cached sizes (e.g., on resize or fonts.ready).
  updater.invalidateSizes();
  target.resetReads();
  updater.update({ width: 960, height: 540, callouts: true, focusId: firstVisibleId });
  assert.equal(target.layoutReads, 2, 'invalidated sizes are re-measured on the next frame');
});

test('falls back to mesh raycasting when occluders list is empty', () => {
  const root = new THREE.Group();
  const blocker = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 0.5),
    new THREE.MeshBasicMaterial(),
  );
  blocker.position.set(0, 0, 1);
  root.add(blocker);

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 120);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const element = createMockLabelElement('behind-wall');
  const updater = createLabelUpdater({
    root,
    camera,
    occluders: [],
    labels: [{
      id: 'behind-wall',
      element,
      position: new THREE.Vector3(0, 0, 0),
      normal: new THREE.Vector3(0, 0, 1),
    }],
  });

  updater.update({ width: 960, height: 540, callouts: true, focusId: null });
  assert.equal(element.hidden, true, 'mesh raycast fallback hides anchor occluded by solid mesh');
});

test('Box3 occluders outperform full-mesh raycasting across a 100-frame orbit', () => {
  const frames = 100;
  for (const machineName of ['Motor MK7', 'Compressor CX2', 'Pump PX1']) {
    const withBoxes = setupMachine(machineName, { useOccluders: true });
    const withMeshes = setupMachine(machineName, { useOccluders: false });
    const center = withBoxes.bounds.getCenter(new THREE.Vector3());

    const runOrbit = ({ root, camera, updater }) => {
      // Warm up label size cache so we measure steady-state occlusion + layout.
      updater.update({ width: 960, height: 540, callouts: true, focusId: null });
      const start = performance.now();
      for (let i = 0; i < frames; i += 1) {
        const theta = (i / frames) * Math.PI * 2;
        root.position.x = Math.sin(i * 0.3) * 0.01;
        const dir = new THREE.Vector3(
          Math.sin(1.13) * Math.sin(theta),
          Math.cos(1.13),
          Math.sin(1.13) * Math.cos(theta),
        );
        camera.position.copy(center).addScaledVector(dir, 7.5);
        camera.lookAt(center);
        camera.updateMatrixWorld();
        updater.update({ width: 960, height: 540, callouts: true, focusId: null });
      }
      return performance.now() - start;
    };

    const meshMs = runOrbit(withMeshes);
    const boxMs = runOrbit(withBoxes);
    const speedup = meshMs / Math.max(boxMs, 0.001);
    assert.ok(
      boxMs < meshMs && speedup > 10,
      `${machineName}: expected Box3 occlusion (${boxMs.toFixed(3)}ms) to be >10x faster than mesh raycast (${meshMs.toFixed(3)}ms), got ${speedup.toFixed(1)}x`,
    );
  }
});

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
