import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createModelContext } from './modelContext.js';
import { createViewportLoop } from './renderLoop.js';

export const DEFAULT_ZOOM = 42;
export const DEFAULT_PHI = 1.13;
export const MIN_PHI = 0.28;
export const MAX_PHI = 1.52;
export const ORBIT_STEP = 0.16;
export const ZOOM_KEY_STEP = 6;
const ORBIT_RESUME_MS = 1200;
const ORBIT_SPEED = 0.24;
const MAX_DRAWING_PIXELS = 2_000_000;
const SHAFT_SPEED = { NORMAL: 1.25, WARNING: 1, CRITICAL: 0.7 };
const BEACON = { NORMAL: '#a8a8a8', WARNING: '#d0d0d0', CRITICAL: '#f5f5f5' };
const OCCLUSION_CLEARANCE = 0.16;

export function createLabelUpdater({ root, camera, labels, occluders = [] }) {
  const world = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const entries = labels.map(entry => ({
    ...entry,
    sizes: { normal: null, selected: null },
    hidden: Boolean(entry.element.hidden),
    selected: false,
  }));

  function invalidateSizes() {
    for (const entry of entries) {
      entry.sizes.normal = null;
      entry.sizes.selected = null;
    }
  }

  function isOccluded(distance, useOccluders) {
    const maxDistance = Math.max(0, distance - OCCLUSION_CLEARANCE);
    if (useOccluders) {
      ray.origin.copy(camera.position).sub(root.position);
      ray.direction.copy(toCamera).divideScalar(distance).negate();
      const maxDistanceSq = maxDistance * maxDistance;
      for (let i = 0; i < occluders.length; i += 1) {
        if (ray.intersectBox(occluders[i], hit) && hit.distanceToSquared(ray.origin) <= maxDistanceSq) {
          return true;
        }
      }
      return false;
    }
    raycaster.set(camera.position, toCamera.divideScalar(distance).negate());
    raycaster.far = maxDistance;
    return raycaster.intersectObject(root, true).length > 0;
  }

  function update({ width, height, callouts, focusId }) {
    const useOccluders = occluders.length > 0;
    if (!useOccluders) root.updateMatrixWorld(true);

    // Phase 1: Pure math — projection, frustum bounds, facing, and occlusion.
    const candidates = [];
    for (const entry of entries) {
      const { id, position, normal } = entry;
      const selected = id === focusId;
      if (!callouts || (focusId && !selected) || !position) continue;
      world.copy(position).add(root.position);
      projected.copy(world).project(camera);
      if (Math.abs(projected.z) >= 1 || Math.abs(projected.x) > 0.96 || Math.abs(projected.y) > 0.9) continue;

      if (!selected) {
        toCamera.copy(camera.position).sub(world);
        if (normal.dot(toCamera) <= 0) continue;
        const distance = toCamera.length();
        if (isOccluded(distance, useOccluders)) continue;
      }

      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (0.5 - projected.y * 0.5) * height;
      const sizeKey = selected ? 'selected' : 'normal';
      candidates.push({ entry, selected, sizeKey, x, y, size: entry.sizes[sizeKey] });
    }

    // Phase 2: Batch unmeasured label reads (write all hidden=false first, then read all sizes).
    const unmeasured = candidates.filter(candidate => !candidate.size);
    if (unmeasured.length > 0) {
      for (const candidate of unmeasured) {
        const { entry, selected } = candidate;
        if (entry.selected !== selected) {
          entry.element.toggleAttribute('data-selected', selected);
          entry.selected = selected;
        }
        if (entry.hidden) {
          entry.element.hidden = false;
          entry.hidden = false;
        }
      }
      for (const candidate of unmeasured) {
        const { entry, sizeKey } = candidate;
        const measuredWidth = entry.element.offsetWidth;
        const measuredHeight = entry.element.offsetHeight;
        const measured = { width: measuredWidth, height: measuredHeight };
        candidate.size = measured;
        if (measuredWidth > 0 && measuredHeight > 0) {
          entry.sizes[sizeKey] = measured;
        }
      }
    }

    // Phase 3: Pure math — overlap rejection and transform computation.
    const occupied = [];
    const placements = new Map();
    for (const candidate of candidates) {
      const { entry, x, y, size } = candidate;
      const halfWidth = size.width / 2;
      const left = THREE.MathUtils.clamp(x, halfWidth + 4, width - halfWidth - 4);
      const top = y - size.height - 14;
      const box = { left: left - halfWidth, right: left + halfWidth, top, bottom: y + 4 };
      if (top < 4 || occupied.some(other => box.left < other.right && box.right > other.left
        && box.top < other.bottom && box.bottom > other.top)) {
        continue;
      }
      occupied.push(box);
      placements.set(entry, { left, top, anchor: halfWidth + x - left });
    }

    // Phase 4: Batched DOM writes.
    for (const entry of entries) {
      const selected = entry.id === focusId;
      if (entry.selected !== selected) {
        entry.element.toggleAttribute('data-selected', selected);
        entry.selected = selected;
      }
      const placement = placements.get(entry);
      if (placement) {
        if (entry.hidden) {
          entry.element.hidden = false;
          entry.hidden = false;
        }
        entry.element.style.setProperty('--label-anchor', `${placement.anchor}px`);
        entry.element.style.transform = `translate3d(${placement.left}px, ${placement.top}px, 0) translateX(-50%)`;
      } else if (!entry.hidden) {
        entry.element.hidden = true;
        entry.hidden = true;
      }
    }
  }

  return { update, invalidateSizes };
}

export function createCameraInput({ getState, setState, setZoom, interact }) {
  function stepOrbit(deltaTheta = 0, deltaPhi = 0) {
    const { theta, phi } = getState();
    setState({
      theta: theta + deltaTheta,
      phi: THREE.MathUtils.clamp(phi + deltaPhi, MIN_PHI, MAX_PHI),
    });
    interact();
  }

  function handleKey(keyName) {
    switch (keyName) {
      case 'ArrowLeft': stepOrbit(ORBIT_STEP, 0); return true;
      case 'ArrowRight': stepOrbit(-ORBIT_STEP, 0); return true;
      case 'ArrowUp': stepOrbit(0, -ORBIT_STEP); return true;
      case 'ArrowDown': stepOrbit(0, ORBIT_STEP); return true;
      case '+':
      case '=': setZoom(getState().zoom + ZOOM_KEY_STEP); return true;
      case '-': setZoom(getState().zoom - ZOOM_KEY_STEP); return true;
      default: return false;
    }
  }

  return { stepOrbit, handleKey };
}

export function vibrationOffset({ elapsed, vibration, animate, stale }) {
  const amplitude = animate && !stale ? THREE.MathUtils.clamp((vibration - 2.5) / 7.5, 0, 1) * 0.012 : 0;
  return amplitude ? Math.sin(elapsed * 22) * amplitude : 0;
}

export function shouldUpdateShadow(previousOffset, nextOffset) {
  return previousOffset !== nextOffset;
}

function studioEnvironment(renderer) {
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room);
  } finally {
    generator.dispose();
    room.dispose();
  }
}

function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  scene.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.shadow) object.shadow.dispose();
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      for (const material of [object.material].flat()) materials.add(material);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

export function createEquipmentViewport(container, meta, initial, { onZoom, onReady, onFailure }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  const scene = new THREE.Scene();
  const canvas = renderer.domElement;
  const labelLayer = document.createElement('div');
  const cleanup = [];
  let environment;
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cleanup.reverse().forEach(release => release());
    scene.environment = null;
    environment?.dispose();
    disposeScene(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    labelLayer.remove();
  }

  try {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    environment = studioEnvironment(renderer);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.55;
    scene.background = new THREE.Color('#161616');
    scene.fog = new THREE.Fog('#161616', 15, 31);

    const root = new THREE.Group();
    const rotor = new THREE.Group();
    root.add(rotor);
    scene.add(root);
    const model = createModelContext({ root, rotor, dark: initial.theme === 'dark' });
    meta.build(model);
    const bounds = new THREE.Box3().setFromObject(root);
    const center = bounds.getCenter(new THREE.Vector3());
    const corners = [bounds.min.x, bounds.max.x].flatMap(x =>
      [bounds.min.y, bounds.max.y].flatMap(y =>
        [bounds.min.z, bounds.max.z].map(z => new THREE.Vector3(x, y, z).sub(center))));

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      new THREE.MeshStandardMaterial({ color: '#252525', roughness: 0.94 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.505;
    floor.receiveShadow = true;
    scene.add(floor);

    const key = new THREE.DirectionalLight('#ffffff', 2.15);
    key.position.set(4, 8, 5);
    key.castShadow = true;
    const shadowSize = container.clientWidth < 600 ? 512 : 1024;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = key.shadow.camera.bottom = -4.5;
    key.shadow.camera.right = key.shadow.camera.top = 4.5;
    key.shadow.camera.far = 22;
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 2;
    key.shadow.autoUpdate = false;
    key.shadow.needsUpdate = true;
    const rim = new THREE.DirectionalLight('#eeeeee', 1.3);
    rim.position.set(-5, 4, -5);
    scene.add(key, rim, new THREE.HemisphereLight('#dddddd', '#6a6a6a', 0.55));

    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 120);
    const direction = new THREE.Vector3();
    const viewRight = new THREE.Vector3();
    const viewUp = new THREE.Vector3();
    const target = center.clone();
    const labels = meta.parts.map(({ id, label }) => {
      const element = document.createElement('span');
      element.className = 'rt3d-label';
      element.textContent = label;
      element.hidden = true;
      labelLayer.append(element);
      return { ...model.anchors.find(anchor => anchor.id === id), id, element };
    });
    const labelUpdater = createLabelUpdater({ root, camera, labels, occluders: model.occluders });
    let width = 0;
    let height = 0;
    let zoom = DEFAULT_ZOOM;
    let theta = meta.viewingAngle;
    let phi = DEFAULT_PHI;
    let focus = null;
    let settings;
    let elapsed = 0;
    let lastFrame;
    let moving = false;
    let orbitTimer;
    let orbitResumeAt = 0;
    let inView = false;
    let visible = false;
    let ready = false;
    let lost = false;
    let cameraDirty = true;
    let labelsDirty = true;
    const pointers = new Map();

    function render(timestamp) {
      if (lost || !width || !height) return false;
      const delta = lastFrame === undefined ? 0 : Math.min((timestamp - lastFrame) / 1000, 0.05);
      lastFrame = timestamp;
      const animate = settings.running && !settings.reducedMotion;
      if (animate) {
        elapsed += delta;
        rotor.rotation.x = (rotor.rotation.x + SHAFT_SPEED[settings.status] * delta) % (2 * Math.PI);
      }
      // Illustrative response to the current sample only; no measured displacement or shaft speed.
      const offset = vibrationOffset({
        elapsed,
        vibration: settings.vibration,
        animate,
        stale: settings.stale,
      });
      if (shouldUpdateShadow(root.position.x, offset)) key.shadow.needsUpdate = true;
      root.position.x = offset;
      const orbit = settings.autoOrbit && !pointers.size && performance.now() >= orbitResumeAt;
      if (orbit) {
        theta += delta * ORBIT_SPEED;
        cameraDirty = true;
      }
      if (cameraDirty) positionCamera();
      if (cameraDirty || labelsDirty) {
        updateLabels();
        cameraDirty = labelsDirty = false;
      }
      try {
        renderer.render(scene, camera);
      } catch {
        lost = true;
        onFailure();
        return false;
      }
      if (!ready) {
        ready = true;
        onReady();
      }
      moving = animate || orbit;
      if (!moving) lastFrame = undefined;
      return moving;
    }

    function positionCamera() {
      direction.set(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
      viewRight.crossVectors(camera.up, direction).normalize();
      viewUp.crossVectors(direction, viewRight);
      const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const horizontal = vertical * camera.aspect;
      const fit = Math.max(...corners.map(corner => corner.dot(direction) + Math.max(
        Math.abs(corner.dot(viewRight)) / horizontal, Math.abs(corner.dot(viewUp)) / vertical,
      )));
      const scale = THREE.MathUtils.lerp(1.13, 0.57, (zoom - DEFAULT_ZOOM) / (100 - DEFAULT_ZOOM));
      const distance = focus
        ? Math.max(2.7, 1.05 / Math.min(horizontal, vertical)) * scale
        : fit * scale;
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
    }

    function updateLabels() {
      labelUpdater.update({
        width,
        height,
        callouts: settings.callouts,
        focusId: focus?.id ?? null,
      });
    }

    const loop = createViewportLoop(render);
    loop.setVisible(false);
    cleanup.push(loop.dispose, () => clearTimeout(orbitTimer));

    function armOrbit() {
      clearTimeout(orbitTimer);
      if (!visible || !settings.autoOrbit || pointers.size) return;
      const wait = orbitResumeAt - performance.now();
      if (wait > 0) orbitTimer = setTimeout(armOrbit, Math.ceil(wait));
      else loop.invalidate();
    }

    function interact() {
      orbitResumeAt = performance.now() + ORBIT_RESUME_MS;
      cameraDirty = true;
      armOrbit();
      loop.invalidate();
    }

    function setZoom(value) {
      zoom = THREE.MathUtils.clamp(value, 0, 100);
      onZoom(Math.round(zoom));
      interact();
    }

    function focusOn(id) {
      focus = labels.find(label => label.id === id && label.position) ?? null;
      if (focus) {
        target.copy(focus.position);
        const { x, y, z } = focus.normal;
        theta = Math.hypot(x, z) > 0.1 ? Math.atan2(x, z) + 0.16 : meta.viewingAngle;
        phi = THREE.MathUtils.clamp(Math.acos(y) - 0.12, 0.35, 1.48);
      } else {
        target.copy(center);
        theta = meta.viewingAngle;
        phi = DEFAULT_PHI;
      }
      setZoom(DEFAULT_ZOOM);
    }

    function update(next) {
      const previous = settings;
      settings = next;
      const themeChanged = next.theme !== previous?.theme;
      const conditionChanged = next.status !== previous?.status || next.stale !== previous?.stale;
      const wireframeChanged = next.wireframe !== previous?.wireframe;
      const focusChanged = next.focusPart !== previous?.focusPart;
      const orbitChanged = next.autoOrbit !== previous?.autoOrbit;
      const motionChanged = next.running !== previous?.running || next.reducedMotion !== previous?.reducedMotion || orbitChanged;
      const calloutsChanged = next.callouts !== previous?.callouts;
      if (themeChanged) {
        const dark = next.theme === 'dark';
        for (const entry of model.paletteMats) entry.mat.color.set(dark ? entry.dark : entry.light);
        scene.environmentIntensity = dark ? 0.6 : 0.47;
      }
      if (conditionChanged) {
        const color = new THREE.Color(BEACON[next.status]);
        for (const lens of model.statusMats) {
          lens.color.copy(color);
          lens.emissive.copy(color);
          lens.emissiveIntensity = next.stale ? 0.08 : 0.32;
        }
      }
      if (wireframeChanged) {
        model.wireMats.forEach(material => { material.wireframe = next.wireframe; });
        key.shadow.needsUpdate = true;
      }
      if (calloutsChanged) labelsDirty = true;
      if (focusChanged && (next.focusPart || previous?.focusPart)) focusOn(next.focusPart);
      if (orbitChanged) {
        orbitResumeAt = 0;
        armOrbit();
      }
      if (themeChanged || conditionChanged || wireframeChanged || focusChanged || motionChanged || calloutsChanged) {
        if (!moving) lastFrame = undefined;
        loop.invalidate();
      }
    }

    function listen(element, type, handler, options) {
      element.addEventListener(type, handler, options);
      cleanup.push(() => element.removeEventListener(type, handler, options));
    }

    listen(canvas, 'webglcontextlost', event => {
      event.preventDefault();
      lost = true;
      loop.dispose();
      onFailure();
    });
    listen(canvas, 'pointerdown', event => {
      if (event.button !== 0 || pointers.size >= 2) return;
      if (event.pointerType === 'mouse') container.focus({ preventScroll: true });
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      interact();
    });
    listen(canvas, 'pointermove', event => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const next = { x: event.clientX, y: event.clientY };
      if (pointers.size === 1) {
        theta -= (next.x - previous.x) * 0.006;
        phi = THREE.MathUtils.clamp(phi + (next.y - previous.y) * 0.006, MIN_PHI, MAX_PHI);
        interact();
      } else {
        const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(next.x - other.x, next.y - other.y);
        if (before > 0 && after > 0) setZoom(zoom + Math.log(after / before) * 100);
      }
      pointers.set(event.pointerId, next);
    });
    const releasePointer = event => {
      if (pointers.delete(event.pointerId)) interact();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, type, releasePointer);
    listen(canvas, 'wheel', event => {
      if (document.activeElement !== container || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const nextZoom = THREE.MathUtils.clamp(zoom - event.deltaY * (event.deltaMode === 1 ? 1.6 : 0.11), 0, 100);
      if (nextZoom === zoom) return;
      event.preventDefault();
      setZoom(nextZoom);
    }, { passive: false });

    function syncVisibility() {
      visible = inView && !document.hidden && !lost;
      if (!visible) pointers.clear();
      lastFrame = undefined;
      loop.setVisible(visible);
      armOrbit();
    }
    const intersection = new IntersectionObserver(entries => {
      inView = entries.some(entry => entry.isIntersecting);
      syncVisibility();
    });
    intersection.observe(container);
    cleanup.push(() => intersection.disconnect());
    listen(document, 'visibilitychange', syncVisibility);

    const resize = new ResizeObserver(() => {
      width = container.clientWidth;
      height = container.clientHeight;
      if (!width || !height) return;
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        width < 600 ? 1.5 : 2,
        Math.sqrt(MAX_DRAWING_PIXELS / (width * height)),
      );
      renderer.setDrawingBufferSize(width, height, pixelRatio);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      labelUpdater.invalidateSizes();
      cameraDirty = true;
      loop.invalidate();
    });
    resize.observe(container);
    cleanup.push(() => resize.disconnect());

    document.fonts?.ready?.then(() => {
      if (disposed) return;
      labelUpdater.invalidateSizes();
      labelsDirty = true;
      loop.invalidate();
    });

    const { stepOrbit, handleKey } = createCameraInput({
      getState: () => ({ theta, phi, zoom }),
      setState: next => {
        theta = next.theta;
        phi = next.phi;
      },
      setZoom,
      interact,
    });

    update(initial);
    canvas.setAttribute('aria-hidden', 'true');
    labelLayer.className = 'rt3d-labels';
    labelLayer.setAttribute('aria-hidden', 'true');
    container.append(canvas, labelLayer);
    return {
      dispose, update, setZoom, interact, stepOrbit, handleKey,
      reset: () => focusOn(null),
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
