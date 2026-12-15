import assert from 'node:assert/strict';
import test from 'node:test';
import { readWorkspaceLocation, workspaceHref } from './workspaceLocation.js';
import { plotDuration, plotRange } from './plotScale.js';

test('an alert link preserves the asset, event and history target on reload', () => {
  const origin = 'https://example.test';
  const route = { view: 'analytics', machine: 'Pump PX1', eventHistory: true, eventId: 'device:2026-12-12T23:01:00.000Z:CRITICAL' };
  const href = workspaceHref(`${origin}/?view=device&asset=Motor+MK7`, route);
  assert.deepEqual(readWorkspaceLocation(new URL(href, origin)), route);
  assert.equal(workspaceHref(new URL(href, origin), { view: 'dashboard', machine: 'Motor MK7' }), '/assets/motor-mk7/live');
});

test('fleet, asset paths and older workspace links resolve to equivalent destinations', () => {
  const origin = 'https://example.test';
  assert.equal(readWorkspaceLocation(`${origin}/`).view, 'fleet');
  assert.deepEqual(readWorkspaceLocation(`${origin}/assets/pump-px1/twin`),
    readWorkspaceLocation(`${origin}/?view=twin&asset=Pump+PX1`));
  assert.equal(readWorkspaceLocation(`${origin}/?asset=Compressor+CX2`).view, 'dashboard');
  const href = workspaceHref(`${origin}/?view=twin&asset=Pump+PX1&source=shared`, { view: 'device', machine: 'Pump PX1' });
  assert.equal(href, '/devices?asset=Pump+PX1&source=shared');
});

test('trace scales remain fixed for small changes and expand in steps for outliers', () => {
  assert.deepEqual(plotRange([2, 2.1, 7.2], [0, 10, 5]), [0, 10]);
  assert.deepEqual(plotRange([-12, 13], [0, 10, 5]), [-15, 15]);
  assert.equal(plotDuration([{ timestamp: '2026-12-12T23:00:01.000Z' }, { timestamp: '2026-12-12T23:00:09.000Z' }]), 8);
});
