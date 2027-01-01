import { cues } from '../data/flight.js';
import { falcon } from '../data/vehicles.js';
import { bake, box, cylinder, member, mesh, seeded } from './model-tools.js';
import * as THREE from 'three';

function livery() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1536;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 512, 0);
  [0, .25, .5, .75, 1].forEach((value, i) => gradient.addColorStop(value, i % 2 ? '#f0eee3' : '#e5e6db'));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 1536);
  const random = seeded(701);
  for (let i = 0; i < 9800; i++) {
    context.fillStyle = random() > .5 ? '#767e7410' : '#f9f8ee38';
    context.fillRect(random() * 512, random() * 1536, random() * 4 + 1, 1 + random() * 8);
  }
  for (const fraction of [.125, .236, .328, .416, .504, .583, .672, .735, .856, .889, .957]) {
    const y = (1 - fraction) * canvas.height;
    context.fillStyle = '#7d848047';
    context.fillRect(0, y, 512, 2);
    context.fillStyle = '#fffdf1b0';
    context.fillRect(0, y + 2, 512, 1);
  }
  context.fillStyle = '#344048';
  context.fillRect(0, 107, 512, 24);
  for (const x of [70, 190, 315, 443]) {
    context.save();
    context.translate(x, 695);
    context.rotate(Math.PI / 2);
    context.font = 'bold 51px Arial, sans-serif';
    context.fillStyle = '#233840';
    context.fillText('FALCON 9', 0, 0);
    context.font = 'bold 24px Arial, sans-serif';
    context.fillStyle = '#2c5365';
    context.fillText('INTERPLANETARY', 0, 29);
    context.restore();
  }
  for (const x of [53, 181, 309, 437]) {
    context.fillStyle = '#254554';
    context.fillRect(x, 202, 25, 16);
    context.fillStyle = '#ecece4';
    context.fillRect(x + 2, 204, 21, 12);
    context.fillStyle = '#af5045';
    for (let y = 204; y < 216; y += 3) context.fillRect(x + 2, y, 21, 1);
    context.fillStyle = '#254554';
    context.fillRect(x + 2, 204, 9, 6);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildFalcon(scene, m, ground = scene, vehicle = falcon) {
  const rocket = new THREE.Group();
  scene.add(rocket);
  const r = vehicle.coreDiameterM / 2;
  const octaweb = Boolean(vehicle.firstStageM);
  const split = vehicle.firstStageM ?? 34.54;
  const height = vehicle.heightM;
  const fairingBase = vehicle.fairingBaseM ?? 42.07;
  const fairingRadius = (vehicle.fairingDiameterM ?? vehicle.coreDiameterM) / 2;
  const booster = new THREE.Group();
  const upper = new THREE.Group();
  rocket.add(booster, upper);

  const skin = new THREE.MeshStandardMaterial({ map: livery(), roughness: .46, metalness: .12 });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x303738, roughness: .64, metalness: .24 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x777d76, roughness: .53, metalness: .31 });
  const profile = (octaweb ? [
    [r * .96, 1.25], [r, 1.65], [r, split - 3.2], [r * 1.012, split - 3.1], [r * 1.012, split - 2.96],
    [r, split - 2.85], [r, fairingBase],
    [r, fairingBase + .15], [fairingRadius, fairingBase + 1.85], [fairingRadius, fairingBase + 5.4],
    [fairingRadius * .96, fairingBase + 6.25], [fairingRadius * .84, fairingBase + 7.30],
    [fairingRadius * .66, fairingBase + 8.44], [fairingRadius * .45, fairingBase + 9.40],
    [fairingRadius * .22, fairingBase + 10.25], [.20, height - .08], [0, height],
  ] : [
    [r * .94, 1.05], [r, 1.39], [r, 32.39], [r * 1.015, 32.42], [r * 1.014, 32.56],
    [r, 32.65], [r, 41.9], [r * .95, 42.07], [r * .95, 42.73],
    [r, 42.84], [r, 43.20], [r * .91, 44.06], [r * .77, 45.08],
    [r * .57, 46.14], [r * .45, 46.65], [r * .31, 46.91], [.22, 46.99], [0, height],
  ]).map(([x, y]) => new THREE.Vector2(x, y));
  function lathe(stage, points, start = 0, arc = Math.PI * 2) {
    const geometry = new THREE.LatheGeometry(points, 60, start, arc);
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / height);
    mesh(stage, geometry, skin, 0, 0, 0);
  }
  const seam = new THREE.Vector2(r, split);
  lathe(booster, [...profile.filter(point => point.y < split), seam]);
  lathe(upper, [seam, ...profile.filter(point => point.y > split && point.y <= fairingBase)]);
  const shells = [-1, 1].map((side, i) => {
    const shell = new THREE.Group();
    upper.add(shell);
    lathe(shell, profile.filter(point => point.y >= fairingBase), i * Math.PI, Math.PI);
    return shell;
  });
  const satellite = new THREE.Group();
  upper.add(satellite);
  box(satellite, m.silver, 1.28, 1.55, 1.26, 0, 0, 0);
  const solar = new THREE.MeshStandardMaterial({ color: 0x214a91, metalness: .32, roughness: .36 });
  const panels = [-1, 1].map(side => {
    const hinge = new THREE.Group();
    hinge.position.x = side * .65;
    satellite.add(hinge);
    box(hinge, solar, 1.8, .075, .87, side * .9, 0, 0);
    for (let i = 1; i < 6; i++) box(hinge, m.silver, .016, .079, .85, side * i * .29, 0, 0, false);
    return hinge;
  });
  // A hollow interstage surrounds the vacuum bell before separation.
  const interstageRim = [[r * .91, split - 2.9], [r * .91, split], [r, split]]
    .reverse().map(([radius, y]) => new THREE.Vector2(radius, y));
  mesh(booster, new THREE.LatheGeometry(interstageRim, 48), graphite, 0, 0, 0);
  cylinder(booster, graphite, r * .98, r * .98, .16, 0, split - 2.95, 0, 48);
  cylinder(upper, graphite, r * .999, r * .94, .36, 0, split + .18, 0, 48);
  cylinder(upper, alloy, .63, .49, .43, 0, split - .19, 0, 32);
  for (const height of octaweb ? [2.6, 20.3, split - 3.1, split + 6.5, fairingBase - .3] : [2.26, 17.12, 31.05, 32.55, 37.94, 41.90, 42.03]) {
    cylinder(height < split ? booster : upper, m.silver, r + .02, r + .02, .033, 0, height, 0, 40);
  }
  cylinder(booster, octaweb ? graphite : alloy, r, r * .94, .46, 0, octaweb ? 1.42 : 1.17, 0, 44);
  const positions = octaweb ? [[0, 0], ...Array.from({ length: 8 }, (_, index) => {
    const angle = index * Math.PI / 4;
    return [1.18 * Math.cos(angle), 1.18 * Math.sin(angle)];
  })] : [-.97, 0, .97].flatMap(x => [-.97, 0, .97].map(z => [x, z]));
  for (const [x, z] of positions) {
    cylinder(booster, graphite, .20, octaweb ? .355 : .395, octaweb ? 1.05 : .92, x, octaweb ? .67 : .58, z, 17);
    cylinder(booster, alloy, octaweb ? .365 : .402, octaweb ? .365 : .403, .068, x, .14, z, 17);
    cylinder(booster, m.dark, octaweb ? .315 : .35, octaweb ? .315 : .35, .045, x, .124, z, 14);
    if (octaweb) cylinder(booster, alloy, .12, .12, .45, x + .19, 1.12, z, 12);
  }
  for (const side of [-1, 1]) {
    const cableLength = octaweb ? split - 5 : 29;
    const cable = cylinder(booster, m.silver, .066, .066, cableLength, side * (r - .044), 2.24 + cableLength / 2, .41, 8);
    cable.castShadow = false;
    box(upper, m.steel, .16, 1.6, .18, side * r * .93, fairingBase - 1.77, .64, false);
  }
  const nozzleBase = split - 2.48;
  const nozzleShell = [[.39, split - .3], [.57, split - 1.12], [.88, nozzleBase + .52], [1.08, nozzleBase]]
    .reverse().map(([radius, y]) => new THREE.Vector2(radius, y));
  const nozzleLining = [[1.08, nozzleBase], [1.01, nozzleBase], [.94, nozzleBase + .36],
    [.62, nozzleBase + 1.22], [.30, split - .55], [0, split - .55]]
    .reverse().map(([radius, y]) => new THREE.Vector2(radius, y));
  mesh(upper, new THREE.LatheGeometry(nozzleShell, 48), alloy, 0, 0, 0);
  mesh(upper, new THREE.LatheGeometry(nozzleLining, 48), graphite, 0, 0, 0);
  cylinder(upper, graphite, .4, .4, .06, 0, split - .61, 0, 32);
  bake(booster);
  upper.remove(satellite, ...shells);
  bake(upper);
  upper.add(satellite, ...shells);

  const deck = new THREE.Group();
  const arm = new THREE.Group();
  ground.add(deck, arm);
  const deckLength = octaweb ? 17.7 : 13.1;
  box(deck, m.steel, 5.0, .49, deckLength, 0, .50, -2.35);
  box(deck, m.silver, 4.32, .14, deckLength - .75, 0, .81, -2.35);
  const armLength = octaweb ? 53.8 : 39.1;
  for (let z = octaweb ? -10 : -7.7; z < (octaweb ? 5.5 : 3.3); z += 1.85) for (const x of [-2.05, 2.05]) {
    cylinder(deck, m.dark, .42, .42, .28, x, .43, z, 12).rotation.z = Math.PI / 2;
  }
  for (const x of [-1.23, 1.23]) {
    box(arm, m.steel, .30, armLength, .34, x, .70 + armLength / 2, -2.48);
    box(arm, m.dark, .25, armLength, .25, x, .70 + armLength / 2, -3.58);
    for (let y = 1.15; y < armLength - 2; y += 2.95) {
      member(arm, m.steel, [x, y, -2.49], [x, y + 2.95, -3.58], .13);
      member(arm, m.steel, [x, y, -2.49], [x, y, -3.58], .17);
    }
    for (const y of octaweb ? [5.1, 19.2, 33.2, 49.5] : [5.1, 15.8, 24.9, 34.7]) box(arm, m.steel, .37, .33, .77, x, y, -2.12);
  }
  for (let y = 1.5; y < armLength - 1; y += 3.04) {
    member(arm, m.steel, [-1.23, y, -3.59], [1.23, y + 2.4, -3.59], .12);
    member(arm, m.steel, [-1.23, y, -2.5], [1.23, y, -2.5], .16);
  }
  bake(deck);
  bake(arm);

  return {
    rocket,
    hide() { rocket.visible = arm.visible = deck.visible = false; },
    hideGround() { arm.visible = deck.visible = false; },
    positionOnRail(pose) {
      rocket.visible = pose.visible;
      rocket.position.set(pose.x, pose.y, pose.z);
      rocket.rotation.set(pose.tilt, pose.yaw, 0, 'YXZ');
      arm.visible = deck.visible = true;
      arm.position.copy(rocket.position);
      arm.rotation.set(pose.arm, pose.yaw, 0, 'YXZ');
      deck.position.set(pose.x, (pose.deckY ?? pose.y) - 2.45, pose.z);
      deck.rotation.y = pose.yaw;
    },
    stage(elapsed = 0, { payload = true, holdBooster = false, holdFairing = false } = {}) {
      const separated = !holdBooster && elapsed >= cues.separation;
      const drift = separated ? elapsed - cues.separation : 0;
      booster.position.set(-.95 * drift ** 2, -4.1 * drift - 2.45 * drift ** 2, .5 * drift ** 2);
      booster.rotation.z = .085 * Math.max(0, drift - .55) * THREE.MathUtils.smoothstep(drift, .55, 1.3);
      booster.visible = drift < 10;
      const opening = holdFairing ? 0 : Math.max(0, elapsed - cues.fairing);
      for (const [i, shell] of shells.entries()) {
        const side = i === 0 ? 1 : -1;
        shell.position.set(side * opening ** 1.4, -.19 * opening ** 2, 0);
        shell.rotation.y = side * .08 * opening;
        shell.visible = opening < 9;
      }
      const release = Math.max(0, elapsed - cues.deployment);
      satellite.visible = payload && !holdFairing && elapsed >= cues.fairing;
      satellite.position.set(release * .65, fairingBase + (octaweb ? 2.6 : 1.38) + release * 1.55, release * .7);
      satellite.rotation.y = release * .18;
      for (const [i, panel] of panels.entries()) {
        panel.rotation.z = (i === 0 ? -1 : 1) * (Math.PI / 2) * (1 - Math.min(1, release / 3));
      }
      return {
        trackingY: THREE.MathUtils.lerp(height * .47, (split + height) / 2,
          THREE.MathUtils.smoothstep(drift, 0, 2)) + release * .7,
        plumeY: separated ? nozzleBase : 0,
      };
    },
  };
}
