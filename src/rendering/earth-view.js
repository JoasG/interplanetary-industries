import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { defaultGraphicsPreset, graphicsPresets } from '../data/graphics.js';
import { facilities } from '../data/facilities.js';
import { cues } from '../data/flight.js';
import { activeMission } from '../systems/operations.js';
import { complexes, earthLayout } from '../worlds/earth-layout.js';
import { groundHeight, makeTerrain, makeVegetation } from '../worlds/earth-terrain.js';
import { haze, makeAtmosphere, sunDirection } from './atmosphere.js';
import { cargoRenderer } from './cargo.js';
import { buildFalcon } from './falcon.js';
import { ascent, launchPose } from './launch-motion.js';
import { makeLiftoff } from './liftoff.js';
import { makeMaterials } from './model-tools.js';
import { buildSpaceport } from './spaceport.js';

const { clamp, lerp, degToRad } = THREE.MathUtils;

export function regionFrame(expansions, aspect, fov = 45) {
  const structures = [...Object.values(earthLayout), ...expansions];
  const left = Math.min(...structures.map(site => site.x - site.width / 2)) - 185;
  const right = Math.max(2785, ...structures.map(site => site.x + site.width / 2)) + 130;
  const top = Math.min(...structures.map(site => site.z - site.depth / 2)) - 165;
  const bottom = Math.max(...structures.map(site => site.z + site.depth / 2)) + 185;
  const center = new THREE.Vector3((left + right) / 2, 0, (top + bottom) / 2);
  const tangent = Math.tan(degToRad(fov) / 2);
  const halfDepth = (bottom - top) / 2;
  const distance = Math.max((right - left) / (2 * tangent * Math.max(.38, aspect)),
    halfDepth / tangent) + halfDepth * .34;
  return { target: center, position: center.clone().add(new THREE.Vector3(0, .96, .28).setLength(distance)) };
}

function locationFrame(id, xz) {
  const site = earthLayout[id] ?? (id === 'te' && (xz ?? earthLayout.hif));
  if (site) {
    const { x, z, y } = site;
    const spread = Math.max(.68, Math.hypot(site.width ?? 22, site.depth ?? 14) / 88);
    const yFocus = id === 'pad1' ? 13 : id === 'te' ? 4 : Math.min(7, facilities[id].height * .38);
    return {
      position: new THREE.Vector3(x + 54 * spread, y + 29 * spread, z + 64 * spread),
      target: new THREE.Vector3(x, y + yFocus, z),
    };
  }
  const place = complexes[id] ?? complexes.coast;
  return { position: new THREE.Vector3(...place.camera), target: new THREE.Vector3(...place.target) };
}

export function createEarthView(element, onSelect, onFollowChange, initialQuality = defaultGraphicsPreset, onMap = () => {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  element.prepend(canvas);
  canvas.setAttribute('aria-label', 'Interactive 3D view of Gulf Range');
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(haze, .00019);
  const camera = new THREE.PerspectiveCamera(45, 1, .24, 9200);
  let expansions = [];
  let selectedView = 'region';
  const firstView = regionFrame(expansions, element.clientWidth / Math.max(1, element.clientHeight));
  camera.position.copy(firstView.position);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(firstView.target);
  controls.enableDamping = true;
  controls.dampingFactor = .125;
  controls.minPolarAngle = .006;
  controls.maxPolarAngle = 1.86;
  controls.minDistance = 5.5;
  controls.maxDistance = 7600;
  controls.zoomSpeed = .83;
  controls.panSpeed = .82;
  controls.screenSpacePanning = false;
  controls.update();

  const sun = new THREE.DirectionalLight(0xffefd7, 2.45);
  sun.shadow.bias = -.000075;
  sun.shadow.normalBias = .12;
  sun.shadow.radius = 2.1;
  sun.shadow.autoUpdate = false;
  Object.assign(sun.shadow.camera, { near: 4, far: 5000 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xdfedfd, 0x968d72, 1.12));
  const ground = new THREE.Group();
  scene.add(ground);
  const atmosphere = makeAtmosphere(scene, ground);
  let needsRender = true;
  const surfaceHeight = makeTerrain(ground, () => { needsRender = true; });
  const updateVegetation = makeVegetation(ground);
  const materials = makeMaterials();
  const spaceport = buildSpaceport(ground, materials, surfaceHeight);
  const syncCargo = cargoRenderer(ground, materials, surfaceHeight);
  const craft = buildFalcon(scene, materials);
  const { rocket } = craft;
  const liftoff = makeLiftoff(scene, rocket);
  let preset = graphicsPresets[initialQuality] ?? graphicsPresets[defaultGraphicsPreset];
  let follows = false, snapshot = null, returning = null, transition = null, pointerStart = null;
  let time = 0, visibleTarget = false, oldVehiclePose = '', shadowRadius = 0, shadowEnabled = false;
  let lastPose = null, regionFramed = true, plumeY = 0;
  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster();
  const movingCenter = new THREE.Vector3(), lastCenter = new THREE.Vector3(), delta = new THREE.Vector3();
  const shadowCenter = new THREE.Vector3(Infinity, 0, Infinity);
  const marker = new THREE.Vector3();

  function resize() {
    const { clientWidth: width, clientHeight: height } = element;
    if (!width || !height) return;
    const device = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(device * preset.renderScale, preset.maxPixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    liftoff.resize(height * renderer.getPixelRatio() * 1.10);
    if (regionFramed && !follows && !returning) transition = regionFrame(expansions, camera.aspect);
    needsRender = true;
  }
  new ResizeObserver(resize).observe(element);

  function setQuality(quality) {
    if (!Object.hasOwn(graphicsPresets, quality)) return;
    preset = graphicsPresets[quality];
    renderer.shadowMap.enabled = preset.shadows > 0;
    if (preset.shadows && sun.shadow.mapSize.x !== preset.shadows) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(preset.shadows, preset.shadows);
    }
    sun.shadow.needsUpdate = true;
    camera.far = preset.viewDistance;
    updateVegetation(preset, expansions);
    resize();
  }

  function setFollow(follow) {
    if (follow === follows || (follow && !visibleTarget)) return false;
    follows = follow;
    controls.enablePan = !follow;
    transition = null;
    if (follow) {
      snapshot = {
        position: camera.position.clone(), target: controls.target.clone(),
        rotation: camera.quaternion.clone(), zoom: camera.zoom, selectedView, regionFramed,
      };
      returning = null;
      controls.enabled = true;
      controls.saveState();
      controls.reset();
      delta.subVectors(camera.position, controls.target);
      if (Math.hypot(delta.x, delta.z) < delta.length() * .52) delta.set(75, 38, 65);
      delta.setLength(clamp(delta.length(), 55, 125));
      controls.target.copy(lastCenter);
      camera.position.copy(lastCenter).add(delta);
      controls.update();
      regionFramed = false;
    } else {
      returning = { from: camera.position.clone(), target: controls.target.clone(), elapsed: 0, space: atmosphere.space.value };
      controls.enabled = false;
    }
    onFollowChange(follows);
    needsRender = true;
    return true;
  }

  function restoreCamera(seconds) {
    returning.elapsed = Math.min(1, returning.elapsed + seconds);
    const blend = THREE.MathUtils.smoothstep(returning.elapsed, 0, 1);
    camera.position.lerpVectors(returning.from, snapshot.position, blend);
    controls.target.lerpVectors(returning.target, snapshot.target, blend);
    camera.lookAt(controls.target);
    if (returning.elapsed === 1) {
      camera.zoom = snapshot.zoom;
      camera.updateProjectionMatrix();
      selectedView = snapshot.selectedView;
      regionFramed = snapshot.regionFramed;
      controls.saveState();
      controls.reset();
      camera.position.copy(snapshot.position);
      controls.target.copy(snapshot.target);
      camera.quaternion.copy(snapshot.rotation);
      controls.enabled = true;
      const focusAfter = returning.focusAfter;
      returning = snapshot = null;
      if (focusAfter) focus(focusAfter);
    }
    needsRender = true;
  }

  function focus(id = 'region') {
    setFollow(false);
    if (returning) { returning.focusAfter = id; return; }
    selectedView = id;
    regionFramed = id === 'region';
    transition = regionFramed ? regionFrame(expansions, camera.aspect) : locationFrame(id,
      lastPose && { x: lastPose.x, z: lastPose.z, y: groundHeight(lastPose.x, lastPose.z) });
    needsRender = true;
  }

  function updateShadows(moved) {
    const distance = camera.position.distanceTo(controls.target);
    const enabled = distance < preset.shadowDistance && camera.position.y < 3800;
    if (enabled !== shadowEnabled) {
      shadowEnabled = enabled;
      sun.castShadow = enabled;
      sun.shadow.needsUpdate = enabled;
    }
    if (!enabled) return;
    const radius = distance < 430 ? 155 : distance < 1100 ? 345 : 1560;
    const { x, z } = controls.target;
    if (Math.hypot(x - shadowCenter.x, z - shadowCenter.z) > radius * .25 || radius !== shadowRadius) {
      shadowRadius = radius;
      shadowCenter.set(x, groundHeight(x, z), z);
      sun.position.copy(shadowCenter).addScaledVector(sunDirection, radius > 400 ? 1860 : 510);
      sun.target.position.copy(shadowCenter);
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.needsUpdate = true;
    }
    if (moved && rocket.position.y < 360 && radius < 400) sun.shadow.needsUpdate = true;
  }

  controls.addEventListener('start', () => { transition = null; regionFramed = false; });
  controls.addEventListener('change', () => { needsRender = true; });

  canvas.addEventListener('pointerdown', event => {
    pointerStart = event.button === 0 ? [event.clientX, event.clientY] : null;
  });
  canvas.addEventListener('pointerup', event => {
    const start = pointerStart;
    pointerStart = null;
    if (!start || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.x) / rect.width * 2 - 1, 1 - (event.clientY - rect.y) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects([...spaceport.sites, ...(rocket.visible ? [rocket] : [])], true);
    for (const hit of hits) {
      if (!hit.object.visible || !hit.object.parent?.visible) continue;
      let object = hit.object;
      while (object && !object.userData.facility && object !== rocket) object = object.parent;
      if (!object) continue;
      onSelect(object === rocket ? 'pad1' : object.userData.facility);
      break;
    }
  });

  setQuality(initialQuality);
  return {
    focus,
    setFollow,
    setQuality,

    render(state, seconds) {
      if (state.expansions !== expansions) {
        expansions = state.expansions;
        spaceport.sync(expansions);
        updateVegetation(preset, expansions);
        if (regionFramed && !returning) transition = regionFrame(expansions, camera.aspect);
        sun.shadow.needsUpdate = needsRender = true;
      }
      const mission = activeMission(state);
      const elapsed = mission?.elapsed ?? 0;
      const flying = elapsed >= cues.liftoff;
      const flightTime = flying ? elapsed - cues.liftoff : null;
      if (!mission && follows) setFollow(false);
      if (syncCargo(state.transports)) needsRender = true;
      const pose = launchPose(state);
      lastPose = pose;
      const poseKey = `${pose.railProgress}|${pose.tilt}|${pose.arm}|${pose.visible}|${elapsed}|${pose.door}`;
      const moved = poseKey !== oldVehiclePose;
      if (moved) {
        oldVehiclePose = poseKey;
        craft.positionOnRail(pose);
        spaceport.setDoor(pose.door);
        const stage = craft.stage(elapsed);
        plumeY = stage.plumeY;
        if (flying) {
          ascent(flightTime, rocket.position);
          rocket.rotation.set(-1.28 * THREE.MathUtils.smoothstep(flightTime, 2, 34), -Math.PI / 2, 0, 'YXZ');
        }
        visibleTarget = rocket.visible;
        if (visibleTarget) {
          movingCenter.set(0, stage.trackingY, 0).applyEuler(rocket.rotation).add(rocket.position);
          if (follows) {
            camera.position.add(delta.subVectors(movingCenter, controls.target));
            controls.target.copy(movingCenter);
          }
          lastCenter.copy(movingCenter);
        }
        needsRender = true;
      }
      const restore = returning;
      const restoring = Boolean(restore);
      if (restoring) restoreCamera(seconds);

      if (transition) {
        const blend = 1 - Math.exp(-4.4 * seconds);
        camera.position.lerp(transition.position, blend);
        controls.target.lerp(transition.target, blend);
        if (camera.position.distanceTo(transition.position) < .24) {
          camera.position.copy(transition.position);
          controls.target.copy(transition.target);
          transition = null;
        }
        needsRender = true;
      }
      if (!follows && !restoring) {
        controls.target.x = clamp(controls.target.x, -1450, 4550);
        controls.target.y = clamp(controls.target.y, 0, 2000);
        controls.target.z = clamp(controls.target.z, -1500, 4500);
      }
      if (!restoring) controls.update();
      const floor = Math.max(1.7, surfaceHeight(camera.position.x, camera.position.z) + 1.8);
      if (!restoring && camera.position.y < floor) {
        camera.position.y = floor;
        camera.lookAt(controls.target);
        needsRender = true;
      }
      if (state.speed) time += seconds;
      if (!needsRender && !(state.speed && pose.vapor)) return;
      needsRender = false;
      const distance = camera.position.distanceTo(controls.target);
      const near = clamp(distance * .0014, .18, 8);
      if (Math.abs(near - camera.near) > .12) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      const space = follows && flying ? THREE.MathUtils.smoothstep(rocket.position.y, 350, 2850) :
        (restore ? restore.space * (1 - restore.elapsed) : 0);
      atmosphere.space.value = space;
      ground.visible = space < .995;
      const altitudeHaze = lerp(1, .58, THREE.MathUtils.smoothstep(camera.position.y, 130, 3000));
      scene.fog.density = preset.fog * altitudeHaze;
      atmosphere.mistDensity.value = .00015 * altitudeHaze;
      liftoff.update(flightTime, pose.vapor, time, preset.effects, plumeY);
      updateShadows(moved);
      renderer.render(scene, camera);
      if (selectedView !== 'region' || follows || restoring || distance < 850) onMap(null);
      else {
        const labels = Object.fromEntries(Object.entries(complexes).map(([id, { center: [x, z] }]) => {
          marker.set(x, groundHeight(x, z) + 22, z).project(camera);
          return [id, { x: (marker.x + 1) * 50, y: (1 - marker.y) * 50, visible: marker.z < 1 }];
        }));
        onMap(labels);
      }
    },
  };
}
