import * as THREE from 'three';

/* ══════════════════════════════════════════════════════════
   Pump PX1 — cast centrifugal volute pump
   Illustrative, monochrome geometry only. This builder supplies no
   telemetry values and no motion logic; shaft spin is owned by the
   caller and is illustrative, not a measured speed or running state.
   The single status beacon is mounted on the bearing pedestal and is
   coloured by the caller from overall measured condition only.
   Axes: Y up, floor y = -1.5, shaft axis along +X at y = AXIS_Y.
   ══════════════════════════════════════════════════════════ */

const AXIS_Y = -0.10;
const BASE_TOP = -1.26;
const VOLUTE_X = -1.05;
const OUTLET_Z = -0.17;
const GUARD_X = 1.24;
const GUARD_RADIUS = 0.415;
const GUARD_LENGTH = 0.88;

function extrudeCentered(shape, thickness, bevel, curveSegments = 12) {
  const depth = Math.max(0.01, thickness - bevel * 2);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    steps: 1,
    curveSegments,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/* Annular solid of revolution built as a shallow extrusion with a hole.
   Local Z is the axis; callers rotate the mesh to align it with X or Y.
   Final outer radius = outer, final bore radius = inner, final thickness = thickness. */
function ringGeometry(inner, outer, thickness, bevel = 0.012, curveSegments = 52) {
  const b = Math.min(bevel, thickness * 0.3, (outer - inner) * 0.2);
  const depth = Math.max(0.004, thickness - 2 * b);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer - b, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner + b, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    steps: 1,
    curveSegments,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/* Swept cast volute silhouette in the local X–Y plane. Local X maps to
   world -Z and local Y to world +Y after the mesh is rotated by +90° on Y.
   The radius grows around the casing toward the discharge throat so the
   profile reads as a volute, not a plain cylinder or disc. */
function voluteOutline(scale = 1) {
  const steps = 78;
  const aStart = THREE.MathUtils.degToRad(66);
  const sweep = THREE.MathUtils.degToRad(330);
  const rStart = 0.88;
  const rEnd = 0.63;
  const points = [];
  const push = (x, y) => points.push([x * scale, y * scale]);
  const lineTo = (x, y) => push(x, y);
  const quadTo = (from, control, to, segments = 7) => {
    for (let i = 1; i <= segments; i += 1) {
      const t = i / segments;
      const u = 1 - t;
      push(
        u * u * from[0] + 2 * u * t * control[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * control[1] + t * t * to[1]
      );
    }
  };

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = aStart - sweep * t;
    const radius = rStart + (rEnd - rStart) * t;
    push(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }

  /* Blend the spiral into the radial discharge throat. */
  const spiralEnd = points[points.length - 1].map((v) => v / scale);
  quadTo(spiralEnd, [-0.13, 0.73], [-0.102, 0.86]);
  lineTo(-0.102, 1.02);
  quadTo([-0.102, 1.02], [-0.102, 1.07], [-0.052, 1.07]);
  lineTo(0.39, 1.07);
  quadTo([0.39, 1.07], [0.44, 1.07], [0.44, 1.02]);
  lineTo(0.405, 0.86);
  quadTo([0.405, 0.86], [0.392, 0.825], [0.358, 0.804], 6);

  /* The last sampled point coincides with the first spiral point; drop it. */
  points.pop();
  return points;
}

function shapeFromOutline(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  return shape;
}

function voluteShape(scale = 1) {
  return shapeFromOutline(voluteOutline(scale));
}

/* Raised cast seam following the volute contour around the casing waist. */
function voluteSeamShape() {
  const outer = voluteOutline(1.032);
  const inner = voluteOutline(0.955).reverse();
  const shape = shapeFromOutline(outer);
  const hole = new THREE.Path();
  hole.moveTo(inner[0][0], inner[0][1]);
  for (let i = 1; i < inner.length; i += 1) hole.lineTo(inner[i][0], inner[i][1]);
  hole.closePath();
  shape.holes.push(hole);
  return shape;
}

export function buildPump(ctx) {
  const {
    root, rotor, add, box, roundBox, cylinder, torus,
    mat, paletteMat, boltCircle, addOccluder, markPart, makeBeacon,
  } = ctx;

  /* Rotor spins about its local X axis. Its origin sits on the real
     shaft centreline so every rotating child turns true. */
  if (rotor.parent !== root) root.add(rotor);
  rotor.position.set(0, AXIS_Y, 0);
  rotor.rotation.set(0, 0, 0);

  /* ── Monochrome materials (neutral greys only) ── */
  const castMat = paletteMat('#4b4b4b', '#8f8f8f', { roughness: 0.58, metalness: 0.34 });
  const castDark = paletteMat('#393939', '#787878', { roughness: 0.66, metalness: 0.3 });
  const machinedMat = paletteMat('#6f6f6f', '#a6a6a6', { roughness: 0.34, metalness: 0.72 });
  const steelMat = paletteMat('#888888', '#b9b9b9', { roughness: 0.27, metalness: 0.86 });
  const hubMat = paletteMat('#4d4d4d', '#7c7c7c', { roughness: 0.42, metalness: 0.64 });
  const baseMat = paletteMat('#272727', '#7c7c7c', { roughness: 0.86, metalness: 0.2 });
  const guardMat = paletteMat('#404040', '#7e7e7e', {
    roughness: 0.52, metalness: 0.46, side: THREE.DoubleSide,
  });
  const boltMat = paletteMat('#8e8e8e', '#a9a9a9', { roughness: 0.32, metalness: 0.84 });
  const deepMat = mat({
    color: '#191919', roughness: 0.92, metalness: 0.08, side: THREE.DoubleSide,
  });
  const rubberMat = mat({ color: '#262626', roughness: 0.88, metalness: 0.08 });
  const keyMat = mat({ color: '#202020', roughness: 0.5, metalness: 0.45 });
  const markMat = mat({ color: '#e6e6e6', roughness: 0.55, metalness: 0.12 });

  /* ── Shared fastener geometry / anchor helper ── */
  const anchorHexGeo = cylinder(0.058, 0.058, 0.13, 6);
  const anchorWasherGeo = cylinder(0.095, 0.095, 0.028, 16);
  const anchorAt = (x, z, topY) => {
    add(root, anchorWasherGeo, boltMat, x, topY + 0.014, z, false);
    add(root, anchorHexGeo, boltMat, x, topY + 0.085, z, false);
  };

  /* ══════════════════════════════════════════════════════════
     BASE — rounded skid plate on the floor plane
     ══════════════════════════════════════════════════════════ */
  const base = add(root, roundBox(4.4, 0.24, 1.42, 0.07), baseMat, -0.25, -1.38, 0);
  base.receiveShadow = true;

  /* Corner hold-down bolts keep the skid fastened at both ends. */
  [-2.27, 1.77].forEach((x) => {
    [-0.56, 0.56].forEach((z) => anchorAt(x, z, BASE_TOP));
  });

  /* ══════════════════════════════════════════════════════════
     VOLUTE — non-circular cast spiral casing with bolted front cover
     ══════════════════════════════════════════════════════════ */
  const volute = add(
    root,
    extrudeCentered(voluteShape(), 0.86, 0.04, 8),
    castMat,
    VOLUTE_X,
    AXIS_Y,
    0
  );
  volute.rotation.y = Math.PI / 2; /* extrusion axis (local Z) → world X */
  volute.receiveShadow = true;

  /* Machined front cover boss on the +X face of the casing; its bolt
     circle sits outside the stuffing box so every head stays visible. */
  const coverBoss = add(root, cylinder(0.46, 0.42, 0.08, 36), machinedMat, -0.60, AXIS_Y, 0);
  coverBoss.rotation.z = Math.PI / 2;
  boltCircle(root, -0.58, AXIS_Y, 0, 0.39, 8, 'x');

  /* Cast stiffening ribs radiating from the cover boss across the front face. */
  const ribGeo = roundBox(0.075, 0.25, 0.08, 0.022);
  [-20, 135, 205, 320].forEach((deg) => {
    const a = THREE.MathUtils.degToRad(deg);
    const r = 0.505;
    const rib = add(
      root,
      ribGeo,
      castMat,
      -0.605,
      AXIS_Y + Math.cos(a) * r,
      Math.sin(a) * r
    );
    rib.rotation.x = a;
  });

  /* Two cast feet under the casing, each with a pad and anchor pair. */
  const footBodyGeo = roundBox(0.34, 0.52, 0.72, 0.055);
  const footPadGeo = roundBox(0.48, 0.09, 0.96, 0.035);
  [-1.34, -0.78].forEach((x) => {
    const foot = add(root, footBodyGeo, castMat, x, -1.01, 0); /* top -0.75, into casing */
    foot.receiveShadow = true;
    const pad = add(root, footPadGeo, castDark, x, -1.215, 0); /* sits on base, top -1.17 */
    pad.receiveShadow = true;
    anchorAt(x, -0.34, -1.17);
    anchorAt(x, 0.34, -1.17);
  });

  /* ══════════════════════════════════════════════════════════
     INLET — hollow axial suction nozzle, raised-face flange, bolts
     ══════════════════════════════════════════════════════════ */
  const inletHub = add(root, ringGeometry(0.295, 0.445, 0.12, 0.018, 56), castDark, -1.43, AXIS_Y, 0);
  inletHub.rotation.y = Math.PI / 2;

  const inletPipe = add(root, ringGeometry(0.255, 0.305, 1.10, 0.014, 56), castMat, -1.95, AXIS_Y, 0);
  inletPipe.rotation.y = Math.PI / 2;
  inletPipe.receiveShadow = true;

  /* Deep dark backing makes the bore read as an open pipe, not a solid cap. */
  const inletBore = add(root, new THREE.CircleGeometry(0.262, 36), deepMat, -1.76, AXIS_Y, 0, false);
  inletBore.rotation.y = -Math.PI / 2;

  const inletRingGeo = torus(0.305, 0.027, 8, 36);
  [-2.16, -1.68].forEach((x) => {
    const rib = add(root, inletRingGeo, castDark, x, AXIS_Y, 0);
    rib.rotation.y = Math.PI / 2;
  });

  const inletFlange = add(root, ringGeometry(0.255, 0.54, 0.135, 0.016, 56), machinedMat, -2.535, AXIS_Y, 0);
  inletFlange.rotation.y = Math.PI / 2;
  inletFlange.receiveShadow = true;

  const inletFace = add(root, ringGeometry(0.255, 0.36, 0.036, 0.007, 56), machinedMat, -2.62, AXIS_Y, 0);
  inletFace.rotation.y = Math.PI / 2;
  boltCircle(root, -2.62, AXIS_Y, 0, 0.44, 8, 'x');

  /* ══════════════════════════════════════════════════════════
     OUTLET — radial discharge neck and bolted top flange
     ══════════════════════════════════════════════════════════ */
  const outletCollar = add(root, cylinder(0.29, 0.31, 0.14, 32), castDark, VOLUTE_X, 0.93, OUTLET_Z);
  outletCollar.receiveShadow = true;

  const outletNeck = add(root, cylinder(0.255, 0.255, 0.52, 32), castMat, VOLUTE_X, 1.11, OUTLET_Z);
  outletNeck.receiveShadow = true;

  const outletFlange = add(
    root,
    ringGeometry(0.19, 0.43, 0.13, 0.016, 56),
    machinedMat,
    VOLUTE_X,
    1.39,
    OUTLET_Z
  );
  outletFlange.rotation.x = -Math.PI / 2;
  outletFlange.receiveShadow = true;

  const outletFace = add(
    root,
    ringGeometry(0.19, 0.29, 0.036, 0.007, 56),
    machinedMat,
    VOLUTE_X,
    1.472,
    OUTLET_Z
  );
  outletFace.rotation.x = -Math.PI / 2;

  const outletBore = add(
    root,
    new THREE.CircleGeometry(0.195, 36),
    deepMat,
    VOLUTE_X,
    1.40,
    OUTLET_Z,
    false
  );
  outletBore.rotation.x = -Math.PI / 2; /* dark recess faces +Y */
  boltCircle(root, VOLUTE_X, 1.455, OUTLET_Z, 0.35, 8, 'y');

  /* ══════════════════════════════════════════════════════════
     BEARING — stuffing box, finned bearing frame, cast pedestal
     ══════════════════════════════════════════════════════════ */
  const sealBox = add(root, cylinder(0.32, 0.275, 0.56, 30), castMat, -0.37, AXIS_Y, 0);
  sealBox.rotation.z = Math.PI / 2; /* larger end against the casing */
  sealBox.receiveShadow = true;

  const gland = add(root, cylinder(0.305, 0.305, 0.06, 30), machinedMat, -0.095, AXIS_Y, 0);
  gland.rotation.z = Math.PI / 2;
  boltCircle(root, -0.105, AXIS_Y, 0, 0.26, 4, 'x');

  const barrel = add(root, cylinder(0.285, 0.23, 0.90, 32), castMat, 0.385, AXIS_Y, 0);
  barrel.rotation.z = Math.PI / 2;
  barrel.receiveShadow = true;

  /* Cast cooling ribs taper with the barrel diameter. */
  [0.03, 0.17, 0.31, 0.45, 0.59, 0.72].forEach((x) => {
    const barrelRadius = 0.285 - ((x + 0.065) / 0.90) * 0.055;
    const rib = add(root, torus(barrelRadius + 0.014, 0.026, 8, 32), castDark, x, AXIS_Y, 0);
    rib.rotation.y = Math.PI / 2;
  });

  const endCap = add(root, cylinder(0.228, 0.198, 0.085, 30), machinedMat, 0.865, AXIS_Y, 0);
  endCap.rotation.z = Math.PI / 2;
  boltCircle(root, 0.88, AXIS_Y, 0, 0.16, 4, 'x');

  /* Oiler cup on top of the bearing frame. */
  const barrelTopAtOiler = AXIS_Y + 0.269;
  const oilerStem = add(root, cylinder(0.042, 0.05, 0.13, 14), castDark, 0.20, barrelTopAtOiler + 0.055, 0);
  oilerStem.castShadow = false;
  add(root, cylinder(0.08, 0.07, 0.11, 18), machinedMat, 0.20, barrelTopAtOiler + 0.175, 0);
  add(root, cylinder(0.04, 0.045, 0.035, 14), boltMat, 0.20, barrelTopAtOiler + 0.248, 0, false);

  /* Oil-level sight plug on the front of the barrel (+Z). */
  const sightBody = add(root, cylinder(0.066, 0.074, 0.045, 18), machinedMat, 0.28, AXIS_Y, 0.264, false);
  sightBody.rotation.x = Math.PI / 2;
  add(root, new THREE.CircleGeometry(0.038, 20), deepMat, 0.28, AXIS_Y, 0.289, false);

  /* Tapered cast pedestal extruded through Z, sitting on its foot pad. */
  const pedestalShape = new THREE.Shape();
  pedestalShape.moveTo(-0.03, BASE_TOP);
  pedestalShape.lineTo(0.67, BASE_TOP);
  pedestalShape.lineTo(0.59, -0.86);
  pedestalShape.lineTo(0.51, -0.34);
  pedestalShape.lineTo(0.13, -0.34);
  pedestalShape.lineTo(0.05, -0.86);
  pedestalShape.closePath();
  const pedestal = add(root, extrudeCentered(pedestalShape, 0.42, 0.035, 6), castMat, 0, 0, 0);
  pedestal.receiveShadow = true;

  const pedestalPad = add(root, roundBox(0.8, 0.09, 0.9, 0.035), castDark, 0.32, -1.215, 0);
  pedestalPad.receiveShadow = true;
  [0.08, 0.56].forEach((x) => {
    anchorAt(x, -0.34, -1.17);
    anchorAt(x, 0.34, -1.17);
  });

  /* ══════════════════════════════════════════════════════════
     ROTOR — shaft, exposed flexible coupling, rotation marks
     All children are in rotor-local coordinates (y = z = 0 is the axis).
     ══════════════════════════════════════════════════════════ */
  const shaft = add(rotor, cylinder(0.112, 0.112, 2.76, 28), steelMat, 0.42, 0, 0);
  shaft.rotation.z = Math.PI / 2;
  const shaftTip = add(rotor, cylinder(0.112, 0.086, 0.10, 28), steelMat, 1.845, 0, 0);
  shaftTip.rotation.z = Math.PI / 2;

  /* Coupling hubs, elastomer element and separator plates. */
  const couplingHubGeo = cylinder(0.205, 0.205, 0.18, 28);
  const pumpHub = add(rotor, couplingHubGeo, hubMat, 1.02, 0, 0);
  pumpHub.rotation.z = Math.PI / 2;
  const motorHub = add(rotor, couplingHubGeo, hubMat, 1.46, 0, 0);
  motorHub.rotation.z = Math.PI / 2;

  const flexElement = add(rotor, cylinder(0.272, 0.272, 0.25, 28), rubberMat, GUARD_X, 0, 0);
  flexElement.rotation.z = Math.PI / 2;

  const separatorGeo = cylinder(0.284, 0.284, 0.035, 28);
  [1.135, 1.345].forEach((x) => {
    const plate = add(rotor, separatorGeo, machinedMat, x, 0, 0);
    plate.rotation.z = Math.PI / 2;
  });

  boltCircle(rotor, 0.955, 0, 0, 0.145, 6, 'x');
  boltCircle(rotor, 1.525, 0, 0, 0.145, 6, 'x');

  /* Light paint strips and the keyway orbit with the rotor so spin is
     visible without implying measured speed or direction. */
  add(rotor, box(0.14, 0.026, 0.085), markMat, 1.02, 0.219, 0, false);
  add(rotor, box(0.14, 0.026, 0.085), markMat, 1.46, 0.219, 0, false);
  add(rotor, box(0.055, 0.03, 0.12), markMat, GUARD_X, 0.287, 0, false);
  add(rotor, box(0.20, 0.038, 0.072), keyMat, 1.735, 0.131, 0, false);

  /* ══════════════════════════════════════════════════════════
     CUTAWAY COUPLING GUARD — rear half-shell fixed to the base
     Only the -Z half is enclosed, leaving the +Z side open for inspection.
     ══════════════════════════════════════════════════════════ */
  /* CylinderGeometry theta π/2…3π/2 sweeps local Z ≤ 0; rotation about Z
     aligns its height with X while preserving the open +Z side. */
  const guardGeo = new THREE.CylinderGeometry(
    GUARD_RADIUS,
    GUARD_RADIUS,
    GUARD_LENGTH,
    32,
    1,
    true,
    Math.PI / 2,
    Math.PI
  );
  const guardShell = add(root, guardGeo, guardMat, GUARD_X, AXIS_Y, 0);
  guardShell.rotation.z = Math.PI / 2;

  /* Machined edge rails along both cut edges of the half-shell. */
  const guardRailGeo = roundBox(0.88, 0.045, 0.055, 0.015);
  add(root, guardRailGeo, machinedMat, GUARD_X, AXIS_Y + 0.397, 0.012);
  add(root, guardRailGeo, machinedMat, GUARD_X, AXIS_Y - 0.397, 0.012);

  /* Rear half hoops at both guard ends. */
  const halfHoopGeo = new THREE.TorusGeometry(GUARD_RADIUS + 0.004, 0.026, 8, 30, Math.PI);
  [GUARD_X - GUARD_LENGTH / 2, GUARD_X + GUARD_LENGTH / 2].forEach((x) => {
    const hoop = add(root, halfHoopGeo, castDark, x, AXIS_Y, 0);
    hoop.rotation.set(0, Math.PI / 2, -Math.PI / 2);
  });

  /* Two guard stanchions from the base to the back underside of the shell. */
  const postGeo = roundBox(0.075, 0.9, 0.075, 0.022);
  const postPadGeo = roundBox(0.16, 0.055, 0.26, 0.025);
  const postSaddleGeo = roundBox(0.15, 0.06, 0.2, 0.022);
  [0.90, 1.58].forEach((x) => {
    const pad = add(root, postPadGeo, castDark, x, -1.2325, -0.34);
    pad.receiveShadow = true;
    add(root, postGeo, castDark, x, -0.76, -0.34);
    add(root, postSaddleGeo, machinedMat, x, -0.33, -0.33);
  });

  /* ══════════════════════════════════════════════════════════
     EXTERIOR CONDITION BEACON — single pod on the pedestal front
     ══════════════════════════════════════════════════════════ */
  makeBeacon(root, 0.32, -0.72, 0.246, 0, 0.08, 1);

  /* ══════════════════════════════════════════════════════════
     OCCLUDERS — tight root-local Box3 proxies for label checks
     ══════════════════════════════════════════════════════════ */
  addOccluder(-0.25, -1.38, 0, 4.36, 0.24, 1.38);        /* baseplate */
  addOccluder(VOLUTE_X, -0.18, 0, 0.88, 1.62, 1.44);     /* volute casing and feet */
  addOccluder(-2.04, AXIS_Y, 0, 1.06, 0.72, 0.72);       /* suction inlet nozzle */
  addOccluder(VOLUTE_X, 1.06, OUTLET_Z, 0.66, 0.76, 0.66); /* discharge outlet neck */
  addOccluder(0.22, -0.585, 0, 1.28, 1.33, 0.40);        /* bearing frame and pedestal */
  addOccluder(GUARD_X, -0.22, -0.16, 0.88, 0.76, 0.48);  /* coupling and rear guard */

  /* ══════════════════════════════════════════════════════════
     PART ANCHORS — exactly the six registered components
     ══════════════════════════════════════════════════════════ */
  markPart('volute', [-0.54, AXIS_Y + 0.30, 0.29], [1, 0.12, 0.32]);
  markPart('inlet', [-2.66, AXIS_Y + 0.20, 0.35], [-1, 0.2, 0.45]);
  markPart('outlet', [VOLUTE_X, 1.505, OUTLET_Z], [0, 1, 0]);
  markPart('bearing', [0.42, AXIS_Y + 0.22, 0.23], [0, 0.62, 0.78]);
  markPart('coupling', [GUARD_X, AXIS_Y + 0.31, 0.20], [0, 0.65, 0.76]);
  markPart('base', [1.38, -1.225, 0.73], [0, 0.25, 0.97]);
}

export default buildPump;
