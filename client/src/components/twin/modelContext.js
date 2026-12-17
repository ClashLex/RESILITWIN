import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Build the common materials, primitives, inspection anchors and exterior
 * condition beacon used by a machine model. All dimensions are illustrative. */
export function createModelContext({ root, rotor, dark = true, initialColor = '#eeeeee', initialEmissiveIntensity = 0.18 }) {
  if (!root || !rotor) throw new TypeError('createModelContext requires root and rotor groups');

  const wireMats = [];
  const paletteMats = [];
  const statusMats = [];
  const anchors = [];
  const anchorIds = new Set();
  const occluders = [];
  // Cache geometry within this model instance so scene teardown can dispose
  // every resource without leaving disposed geometry in a module cache.
  const geometryCache = new Map();
  const cached = (key, create) => {
    if (!geometryCache.has(key)) geometryCache.set(key, create());
    return geometryCache.get(key);
  };
  const mat = (params) => {
    const material = new THREE.MeshStandardMaterial(params);
    wireMats.push(material);
    return material;
  };
  const paletteMat = (darkHex, lightHex, params = {}) => {
    const material = mat({ ...params, color: dark ? darkHex : lightHex });
    paletteMats.push({ mat: material, dark: darkHex, light: lightHex });
    return material;
  };
  const box = (w, h, d) => cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  const roundBox = (w, h, d, r = 0.06) => cached(`roundBox:${w}:${h}:${d}:${r}`, () => new RoundedBoxGeometry(w, h, d, 1, r));
  const cylinder = (top, bottom, height, segments = 24) => cached(`cylinder:${top}:${bottom}:${height}:${segments}`, () => new THREE.CylinderGeometry(top, bottom, height, segments));
  const torus = (radius, tube, radial = 8, tubular = 32, arc = Math.PI * 2) => cached(`torus:${radius}:${tube}:${radial}:${tubular}:${arc}`, () => new THREE.TorusGeometry(radius, tube, radial, tubular, arc));
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  const repeat = (parent, geometry, material, count, place, shadow = false) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const transform = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      place(transform, i);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  let boltMaterial;
  const boltCircle = (parent, cx, cy, cz, radius, count, axis = 'y') => {
    const geometry = cylinder(0.045, 0.045, 0.16, 6);
    boltMaterial ??= mat({ color: '#858585', metalness: 0.78, roughness: 0.38 });
    return repeat(parent, geometry, boltMaterial, count, (transform, i) => {
      const angle = (i / count) * Math.PI * 2;
      if (axis === 'x') {
        transform.position.set(cx, cy + Math.cos(angle) * radius, cz + Math.sin(angle) * radius);
        transform.rotation.set(0, 0, Math.PI / 2);
      } else if (axis === 'z') {
        transform.position.set(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, cz);
        transform.rotation.set(Math.PI / 2, 0, 0);
      } else {
        transform.position.set(cx + Math.cos(angle) * radius, cy, cz + Math.sin(angle) * radius);
        transform.rotation.set(0, 0, 0);
      }
    });
  };
  const addOccluder = (cx, cy, cz, w, h, d) => {
    const halfW = w / 2;
    const halfH = h / 2;
    const halfD = d / 2;
    const occluder = new THREE.Box3(
      new THREE.Vector3(cx - halfW, cy - halfH, cz - halfD),
      new THREE.Vector3(cx + halfW, cy + halfH, cz + halfD),
    );
    occluders.push(occluder);
    return occluder;
  };
  const markPart = (id, position, normal) => {
    if (anchorIds.has(id)) throw new Error(`Duplicate model inspection point: ${id}`);
    anchorIds.add(id);
    const n = new THREE.Vector3(...normal).normalize();
    anchors.push({ id, position: new THREE.Vector3(...position), normal: n });
    return anchors[anchors.length - 1];
  };
  const makeBeacon = (parent, x, y, z, nx, ny, nz) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const normal = new THREE.Vector3(nx, ny, nz).normalize();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    parent.add(group);
    const mount = paletteMat('#444444', '#686868', { metalness: 0.55, roughness: 0.45 });
    add(group, roundBox(0.42, 0.38, 0.055, 0.045), mount, 0, 0, 0.025, false);
    boltCircle(group, 0, 0, 0.065, 0.14, 4, 'z');
    const neck = add(group, cylinder(0.12, 0.15, 0.12, 16), mount, 0, 0, 0.105, false);
    neck.rotation.x = Math.PI / 2;
    const lens = mat({ color: initialColor, emissive: initialColor, emissiveIntensity: initialEmissiveIntensity, metalness: 0.08, roughness: 0.34 });
    const dome = add(group, cached('beacon-dome', () => new THREE.SphereGeometry(0.145, 18, 12)), lens, 0, 0, 0.17, false);
    dome.scale.set(1, 1, 0.75);
    statusMats.push(lens);
    ctx.beaconPosition.set(x, y, z).addScaledVector(normal, 0.4);
    return group;
  };

  const ctx = {
    root, rotor, add, repeat, box, roundBox, cylinder, torus, mat, paletteMat,
    boltCircle, addOccluder, markPart, makeBeacon, anchors, occluders, wireMats, paletteMats,
    statusMats, beaconPosition: new THREE.Vector3(),
  };
  return ctx;
}
