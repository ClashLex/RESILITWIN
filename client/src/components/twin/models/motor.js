import * as THREE from 'three';

/* Illustrative grayscale induction motor (foot-mounted, TEFC style).
   The shaft axis runs along X at y = 0, z = 0; the drive end faces +X
   and the cooling fan sits in its cowl at -X. Shaft rotation is owned
   by the caller and is illustrative motion only — nothing here is
   measured speed, and the single exterior beacon reports overall
   condition, never a fault location. All geometry comes from the
   cached ctx helpers (or one shared custom shell); meshes are only
   positioned/rotated. Floor is y = -1.5. */
export function buildMotor(ctx) {
  const {
    root, rotor, add, repeat, box, roundBox, cylinder, torus,
    mat, paletteMat, boltCircle, addOccluder, markPart, makeBeacon,
  } = ctx;

  /* The rotor spins about its local X axis, so its origin must sit
     exactly on the shaft centreline drawn below (x varies, y = z = 0). */
  rotor.position.set(0, 0, 0);
  rotor.rotation.set(0, 0, 0);

  /* Mesh helpers: cylinders/tori from ctx are Y/Z-axis primitives, so
     these rotate a reused geometry onto the X shaft axis. */
  const alongX = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = add(parent, geo, material, x, y, z, shadow);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  const ringX = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = add(parent, geo, material, x, y, z, shadow);
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };

  /* ── Materials (strictly grayscale) ─────────────────────── */
  const housingMat = paletteMat('#4a4a4a', '#7a7a7a', { metalness: 0.45, roughness: 0.6 });
  const finMat = paletteMat('#3d3d3d', '#6a6a6a', { metalness: 0.35, roughness: 0.68 });
  const shieldMat = paletteMat('#565656', '#8a8a8a', { metalness: 0.5, roughness: 0.55 });
  const cowlMat = paletteMat('#555555', '#8a8a8a', {
    metalness: 0.5, roughness: 0.55, side: THREE.DoubleSide,
  });
  const darkSteel = paletteMat('#2e2e2e', '#555555', { metalness: 0.6, roughness: 0.45 });
  const baseMat = paletteMat('#262626', '#8f8f8f', { metalness: 0.2, roughness: 0.85 });
  const steel = mat({ color: '#bdbdbd', metalness: 0.9, roughness: 0.3 });
  const boltMat = mat({ color: '#8a8a8a', metalness: 0.85, roughness: 0.35 });
  const keyMat = mat({ color: '#666666', metalness: 0.85, roughness: 0.35 });
  const rubberMat = mat({ color: '#1f1f1f', metalness: 0.1, roughness: 0.85 });
  const paintMat = mat({ color: '#e8e8e8', metalness: 0.15, roughness: 0.55 });
  const lineMat = mat({ color: '#cfcfcf', metalness: 0.4, roughness: 0.5 });

  /* ── Shared (cached) geometries, reused by every mesh below ── */
  const barrelGeo = cylinder(1.05, 1.05, 2.9, 36);
  const finGeo = box(2.5, 0.24, 0.075);
  const bandGeo = torus(1.07, 0.055, 10, 40);
  const flangeGeo = cylinder(1.13, 1.13, 0.2, 36);
  const shoulderGeo = cylinder(0.99, 0.99, 0.18, 36);
  const faceGeo = cylinder(0.74, 0.74, 0.16, 36);
  const bossGeo = cylinder(0.44, 0.44, 0.22, 28);
  const sealGeo = cylinder(0.24, 0.24, 0.05, 24);
  const ribGeo = box(0.07, 0.34, 0.08);
  const ventGeo = box(0.03, 0.16, 0.05);
  const shaftGeo = cylinder(0.17, 0.17, 5.0, 24);
  const hubGeo = cylinder(0.29, 0.29, 0.26, 24);
  const keyGeo = box(0.36, 0.11, 0.115);
  const keywayGeo = box(0.4, 0.03, 0.15);
  const bladeGeo = box(0.05, 0.62, 0.3);
  const cowlShellGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.85, 36, 1, true);
  const cowlRingGeo = torus(1.04, 0.075, 10, 40);
  const cowlBandGeo = torus(1.11, 0.045, 8, 40);
  const grilleRingGeos = [0.8, 0.54, 0.28].map((r) => torus(r, 0.032, 8, 40));
  const spokeGeo = box(0.045, 2.02, 0.075);
  const interiorDiscGeo = cylinder(1.02, 1.02, 0.05, 36);
  const eyeGeo = torus(0.15, 0.042, 8, 24);
  const plinthGeo = roundBox(1.16, 0.26, 0.84, 0.06);
  const termBoxGeo = roundBox(1.04, 0.5, 0.78, 0.09);
  const lidGeo = roundBox(1.12, 0.12, 0.86, 0.05);
  const glandHexGeo = cylinder(0.115, 0.115, 0.16, 6);
  const glandDomeGeo = cylinder(0.09, 0.105, 0.12, 16);
  const glandSealGeo = cylinder(0.062, 0.062, 0.04, 14);
  const lidBoltGeo = cylinder(0.055, 0.055, 0.07, 6);
  const footPadGeo = roundBox(0.86, 0.15, 0.52, 0.05);
  const footWebGeo = roundBox(0.42, 0.7, 0.32, 0.06);
  const cheekGeo = box(0.4, 0.72, 0.07);
  const railGeo = roundBox(3.2, 0.1, 0.42, 0.04);
  const washerGeo = cylinder(0.095, 0.095, 0.03, 18);
  const footBoltGeo = cylinder(0.065, 0.065, 0.09, 6);
  const anchorWasherGeo = cylinder(0.11, 0.11, 0.03, 18);
  const anchorBoltGeo = cylinder(0.075, 0.075, 0.09, 6);
  const baseGeo = roundBox(4.4, 0.16, 1.9, 0.06);
  const drainPlugGeo = cylinder(0.07, 0.07, 0.1, 6);
  const rivetGeo = cylinder(0.022, 0.022, 0.05, 8);
  const plinthVentGeo = box(0.16, 0.05, 0.03);
  const plateLineGeo = box(0.52, 0.03, 0.01);
  const plateTitleGeo = box(0.4, 0.03, 0.01);

  /* ── Stator barrel with longitudinal cooling fins ───────── */
  alongX(root, barrelGeo, housingMat, 0, 0, 0);

  const FIN_COUNT = 18;
  const FIN_R = 1.12; /* fin centre radius; tips reach ~1.24 */
  repeat(root, finGeo, finMat, FIN_COUNT, (transform, i) => {
    const a = (i / FIN_COUNT) * Math.PI * 2;
    transform.position.set(0, Math.cos(a) * FIN_R, Math.sin(a) * FIN_R);
    transform.rotation.x = a;
  });

  /* Cast stiffening bands near each end of the barrel, just
     outboard of the fin run. */
  [-1.35, 1.35].forEach((x) => ringX(root, bandGeo, housingMat, x, 0, 0, false));

  /* Drain plug low on the barrel, between two fins. */
  const drainA = (150 * Math.PI) / 180;
  const drain = add(root, drainPlugGeo, darkSteel, 1.15,
    Math.cos(drainA) * 1.1, Math.sin(drainA) * 1.1, false);
  drain.rotation.x = drainA;

  /* Lifting eye on top of the frame, aft of the terminal box. */
  add(root, cylinder(0.13, 0.15, 0.1, 16), darkSteel, -0.82, 1.26, 0, false);
  add(root, box(0.12, 0.2, 0.1), darkSteel, -0.82, 1.38, 0, false);
  add(root, eyeGeo, darkSteel, -0.82, 1.58, 0, false);

  /* Riveted nameplate tangent to the front-upper fins, with etched
     spec lines (abstract bars — no readable rating is claimed). */
  const plateA = (55 * Math.PI) / 180;
  const plate = new THREE.Group();
  plate.position.set(-0.55, Math.cos(plateA) * 1.25, Math.sin(plateA) * 1.25);
  plate.rotation.x = plateA - Math.PI / 2;
  root.add(plate);
  add(plate, box(0.88, 0.5, 0.03), steel, 0, 0, 0, false);
  add(plate, box(0.76, 0.38, 0.015), darkSteel, 0, 0, 0.02, false);
  [0.1, 0.01, -0.08].forEach((ly, i) => {
    add(plate, i === 0 ? plateTitleGeo : plateLineGeo, lineMat, -0.04, ly, 0.032, false);
  });
  [[-0.37, 0.19], [0.37, 0.19], [-0.37, -0.19], [0.37, -0.19]].forEach(([lx, ly]) => {
    const rivet = add(plate, rivetGeo, boltMat, lx, ly, 0.015, false);
    rivet.rotation.x = Math.PI / 2;
  });

  /* ── End shields: flange, stepped shoulder, recessed face,
        bearing boss. The non-drive shield sits inside the fan cowl. ── */
  [1, -1].forEach((s) => {
    alongX(root, flangeGeo, shieldMat, s * 1.53, 0, 0);
    alongX(root, shoulderGeo, shieldMat, s * 1.7, 0, 0, false);
    alongX(root, faceGeo, shieldMat, s * 1.86, 0, 0, false);
    alongX(root, bossGeo, shieldMat, s * 1.97, 0, 0, false);
  });
  /* Rolled edge where the drive-end flange meets its shoulder. */
  ringX(root, torus(1.1, 0.05, 10, 40), shieldMat, 1.62, 0, 0, false);
  /* Drive-end shield bolts around the flange face. */
  boltCircle(root, 1.64, 0, 0, 1.0, 8, 'x');

  /* Cast ribs and dark vent slots on the drive-end shield face. */
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const rib = add(root, ribGeo, shieldMat, 1.97, Math.cos(a) * 0.58, Math.sin(a) * 0.58, false);
    rib.rotation.x = a;
    const va = a + Math.PI / 6;
    const vent = add(root, ventGeo, rubberMat, 1.94, Math.cos(va) * 0.6, Math.sin(va) * 0.6, false);
    vent.rotation.x = va;
  }

  /* Bearing cap bolts and shaft seal on the drive-end boss face;
     a grease nipple stands on top of the boss. */
  boltCircle(root, 2.09, 0, 0, 0.34, 4, 'x');
  alongX(root, sealGeo, rubberMat, 2.1, 0, 0, false);
  ringX(root, torus(0.24, 0.028, 8, 24), darkSteel, 2.13, 0, 0, false);
  add(root, cylinder(0.035, 0.045, 0.12, 8), boltMat, 1.97, 0.47, 0, false);

  /* ── Fan cowl (non-drive end) with intake grille ────────── */
  alongX(root, cowlShellGeo, cowlMat, -2.03, 0, 0);
  ringX(root, cowlBandGeo, cowlMat, -1.7, 0, 0, false);
  ringX(root, cowlRingGeo, cowlMat, -2.45, 0, 0, false);
  /* Dark interior backplate so the rotor fan reads through the grille. */
  alongX(root, interiorDiscGeo, rubberMat, -2.08, 0, 0, false);
  grilleRingGeos.forEach((g) => ringX(root, g, darkSteel, -2.47, 0, 0, false));
  for (let i = 0; i < 4; i++) {
    const spoke = add(root, spokeGeo, darkSteel, -2.47, 0, 0, false);
    spoke.rotation.x = (i / 4) * Math.PI;
  }
  boltCircle(root, -2.48, 0, 0, 1.03, 4, 'x');

  /* ── Terminal box on a cast plinth, with lid and glands ─── */
  add(root, plinthGeo, housingMat, 0.42, 1.3, 0);
  add(root, termBoxGeo, shieldMat, 0.42, 1.62, 0);
  add(root, lidGeo, darkSteel, 0.42, 1.93, 0, false);
  [[-0.04, -0.32], [-0.04, 0.32], [0.88, -0.32], [0.88, 0.32]].forEach(([x, z]) => {
    add(root, lidBoltGeo, boltMat, x, 2.01, z, false);
  });
  /* Vent slots low on the plinth front face. */
  [-0.25, 0, 0.25].forEach((dx) => {
    add(root, plinthVentGeo, rubberMat, 0.42 + dx, 1.3, 0.43, false);
  });
  /* Two cable glands on the front face: hex entry, tapered dome, seal. */
  [0.24, 0.6].forEach((x) => {
    const hex = add(root, glandHexGeo, darkSteel, x, 1.6, 0.45, false);
    hex.rotation.x = Math.PI / 2;
    const dome = add(root, glandDomeGeo, darkSteel, x, 1.6, 0.58, false);
    dome.rotation.x = Math.PI / 2;
    const seal = add(root, glandSealGeo, rubberMat, x, 1.6, 0.66, false);
    seal.rotation.x = Math.PI / 2;
  });
  /* Blanking plug on the +X end face and an earth stud on the plinth. */
  const blank = add(root, glandHexGeo, darkSteel, 0.99, 1.6, 0, false);
  blank.rotation.z = Math.PI / 2;
  const earth = add(root, cylinder(0.045, 0.045, 0.1, 6), boltMat, 0.0, 1.32, 0.45, false);
  earth.rotation.x = Math.PI / 2;

  /* The one exterior condition beacon, bolted to the terminal lid. */
  makeBeacon(root, 0.62, 1.99, -0.05, 0, 1, 0);

  /* ── Rotor: shaft, coupling hub, parallel key, cooling fan ── */
  /* Children sit on the X axis (y = z = 0) except radial features
     (key, paint mark, set screw, blades) which orbit with the spin. */
  alongX(rotor, shaftGeo, steel, 0.25, 0, 0);

  /* Coupling hub against the drive-end seal, with a set screw at
     30° and a light paint stripe so rotation is actually visible. */
  alongX(rotor, hubGeo, darkSteel, 2.24, 0, 0);
  const screwA = Math.PI / 6;
  const setScrew = add(rotor, cylinder(0.04, 0.04, 0.1, 6), rubberMat,
    2.18, Math.cos(screwA) * 0.29, Math.sin(screwA) * 0.29, false);
  setScrew.rotation.x = screwA;
  add(rotor, box(0.16, 0.05, 0.14), paintMat, 2.3, 0.285, 0, false);

  /* Parallel key in its keyway on the exposed drive-end shaft,
     shaft-end centre dimple, and an end-face timing tick. */
  add(rotor, keywayGeo, rubberMat, 2.56, 0.175, 0, false);
  add(rotor, keyGeo, keyMat, 2.56, 0.2, 0, false);
  const dimple = add(rotor, cylinder(0.045, 0.045, 0.03, 12), rubberMat, 2.76, 0, 0, false);
  dimple.rotation.z = Math.PI / 2;
  add(rotor, box(0.03, 0.1, 0.05), paintMat, 2.76, 0.1, 0, false);

  /* Cooling fan inside the cowl, on the shaft behind the grille:
     pitched blades on a hub, with a paint mark on the hub face. */
  alongX(rotor, cylinder(0.3, 0.3, 0.24, 20), darkSteel, -2.22, 0, 0, false);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const blade = add(rotor, bladeGeo, shieldMat,
      -2.22, Math.cos(a) * 0.6, Math.sin(a) * 0.6, false);
    blade.rotation.x = a;
    blade.rotateY(0.55); /* blade pitch about its radial (local Y) axis */
  }
  add(rotor, box(0.04, 0.12, 0.12), paintMat, -2.35, 0.18, 0, false);

  /* ── Foot-mounted shoes on machined rails ───────────────── */
  [1, -1].forEach((sx) => {
    [1, -1].forEach((sz) => {
      const fx = sx * 1.02;
      const fz = sz * 0.66;
      add(root, footPadGeo, darkSteel, fx, -1.175, fz);
      add(root, footWebGeo, housingMat, fx, -0.92, fz);
      /* Angled cast cheek tying the web outer face into the barrel. */
      const cheek = add(root, cheekGeo, housingMat, fx, -0.85, sz * 0.76, false);
      cheek.rotation.x = -sz * 0.35;
      /* Twin pad bolts on washer faces, clear of the web. */
      [-0.29, 0.29].forEach((dx) => {
        add(root, washerGeo, boltMat, fx + dx, -1.085, fz, false);
        add(root, footBoltGeo, boltMat, fx + dx, -1.025, fz, false);
      });
    });
  });
  [0.66, -0.66].forEach((z) => add(root, railGeo, darkSteel, 0, -1.3, z, false));

  /* ── Baseplate with corner anchor bolts ─────────────────── */
  const base = add(root, baseGeo, baseMat, 0, -1.42, 0);
  base.receiveShadow = true;
  [[-2.0, -0.78], [-2.0, 0.78], [2.0, -0.78], [2.0, 0.78]].forEach(([x, z]) => {
    add(root, anchorWasherGeo, boltMat, x, -1.325, z, false);
    add(root, anchorBoltGeo, boltMat, x, -1.265, z, false);
  });

  /* Analytical Box3 occluders for label visibility checks (root-local). */
  addOccluder(0, 0, 0, 2.9, 1.84, 1.84);       /* stator barrel */
  addOccluder(1.68, 0, 0, 0.42, 1.4, 1.4);     /* drive-end shield */
  addOccluder(-1.95, 0, 0, 0.96, 1.84, 1.84);  /* fan cowl */
  addOccluder(0.42, 1.54, 0, 1.08, 0.78, 0.8); /* terminal box and plinth */
  addOccluder(0, -1.12, 0, 2.6, 0.48, 1.48);   /* foot webs and rails */
  addOccluder(0, -1.42, 0, 4.32, 0.16, 1.84);  /* baseplate */

  /* Register inspection anchors — exactly these six parts. */
  markPart('stator', [-0.85, 1.01, 0.85], [0, 0.766, 0.643]);
  markPart('fins', [0.3, -0.23, 1.3], [0, -0.174, 0.985]);
  markPart('drive-end', [1.9, 0.62, 0.4], [0.82, 0.47, 0.32]);
  markPart('fan', [-2.52, 0.62, 0.35], [-0.85, 0.44, 0.29]);
  markPart('terminals', [0.42, 2.02, 0.3], [0, 0.87, 0.49]);
  markPart('base', [1.7, -1.26, 0.88], [0, 0.55, 0.834]);
}
