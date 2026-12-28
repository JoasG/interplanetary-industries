import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { defaultGraphicsPreset, graphicsPresets } from '../data/graphics.js';
import { scenario } from '../data/scenario.js';
import { falcon, isLaunchSequence } from '../systems/operations.js';
import { complexes, earthLayout, region } from '../worlds/earth-layout.js';
import { groundHeight, makeTerrain, makeVegetation } from '../worlds/earth-terrain.js';
import { haze, makeAtmosphere, sunDirection } from './atmosphere.js';
import { buildFalcon } from './falcon.js';
import { ascent, launchPose } from './launch-motion.js';
import { makeLiftoff } from './liftoff.js';
import { makeMaterials } from './model-tools.js';
import { buildSpaceport } from './spaceport.js';

function destination(id) {
  const facility = earthLayout[id];
  if (facility) {
    const { x, y, z, focus: [dx, dy, dz] } = facility;
    const spread = id === 'factory' ? 1.65 : id === 'assembly' ? 1.12 : 1;
    const north = id === 'assembly' ? -1 : 1;
    return {
      position: new THREE.Vector3(x - 53 * spread, y + 34 * spread, z + north * 75 * spread),
      target: new THREE.Vector3(x + dx, y + dy, z + dz),
    };
  }
  const place = id === 'region' ? region : complexes[id] ?? complexes.coast;
  return { position: new THREE.Vector3(...place.camera), target: new THREE.Vector3(...place.target) };
}

export function createEarthView(element, onSelect, onFollowChange, initialQuality = defaultGraphicsPreset) {
  // High smooths edges by supersampling the render buffer, with one context for all presets.
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  element.prepend(canvas);
  canvas.setAttribute('aria-label', 'Interactive 3D view of Gulf Range');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(haze, .00023);
  const camera = new THREE.PerspectiveCamera(45, 1, .32, 17000);
  const firstView = destination('coast');
  camera.position.copy(firstView.position);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(firstView.target);
  controls.enableDamping = true;
  controls.dampingFactor = .125;
  controls.minPolarAngle = .055;
  controls.maxPolarAngle = 1.80;
  controls.minDistance = 11;
  controls.maxDistance = 11800;
  controls.zoomSpeed = .83;
  controls.panSpeed = .82;
  controls.screenSpacePanning = false;
  controls.update();

  const sun = new THREE.DirectionalLight(0xffedcf, 2.64);
  sun.shadow.bias = -.00012;
  sun.shadow.normalBias = .12;
  sun.shadow.autoUpdate = false;
  Object.assign(sun.shadow.camera, { near: 4, far: 1020 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xd5e9ff, 0xb9ac91, 1.17));
  const atmosphere = makeAtmosphere(scene);
  let needsRender = true;
  const surfaceHeight = makeTerrain(scene, () => { needsRender = true; });
  const updateVegetation = makeVegetation(scene);
  const materials = makeMaterials();
  const spaceport = buildSpaceport(scene, materials, surfaceHeight);
  const craft = buildFalcon(scene, materials);
  const { rocket } = craft;
  const liftoff = makeLiftoff(scene, rocket);

  let preset = graphicsPresets[initialQuality] ?? graphicsPresets[defaultGraphicsPreset];
  let follows = false;
  let previousSequence = false;
  let transition = null;
  let pointerStart = null;
  let time = 0;
  let visibleTarget = false;
  let oldVehiclePose = '';
  let shadowRadius = 0;
  let shadowEnabled = false;
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const movingCenter = new THREE.Vector3();
  const lastCenter = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const shadowCenter = new THREE.Vector3(Infinity, 0, Infinity);

  function resize() {
    const { clientWidth: width, clientHeight: height } = element;
    if (!width || !height) return;
    const device = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(device * preset.renderScale, preset.maxPixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    liftoff.resize(height * renderer.getPixelRatio() * 1.10);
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
    scene.fog.density = preset.fog;
    atmosphere.quality.value = preset.waveDetail;
    resize();
  }

  function setFollow(follow) {
    if (follow === follows || (follow && !visibleTarget)) return;
    follows = follow;
    controls.enablePan = !follow;
    transition = null;
    if (follow) {
      delta.subVectors(camera.position, controls.target);
      const distance = delta.length();
      delta.setLength(Math.min(175, Math.max(54, distance)));
      controls.target.copy(lastCenter);
      camera.position.copy(lastCenter).add(delta);
    }
    onFollowChange(follows);
    needsRender = true;
  }

  function focus(id = 'coast') {
    setFollow(false);
    transition = destination(id);
    needsRender = true;
  }

  function updateShadows(moved) {
    const distance = camera.position.distanceTo(controls.target);
    const enabled = preset.shadows > 0 && distance < 1450 && camera.position.y < 1150;
    if (enabled !== shadowEnabled) {
      shadowEnabled = enabled;
      sun.castShadow = enabled;
      sun.shadow.needsUpdate = enabled;
    }
    const radius = distance < 660 ? 225 : 355;
    const { x, z } = controls.target;
    if (Math.hypot(x - shadowCenter.x, z - shadowCenter.z) > radius * .31 || radius !== shadowRadius) {
      shadowRadius = radius;
      shadowCenter.set(x, groundHeight(x, z), z);
      sun.position.copy(shadowCenter).addScaledVector(sunDirection, 530);
      sun.target.position.copy(shadowCenter);
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.needsUpdate = true;
    }
    if (moved && enabled && rocket.position.y < 420) sun.shadow.needsUpdate = true;
  }

  controls.addEventListener('start', () => { transition = null; });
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
      if (object) {
        onSelect(object === rocket ? 'pad' : object.userData.facility);
        break;
      }
    }
  });

  setQuality(initialQuality);
  return {
    focus,
    setFollow,
    setQuality,

    render(state, seconds) {
      const sequence = isLaunchSequence(state.mission);
      const flying = state.mission?.phase === 'flight';
      const flightTime = flying ? state.mission.flightSeconds : null;
      const pose = launchPose(state);
      const poseKey = `${pose.railZ}|${pose.tilt}|${pose.arm}|${pose.visible}|${flightTime}`;
      const moved = poseKey !== oldVehiclePose;
      if (moved) {
        oldVehiclePose = poseKey;
        craft.positionOnRail(pose);
        if (flying) {
          ascent(flightTime, rocket.position);
          const fraction = flightTime / scenario.flightSeconds;
          rocket.rotation.set(-fraction * .54, 0, -fraction * .10);
        }
        visibleTarget = rocket.visible;
        if (visibleTarget) {
          // A moving anchor translates both endpoints without resetting orbit angles or zoom.
          movingCenter.set(0, falcon.heightM * .47, 0).applyEuler(rocket.rotation).add(rocket.position);
          if (follows) {
            camera.position.add(delta.subVectors(movingCenter, controls.target));
            controls.target.copy(movingCenter);
          }
          lastCenter.copy(movingCenter);
        }
        needsRender = true;
      }
      if (sequence && !previousSequence) setFollow(true);
      previousSequence = sequence;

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
      if (!follows) {
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -5800, 6150);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 3000);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -3200, 6100);
      }
      controls.update();
      const floor = Math.max(2.4, groundHeight(camera.position.x, camera.position.z) + 2.2);
      if (camera.position.y < floor) {
        camera.position.y = floor;
        camera.lookAt(controls.target);
        needsRender = true;
      }
      if (!needsRender && !state.speed) return;
      needsRender = false;
      const near = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * .0014, .24, 12);
      if (Math.abs(near - camera.near) > .12) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      if (state.speed) time += seconds;
      atmosphere.time.value = time;
      const altitudeHaze = 1 - .77 * THREE.MathUtils.smoothstep(camera.position.y, 240, 4600);
      scene.fog.density = preset.fog * altitudeHaze;
      atmosphere.mistDensity.value = .00017 * altitudeHaze;
      liftoff.update(flightTime, pose.vapor, time, preset.effects);
      updateShadows(moved);
      updateVegetation(camera, preset);
      spaceport.update(camera, preset);
      renderer.render(scene, camera);
    },
  };
}
