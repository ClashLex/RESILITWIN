import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createModelContext } from './modelContext.js';
import { twinMetaFor } from './machines.js';

const contracts = {
  'Motor MK7': ['stator', 'fins', 'drive-end', 'fan', 'terminals', 'base'],
  'Compressor CX2': ['head-1', 'head-2', 'intercooler', 'crankcase', 'flywheel', 'base'],
  'Pump PX1': ['volute', 'inlet', 'outlet', 'bearing', 'coupling', 'base'],
};

function assertNeutral(color) {
  if (!color) return;
  const [r, g, b] = color.toArray();
  assert.ok(Number.isFinite(r) && Math.abs(r - g) < 1e-6 && Math.abs(r - b) < 1e-6, 'material is grayscale');
}

for (const [machine, expectedIds] of Object.entries(contracts)) {
  test(`${machine}: inspection anchors, floor alignment, motion and geometry budget`, () => {
    const { build, parts } = twinMetaFor(machine);
    for (const dark of [true, false]) {
      const root = new THREE.Group();
      const rotor = new THREE.Group();
      root.add(rotor);
      const context = createModelContext({ root, rotor, dark });
      build(context);

      assert.deepEqual(parts.map(part => part.id), expectedIds);
      assert.deepEqual(context.anchors.map(anchor => anchor.id).sort(), [...expectedIds].sort());
      const bounds = new THREE.Box3().setFromObject(root);
      const size = bounds.getSize(new THREE.Vector3());
      assert.ok([...bounds.min, ...bounds.max].every(Number.isFinite));
      assert.ok(size.x >= 3 && size.x <= 7 && size.y >= 2 && size.y <= 5 && size.z >= 1 && size.z <= 5);
      assert.ok(Math.abs(bounds.min.y + 1.5) < 0.04, 'equipment rests on the stage floor');
      const anchorBounds = bounds.clone().expandByScalar(0.24);
      for (const { id, position, normal } of context.anchors) {
        assert.ok(anchorBounds.containsPoint(position), `${id} is close to the equipment`);
        assert.ok(Math.abs(normal.length() - 1) < 1e-6, `${id} has a unit outward normal`);
      }
      assert.ok(
        context.occluders.length >= 4 && context.occluders.length <= 6,
        `expected 4 to 6 occluder boxes, got ${context.occluders.length}`,
      );
      for (const occluder of context.occluders) {
        assert.ok(occluder instanceof THREE.Box3, 'occluder is a THREE.Box3');
        assert.ok([...occluder.min, ...occluder.max].every(Number.isFinite), 'occluder bounds are finite');
        const occluderSize = occluder.getSize(new THREE.Vector3());
        assert.ok(occluderSize.x > 0 && occluderSize.y > 0 && occluderSize.z > 0, 'occluder has positive volume');
        assert.ok(anchorBounds.containsBox(occluder), 'occluder stays within equipment bounds');
      }
      const ray = new THREE.Ray();
      const hit = new THREE.Vector3();
      const viewDistance = 6;
      const maxHitSq = (viewDistance - 0.16) ** 2;
      for (const { id, position, normal } of context.anchors) {
        ray.origin.copy(position).addScaledVector(normal, viewDistance);
        ray.direction.copy(normal).negate();
        for (const occluder of context.occluders) {
          const hitPoint = ray.intersectBox(occluder, hit);
          assert.ok(
            !hitPoint || hitPoint.distanceToSquared(ray.origin) > maxHitSq,
            `${id} anchor must not be self-occluded along its outward normal`,
          );
        }
      }
      assert.equal(context.statusMats.length, 1, 'one condition beacon represents the entire asset');
      assert.ok(bounds.clone().expandByScalar(0.45).containsPoint(context.beaconPosition));

      let draws = 0;
      let triangles = 0;
      let instanced = 0;
      const inspected = new Set();
      root.traverse(object => {
        if (!object.isMesh) return;
        const { geometry, material } = object;
        draws += Array.isArray(material) ? geometry.groups.length : 1;
        if (object.isInstancedMesh) instanced += 1;
        triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3 * (object.count ?? 1);
        if (!inspected.has(geometry)) {
          assert.ok(geometry.attributes.position.array.every(Number.isFinite));
          inspected.add(geometry);
        }
        for (const entry of [material].flat()) {
          assertNeutral(entry.color);
          assertNeutral(entry.emissive);
        }
      });
      for (const { dark: darkColor, light } of context.paletteMats) {
        assertNeutral(new THREE.Color(darkColor));
        assertNeutral(new THREE.Color(light));
      }
      assert.ok(instanced > 0, 'flange or mounting fasteners share draw calls');
      assert.ok(draws > 0 && draws <= 250, `model draw calls: ${draws}`);
      assert.ok(triangles > 0 && triangles <= 65_000, `model triangles: ${triangles}`);

      const rotorBounds = new THREE.Box3().setFromObject(rotor);
      assert.ok(!rotorBounds.isEmpty(), 'the rotor contains visible geometry');
      assert.ok(anchorBounds.containsBox(rotorBounds), 'the rotor is part of the assembly');
      assert.ok(anchorBounds.containsPoint(rotor.position), 'the rotation axis is within the assembly');
      rotor.rotation.x = Math.PI / 2;
      const spunBounds = new THREE.Box3().setFromObject(rotor);
      assert.ok(anchorBounds.containsBox(spunBounds), 'the rotor remains within the assembly during rotation');
    }
  });
}
