import { CurvePath, LineCurve3, QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';

/*
 * Compressor CX2 — illustrative twin-stage reciprocating model.
 * Rotor motion is illustrative only: it is not a measured speed or
 * running-state signal. The single exterior beacon reflects overall
 * condition only and does not locate a fault to a component.
 * Geometry is indicative, not CAD-accurate. Floor is y=-1.5, Y-up.
 */
export function buildCompressor(ctx) {
  const {
    root, rotor, add, repeat, box, roundBox, cylinder, torus,
    mat, paletteMat, boltCircle, addOccluder, markPart, makeBeacon,
  } = ctx;

  /* Crankshaft axis (root coords). The rotor is placed on this axis
     and every rotating part is centred on its local X axis, so the
     shaft spins true instead of orbiting. */
  const CRANK_Y = -0.35;
  rotor.position.set(0, CRANK_Y, 0);

  const HEAD1_X = -0.55; /* stage 1 (LP): larger barrel */
  const HEAD2_X = 0.82; /* stage 2 (HP): smaller barrel */
  const STUB_Y = 1.18; /* head front-outlet height */
  const FLYWHEEL_X = -2.02;

  /* ── Materials: rough castings vs bright machined steel ── */
  const castDark = paletteMat('#383838', '#5d5d5d', { roughness: 0.62, metalness: 0.35 });
  const castMid = paletteMat('#484848', '#747474', { roughness: 0.58, metalness: 0.4 });
  const castHead1 = paletteMat('#4c4c4c', '#787878', { roughness: 0.58, metalness: 0.4 });
  const castHead2 = paletteMat('#565656', '#848484', { roughness: 0.55, metalness: 0.42 });
  const head1Plate = paletteMat('#5a5a5a', '#8b8b8b', { roughness: 0.44, metalness: 0.55 });
  const head2Plate = paletteMat('#686868', '#9c9c9c', { roughness: 0.42, metalness: 0.55 });
  const coverMat = paletteMat('#555555', '#838383', { roughness: 0.48, metalness: 0.5 });
  const darkMachined = paletteMat('#2e2e2e', '#555555', { roughness: 0.4, metalness: 0.7 });
  const baseCast = paletteMat('#232323', '#7d7d7d', { roughness: 0.9, metalness: 0.15 });
  const machined = mat({ color: '#b4b4b4', metalness: 0.9, roughness: 0.27 });
  const pipeSteel = mat({ color: '#9c9c9c', metalness: 0.85, roughness: 0.34 });
  const boltSteel = mat({ color: '#818181', metalness: 0.85, roughness: 0.35 });
  const keywayDark = mat({ color: '#2b2b2b', metalness: 0.5, roughness: 0.5 });
  const paintMark = mat({ color: '#ececec', metalness: 0.15, roughness: 0.55 });
  const glassDark = mat({ color: '#171717', metalness: 0.3, roughness: 0.25 });
  const gaugeFaceMat = mat({ color: '#dcdcdc', metalness: 0.05, roughness: 0.45 });
  const lineMat = mat({ color: '#2a2a2a', metalness: 0.4, roughness: 0.5 });

  /* ── Small helpers (axis-aligned tubes; cached ctx geometry) ── */
  const tubeX = (parent, material, x, y, z, length, radius, segments = 18) => {
    const mesh = add(parent, cylinder(radius, radius, length, segments), material, x, y, z);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  const tubeZ = (parent, material, x, y, z, length, radius, segments = 18) => {
    const mesh = add(parent, cylinder(radius, radius, length, segments), material, x, y, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  };
  const finRings = (x, heights, radius, tubeRadius, material) => {
    repeat(root, torus(radius, tubeRadius, 8, 36), material, heights.length, (transform, index) => {
      transform.position.set(x, heights[index], 0);
      transform.rotation.x = Math.PI / 2;
    }, true);
  };
  const bentPipe = (points, bend, radius = 0.075) => {
    const [start, ...corners] = points.map(point => new Vector3(...point));
    const end = corners.pop();
    const path = new CurvePath();
    let previous = start;
    for (const [index, corner] of corners.entries()) {
      const next = corners[index + 1] ?? end;
      const entry = corner.clone().lerp(previous, bend / corner.distanceTo(previous));
      const exit = corner.clone().lerp(next, bend / corner.distanceTo(next));
      path.add(new LineCurve3(previous, entry));
      path.add(new QuadraticBezierCurve3(entry, corner, exit));
      previous = exit;
    }
    path.add(new LineCurve3(previous, end));
    add(root, new TubeGeometry(path, 48, radius, 12, false), pipeSteel);
  };
  const hexBoltY = (x, y, z, r = 0.045, h = 0.12) =>
    add(root, cylinder(r, r, h, 6), boltSteel, x, y, z, false);

  /* ══════════ Mounting skid (registered: base) ══════════ */
  /* Bottom face sits exactly on the floor (y=-1.5). */
  add(root, roundBox(4.4, 0.26, 2.15, 0.05), baseCast, 0.3, -1.37, 0).receiveShadow = true;
  [-0.62, 0.62].forEach((z) => {
    add(root, box(4.0, 0.1, 0.2), castDark, 0.3, -1.19, z, false);
  });
  [-0.7, 1.1].forEach((x) => {
    [-0.52, 0.52].forEach((z) => {
      add(root, box(0.6, 0.24, 0.52), castDark, x, -1.12, z, false);
    });
  });
  [-1.65, 2.25].forEach((x) => {
    [-0.88, 0.88].forEach((z) => {
      add(root, cylinder(0.1, 0.1, 0.035, 20), machined, x, -1.2225, z, false);
      add(root, cylinder(0.05, 0.05, 0.15, 6), boltSteel, x, -1.15, z, false);
    });
  });
  /* Forklift-pocket recesses on the skid front face. */
  [-1.0, 1.5].forEach((x) => {
    add(root, box(0.55, 0.11, 0.05), keywayDark, x, -1.37, 1.06, false);
  });

  /* ══════════ Crankcase (registered: crankcase) ══════════ */
  add(root, roundBox(2.7, 1.18, 1.55, 0.1), castDark, 0.18, -0.63, 0);
  add(root, box(2.74, 0.06, 1.59), darkMachined, 0.18, -0.55, 0, false); /* split seam */
  add(root, roundBox(2.86, 0.16, 1.68, 0.05), castMid, 0.18, 0.02, 0); /* top deck */
  /* Deck hold-down bolts (rear-left corner is the oil filler). */
  [[-1.12, 0.7], [0.18, 0.7], [1.48, 0.7], [0.18, -0.7], [1.48, -0.7]].forEach(([x, z]) => {
    hexBoltY(x, 0.12, z);
  });

  /* Bolted front inspection cover. */
  add(root, roundBox(1.3, 0.72, 0.07, 0.03), coverMat, 0.18, -0.62, 0.79);
  boltCircle(root, 0.18, -0.62, 0.845, 0.28, 6, 'z');

  /* Oil sight glass in the cover. */
  const sightBezel = add(root, cylinder(0.11, 0.11, 0.05, 20), darkMachined, 0.62, -0.78, 0.845, false);
  sightBezel.rotation.x = Math.PI / 2;
  const sightGlass = add(root, cylinder(0.075, 0.075, 0.025, 20), glassDark, 0.62, -0.78, 0.868, false);
  sightGlass.rotation.x = Math.PI / 2;

  /* Riveted nameplate with etched lines, left of the cover. */
  add(root, box(0.56, 0.34, 0.03), machined, -0.82, -0.55, 0.79, false);
  [-0.46, -0.55, -0.64].forEach((y) => {
    add(root, box(0.34, 0.025, 0.012), lineMat, -0.84, y, 0.812, false);
  });
  [[-1.06, -0.4], [-0.58, -0.4], [-1.06, -0.7], [-0.58, -0.7]].forEach(([x, y]) => {
    const rivet = add(root, cylinder(0.02, 0.02, 0.04, 8), boltSteel, x, y, 0.805, false);
    rivet.rotation.x = Math.PI / 2;
  });

  /* Oil filler cap on the rear-left deck corner. */
  add(root, cylinder(0.07, 0.08, 0.14, 16), castMid, -1.1, 0.17, -0.6, false);
  add(root, cylinder(0.105, 0.105, 0.09, 18), darkMachined, -1.1, 0.27, -0.6, false);
  add(root, cylinder(0.06, 0.06, 0.035, 6), boltSteel, -1.1, 0.33, -0.6, false);

  /* Lifting eye on the rear deck edge, between the barrels. */
  add(root, cylinder(0.035, 0.045, 0.14, 10), darkMachined, 0.18, 0.16, -0.52, false);
  add(root, torus(0.1, 0.028, 8, 20), darkMachined, 0.18, 0.31, -0.52, false);

  /* Drain plug, low on the front face. */
  const drainPlug = add(root, cylinder(0.055, 0.055, 0.1, 6), boltSteel, 0.95, -1.08, 0.79, false);
  drainPlug.rotation.x = Math.PI / 2;

  /* Main bearing housings on both crankcase ends, centred on CRANK_Y. */
  tubeX(root, castDark, -1.22, CRANK_Y, 0, 0.3, 0.34, 24);
  tubeX(root, darkMachined, -1.39, CRANK_Y, 0, 0.09, 0.27, 24);
  boltCircle(root, -1.41, CRANK_Y, 0, 0.2, 6, 'x');
  tubeX(root, castDark, 1.58, CRANK_Y, 0, 0.3, 0.34, 24);
  tubeX(root, darkMachined, 1.75, CRANK_Y, 0, 0.09, 0.27, 24);
  boltCircle(root, 1.77, CRANK_Y, 0, 0.2, 6, 'x');

  /* Beacon mounting post on the front-right deck corner. */
  add(root, cylinder(0.09, 0.1, 0.045, 16), darkMachined, 1.38, 0.08, 0.55, false);
  add(root, cylinder(0.04, 0.05, 0.22, 12), darkMachined, 1.38, 0.17, 0.55, false);

  /* ══════════ Cylinder head 1 — LP stage (registered: head-1) ══════════ */
  add(root, cylinder(0.6, 0.62, 0.14, 28), castHead1, HEAD1_X, 0.17, 0);
  boltCircle(root, HEAD1_X, 0.17, 0, 0.54, 6, 'y'); /* barrel flange studs */
  add(root, cylinder(0.48, 0.52, 1.02, 28), castHead1, HEAD1_X, 0.6, 0);
  finRings(HEAD1_X, [0.3, 0.5, 0.7, 0.9, 1.02], 0.53, 0.052, castHead1);
  add(root, roundBox(1.18, 0.28, 1.06, 0.07), head1Plate, HEAD1_X, 1.24, 0);
  add(root, cylinder(0.45, 0.45, 0.07, 28), head1Plate, HEAD1_X, 1.415, 0, false);
  add(root, cylinder(0.36, 0.43, 0.18, 28), head1Plate, HEAD1_X, 1.47, 0);
  add(root, cylinder(0.28, 0.34, 0.12, 24), head1Plate, HEAD1_X, 1.62, 0);
  add(root, cylinder(0.15, 0.18, 0.09, 20), darkMachined, HEAD1_X, 1.72, 0, false);
  add(root, cylinder(0.065, 0.065, 0.08, 6), boltSteel, HEAD1_X, 1.79, 0, false);
  boltCircle(root, HEAD1_X, 1.4, 0, 0.5, 6, 'y'); /* head bolts */
  /* Front outlet boss + flange, feeding the intercooler loop. */
  tubeZ(root, head1Plate, HEAD1_X, STUB_Y, 0.6, 0.24, 0.15, 20);
  tubeZ(root, darkMachined, HEAD1_X, STUB_Y, 0.73, 0.06, 0.19, 24);
  /* Suction inlet from the left, with a bolted flange. */
  tubeX(root, head1Plate, -1.22, 1.24, 0, 0.24, 0.16, 20);
  tubeX(root, pipeSteel, -1.62, 1.24, 0, 0.72, 0.09, 20);
  tubeX(root, darkMachined, -1.99, 1.24, 0, 0.07, 0.17, 24);
  tubeX(root, glassDark, -2.03, 1.24, 0, 0.02, 0.09, 20);
  boltCircle(root, -2.05, 1.24, 0, 0.125, 6, 'x');

  /* ══════════ Cylinder head 2 — HP stage (registered: head-2) ══════════ */
  /* Distinct from head 1: smaller bore, fewer ring fins plus
     vertical cooling ribs, and a smaller stepped cap. */
  add(root, cylinder(0.47, 0.49, 0.14, 24), castHead2, HEAD2_X, 0.17, 0);
  boltCircle(root, HEAD2_X, 0.17, 0, 0.42, 6, 'y'); /* barrel flange studs */
  add(root, cylinder(0.36, 0.4, 0.94, 24), castHead2, HEAD2_X, 0.57, 0);
  finRings(HEAD2_X, [0.32, 0.52, 0.72, 0.92], 0.41, 0.045, castHead2);
  repeat(root, box(0.055, 0.7, 0.12), castHead2, 10, (transform, i) => {
    const a = (i / 10) * Math.PI * 2;
    transform.position.set(HEAD2_X + Math.cos(a) * 0.42, 0.57, Math.sin(a) * 0.42);
    transform.rotation.y = Math.PI / 2 - a;
  }, true);
  add(root, roundBox(0.9, 0.26, 0.84, 0.06), head2Plate, HEAD2_X, 1.13, 0);
  add(root, cylinder(0.34, 0.34, 0.06, 24), head2Plate, HEAD2_X, 1.29, 0, false);
  add(root, cylinder(0.24, 0.3, 0.16, 24), head2Plate, HEAD2_X, 1.4, 0);
  add(root, cylinder(0.13, 0.16, 0.08, 18), darkMachined, HEAD2_X, 1.52, 0, false);
  add(root, cylinder(0.055, 0.055, 0.07, 6), boltSteel, HEAD2_X, 1.58, 0, false);
  boltCircle(root, HEAD2_X, 1.28, 0, 0.365, 6, 'y'); /* head bolts */
  /* Front inlet boss + flange, fed from the intercooler loop. */
  tubeZ(root, head2Plate, HEAD2_X, STUB_Y, 0.5, 0.22, 0.135, 20);
  tubeZ(root, darkMachined, HEAD2_X, STUB_Y, 0.63, 0.06, 0.17, 24);
  /* Discharge outlet to the right. */
  tubeX(root, head2Plate, 1.32, 1.13, 0, 0.22, 0.14, 20);

  /* ══════════ Intercooler (registered: intercooler) ══════════
     Finned tube bank across the front, linking the two heads. */
  [HEAD1_X, HEAD2_X].forEach((x) => {
    add(root, roundBox(0.24, 0.78, 0.32, 0.05), castMid, x, 0.62, 0.95);
    add(root, cylinder(0.09, 0.09, 0.06, 16), darkMachined, x, 1.04, 0.95, false);
    add(root, cylinder(0.09, 0.09, 0.06, 16), darkMachined, x, 0.2, 0.95, false);
    /* Support arm tying the bank back to the deck edge. */
    add(root, box(0.11, 0.12, 0.46), castDark, x, 0.14, 0.85);
  });
  add(root, box(1.66, 0.07, 0.34), castMid, 0.135, 1.03, 0.95, false); /* top rail */
  add(root, box(1.66, 0.07, 0.34), castMid, 0.135, 0.21, 0.95, false); /* bottom rail */
  [0.48, 0.62, 0.76].forEach((y) => {
    tubeX(root, pipeSteel, 0.135, y, 0.95, 1.3, 0.06, 16); /* core tubes */
  });
  repeat(root, box(0.045, 0.54, 0.32), castMid, 10, (transform, i) => {
    transform.position.set(-0.38 + i * 0.115, 0.62, 0.95);
  });
  /* Drain cock on the right end tank. */
  const drainCock = add(root, cylinder(0.035, 0.035, 0.14, 10), pipeSteel, HEAD2_X, 0.28, 1.14, false);
  drainCock.rotation.x = Math.PI / 2;
  add(root, box(0.16, 0.035, 0.035), darkMachined, HEAD2_X, 0.28, 1.22, false);

  /* The inlet and outlet turn into opposite tanks, routing flow through the fin bank. */
  bentPipe([[HEAD1_X, STUB_Y, 0.71], [HEAD1_X, STUB_Y, 0.95], [HEAD1_X, 1.03, 0.95]], 0.1);
  bentPipe([[HEAD2_X, STUB_Y, 0.62], [HEAD2_X, STUB_Y, 0.95], [HEAD2_X, 1.03, 0.95]], 0.1);

  /* Pressure gauge and relief valve on the discharge run. */
  add(root, cylinder(0.03, 0.03, 0.3, 10), pipeSteel, 1.8, 1.29, 0, false);
  tubeZ(root, darkMachined, 1.8, 1.57, 0.02, 0.09, 0.17, 24);
  tubeZ(root, gaugeFaceMat, 1.8, 1.57, 0.074, 0.02, 0.135, 24);
  const needle = add(root, box(0.025, 0.11, 0.012), lineMat, 1.82, 1.6, 0.088, false);
  needle.rotation.z = -0.7;
  tubeZ(root, darkMachined, 1.8, 1.57, 0.093, 0.02, 0.028, 10);
  add(root, cylinder(0.04, 0.045, 0.14, 12), pipeSteel, 2.04, 1.22, 0, false);
  add(root, cylinder(0.07, 0.07, 0.06, 6), darkMachined, 2.04, 1.32, 0, false);
  tubeZ(root, pipeSteel, 2.04, 1.26, 0.08, 0.14, 0.025, 10);

  /* ── Discharge run: out of head 2, down the right side, and out
        through a bolted flange clear of the shaft stub. ── */
  bentPipe([[1.39, 1.13, 0], [2.28, 1.13, 0], [2.28, -1.13, 0], [2.71, -1.13, 0]], 0.16);
  tubeX(root, darkMachined, 2.71, -1.13, 0, 0.07, 0.16, 24);
  tubeX(root, glassDark, 2.75, -1.13, 0, 0.02, 0.075, 18);
  boltCircle(root, 2.77, -1.13, 0, 0.115, 6, 'x');
  add(root, box(0.26, 0.06, 0.26), castDark, 2.28, -1.21, 0, false); /* pipe support foot */
  add(root, box(0.09, 0.3, 0.09), castDark, 2.28, -1.09, 0, false);

  /* ══════════ Rotor: shaft + flywheel (registered: flywheel) ══════════
     All parts are centred on the local X axis (y=z=0) except surface
     keyway/paint marks, which sit on the shaft radius by design. */
  tubeX(rotor, machined, -0.1, 0, 0, 4.4, 0.13, 20);
  /* Exposed left stub: collar, keyway and paint dab. */
  tubeX(rotor, darkMachined, -1.62, 0, 0, 0.12, 0.2, 20);
  add(rotor, box(0.16, 0.045, 0.09), keywayDark, -1.78, 0.135, 0, false);
  add(rotor, box(0.12, 0.05, 0.1), paintMark, -1.62, 0.2, 0, false);
  /* Exposed right stub: keyway with paint dab. */
  add(rotor, box(0.34, 0.045, 0.09), keywayDark, 1.93, 0.135, 0, false);
  add(rotor, box(0.12, 0.05, 0.1), paintMark, 1.98, 0.15, 0, false);

  /* Spoked flywheel, overhanging the left end of the skid. */
  const rim = add(rotor, torus(0.78, 0.1, 12, 44), darkMachined, FLYWHEEL_X, 0, 0);
  rim.rotation.y = Math.PI / 2;
  [-0.065, 0.065].forEach((dx) => {
    const groove = add(rotor, torus(0.855, 0.028, 8, 44), machined, FLYWHEEL_X + dx, 0, 0, false);
    groove.rotation.y = Math.PI / 2;
  });
  for (let i = 0; i < 3; i++) {
    const spoke = add(rotor, box(0.1, 1.48, 0.09), darkMachined, FLYWHEEL_X, 0, 0, false);
    spoke.rotation.x = (i * Math.PI) / 3;
  }
  tubeX(rotor, darkMachined, FLYWHEEL_X, 0, 0, 0.28, 0.23, 24);
  boltCircle(rotor, FLYWHEEL_X - 0.16, 0, 0, 0.165, 6, 'x'); /* hub bolts */
  tubeX(rotor, machined, FLYWHEEL_X - 0.17, 0, 0, 0.1, 0.13, 20); /* hub cap */
  const centreNut = add(rotor, cylinder(0.055, 0.055, 0.09, 6), boltSteel, FLYWHEEL_X - 0.25, 0, 0, false);
  centreNut.rotation.z = Math.PI / 2;
  /* Paint block on the rim breaks rotational symmetry. */
  add(rotor, box(0.16, 0.2, 0.16), paintMark, FLYWHEEL_X, 0.8, 0, false);

  /* ── Single exterior condition beacon on its deck post ── */
  makeBeacon(root, 1.38, 0.28, 0.57, 0, 0.35, 1);

  /* ── Analytical Box3 occluders for label visibility checks (root-local) ── */
  addOccluder(0.3, -1.37, 0, 4.32, 0.26, 2.08);          /* mounting skid */
  addOccluder(0.18, -0.58, 0, 2.74, 1.28, 1.58);         /* crankcase */
  addOccluder(HEAD1_X, 0.84, 0, 1.12, 1.48, 1.02);       /* LP cylinder head 1 */
  addOccluder(HEAD2_X, 0.76, 0, 0.86, 1.32, 0.82);       /* HP cylinder head 2 */
  addOccluder(0.135, 0.62, 0.95, 1.62, 0.86, 0.34);      /* intercooler bank */
  addOccluder(FLYWHEEL_X, CRANK_Y, 0, 0.24, 1.56, 1.56); /* flywheel */

  /* ── Inspection registrations (exactly these six) ── */
  markPart('head-1', [-0.59, 1.55, 0.6], [-0.2, 0.55, 0.81]);
  markPart('head-2', [0.84, 1.33, 0.54], [0.15, 0.45, 0.88]);
  markPart('intercooler', [0.13, 0.62, 1.2], [0, 0.1, 0.995]);
  markPart('crankcase', [0.18, -1.1, 0.88], [0, -0.15, 0.99]);
  markPart('flywheel', [-2.02, 0.66, 0.22], [-0.3, 0.8, 0.52]);
  markPart('base', [2.09, -1.19, 1.02], [0.2, 0.3, 0.93]);
}
