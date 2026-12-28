import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { scenario } from '../data/scenario.js';
import { earthLayout, rocketBaseY } from '../worlds/earth-layout.js';
import { makeTerrain, makeVegetation } from '../worlds/earth-terrain.js';
import { haze, makeAtmosphere, sunDirection } from './atmosphere.js';
import { buildFalcon } from './falcon.js';
import { ascent, makeLiftoff } from './liftoff.js';
import { makeMaterials } from './model-tools.js';
import { buildSpaceport } from './spaceport.js';

const overview = {
  position: new THREE.Vector3(-207, 135, 250),
  target: new THREE.Vector3(3, 19, -35),
};
const followOffset = new THREE.Vector3(-108, 72, 141);

export function createEarthView(element, onSelect, onFollowChange) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  element.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of Starbase');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(haze, .00058);
  const camera = new THREE.PerspectiveCamera(47, 1, 0.8, 4400);
  camera.position.copy(overview.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(overview.target);
  controls.enableDamping = true;
  controls.dampingFactor = .1;
  controls.minPolarAngle = .07;
  controls.maxPolarAngle = 1.53;
  controls.minDistance = 35;
  controls.maxDistance = 1200;
  controls.zoomSpeed = .84;
  controls.panSpeed = .70;
  controls.screenSpacePanning = false;
  controls.update();

  const sun = new THREE.DirectionalLight(0xffedcf, 2.35);
  sun.position.copy(sunDirection).multiplyScalar(330);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 210, bottom: -180, near: 1, far: 670 });
  sun.shadow.bias = -.00022;
  sun.shadow.normalBias = .13;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun, new THREE.HemisphereLight(0xd8eaff, 0xbfb191, 1.48));
  const atmosphere = makeAtmosphere(scene);
  makeTerrain(scene);
  const vegetation = makeVegetation(scene);
  const fullVegetation = vegetation.count;
  const site = buildSpaceport(scene, makeMaterials());
  const rocket = buildFalcon(scene);
  const liftoff = makeLiftoff(scene, rocket);

  let lowQuality = false;
  let follow = false;
  let previousFlight = false;
  let previousRocketVisible = true;
  let time = 0;
  let transition = null;
  let pointerStart = null;
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const position = new THREE.Vector3();
  const target = new THREE.Vector3();
  const facilityNames = Object.keys(site);

  function resize() {
    const { clientWidth: width, clientHeight: height } = element;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 1.55));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    liftoff.resize(height * renderer.getPixelRatio() * 1.03);
  }
  new ResizeObserver(resize).observe(element);

  function setQuality(quality) {
    lowQuality = quality === 'low';
    renderer.shadowMap.enabled = !lowQuality;
    if (!lowQuality && sun.shadow.mapSize.x !== 2048) sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.needsUpdate = true;
    atmosphere.quality.value = lowQuality ? 0 : 1;
    vegetation.count = lowQuality ? Math.floor(fullVegetation * .65) : fullVegetation;
    resize();
  }

  function setFollow(value) {
    if (follow === value) return;
    follow = value;
    transition = null;
    onFollowChange(value);
  }

  function focus(id) {
    setFollow(false);
    if (!id) {
      transition = overview;
      return;
    }
    const { x, y, z, focus: offset } = earthLayout[id];
    transition = {
      position: new THREE.Vector3(x - 58, y + 46, z + 76),
      target: new THREE.Vector3(x + offset[0], y + offset[1], z + offset[2]),
    };
  }

  controls.addEventListener('start', () => {
    transition = null;
    setFollow(false);
  });

  renderer.domElement.addEventListener('pointerdown', event => {
    pointerStart = event.button === 0 ? [event.clientX, event.clientY] : null;
  });
  renderer.domElement.addEventListener('pointerup', event => {
    if (!pointerStart || Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]) > 5) return;
    pointerStart = null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.x) / rect.width * 2 - 1, 1 - (event.clientY - rect.y) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects([...facilityNames.map(id => site[id]), ...(rocket.visible ? [rocket] : [])], true);
    for (const hit of hits) {
      let object = hit.object;
      while (object && !object.userData.facility && object !== rocket) object = object.parent;
      if (object) {
        onSelect(object === rocket ? 'pad' : object.userData.facility);
        break;
      }
    }
  });

  setQuality('high');

  return {
    focus,
    setFollow,
    setQuality,

    render(state, seconds) {
      const flight = state.mission?.phase === 'flight';
      if (flight && !previousFlight) setFollow(true);
      if (!flight && previousFlight && follow) focus();
      previousFlight = flight;
      rocket.visible = flight || ['ready', 'assigned'].includes(state.vehicle?.status);
      if (rocket.visible !== previousRocketVisible) sun.shadow.needsUpdate = true;
      previousRocketVisible = rocket.visible;
      if (flight) {
        ascent(state.mission.flightSeconds, rocket.position);
        const p = state.mission.flightSeconds / scenario.flightSeconds;
        rocket.rotation.set(-p * .56, 0, -p * .10);
        sun.shadow.needsUpdate = !lowQuality;
      } else {
        rocket.position.set(earthLayout.pad.x, rocketBaseY, earthLayout.pad.z);
        rocket.rotation.set(0, 0, 0);
      }
      liftoff.update(flight ? state.mission.flightSeconds : null, lowQuality);
      if (state.speed) time += seconds;
      atmosphere.time.value = time;

      if (follow && flight) {
        position.copy(rocket.position).add(followOffset);
        position.z -= 135 * (state.mission.flightSeconds / scenario.flightSeconds);
        target.copy(rocket.position).y += 15;
      }
      const destination = follow && flight ? { position, target } : transition;
      if (destination) {
        const blend = 1 - Math.exp(-4.75 * seconds);
        camera.position.lerp(destination.position, blend);
        controls.target.lerp(destination.target, blend);
        if (transition && !follow && camera.position.distanceTo(destination.position) < .18) transition = null;
      }
      controls.update();
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1000, 1000);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 1100);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1000, 1000);
      renderer.render(scene, camera);
    },
  };
}
