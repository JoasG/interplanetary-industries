import * as THREE from 'three';
import { earthLayout, rocketBaseY } from '../worlds/earth-layout.js';
import { groundHeight } from '../worlds/earth-terrain.js';
import { bake, box, cylinder, label, member, mesh, seeded } from './model-tools.js';

function setSite(scene, id) {
  const { x, y, z, angle } = earthLayout[id];
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = angle;
  group.userData.facility = id;
  scene.add(group);
  return group;
}

function surfacing(group, m, w, d, x = 0, z = 0) {
  box(group, m, w, 0.12, d, x, 0.02, z, false);
}

function gantry(group, m) {
  const x = -6.8, z = -0.5;
  box(group, m.slab, 7.4, 1.2, 7.8, x, .6, z);
  const corners = [[-1.6, -1.65], [-1.6, 1.65], [1.6, 1.65], [1.6, -1.65]];
  const at = (index, y) => [x + corners[index][0], y, z + corners[index][1]];
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    member(group, m.steel, at(side, 1), at(side, 49.5), 0.29);
    for (let y = 2; y < 48; y += 4.2) {
      member(group, m.steel, at(side, y), at(next, y), 0.19);
      member(group, m.steel, at(side, y), at(next, y + 4.2), 0.13);
      member(group, m.steel, at(side, y + 4.2), at(next, y), 0.13);
    }
  }
  for (const height of [9, 21, 33, 45]) {
    box(group, m.dark, 4.4, .18, 4.4, x, height, z);
    box(group, m.yellow, 4.5, .08, .1, x, height + 1.03, z + 2.2);
  }
  for (const height of [12, 31, 44]) {
    member(group, m.dark, [x, height, z], [-2.1, height, z], 0.38);
    member(group, m.steel, [x + 1.5, height - 2, z], [-2.1, height, z], 0.22);
  }
  member(group, m.steel, [x, 47, z], [x, 53.8, z], .14, true);
  box(group, m.hazard, 0.28, 0.28, 0.28, x, 53.9, z);
  member(group, m.pipe, [x - 1.97, 1, z], [x - 1.97, 46, z], .15, true);
}

function launchPad(scene, m) {
  const group = setSite(scene, 'pad');
  surfacing(group, m.concrete, 74, 66);
  for (const x of [-35, 35]) surfacing(group, m.yellow, .19, 62, x, 0);
  for (const z of [-31, 31]) surfacing(group, m.yellow, 70, .19, 0, z);
  for (let x = -30; x <= 30; x += 6) {
    for (const z of [-27, 27]) box(group, m.slab, .07, .018, 6, x, .092, z, false);
  }
  box(group, m.slab, 30, .65, 20, -1, .34, 0);
  box(group, m.dark, 4.6, .72, 18, 0, .66, 3.2);
  for (const x of [-4.3, 4.3]) box(group, m.slab, 3.5, 1.92, 7.1, x, 1.4, 0);
  cylinder(group, m.dark, 2.65, 2.95, .65, 0, rocketBaseY - earthLayout.pad.y - .325, 0, 28);
  for (const x of [-2.33, 2.33]) for (const z of [-2.33, 2.33]) box(group, m.steel, .62, .45, .62, x, 2.61, z);
  for (let i = 0; i < 10; i++) box(group, m.yellow, .42, .027, .18, -4.5 + i, .105, 12, false);
  gantry(group, m);

  box(group, m.zinc, 9.5, 3.1, 5, 23, 1.56, -20);
  box(group, m.roof, 10, .22, 5.55, 23, 3.16, -20);
  box(group, m.dark, 1.7, 2.45, .11, 24.7, 1.25, -17.45);
  label(group, 'LC–01', { width: 3.4, height: .66, x: 21.9, y: 2.38, z: -17.43 });
  for (const [x, z] of [[-32, -25], [32, -25], [30, 25]]) {
    cylinder(group, m.steel, .09, .16, 13, x, 6.5, z, 8);
    box(group, m.dark, 1.18, .22, .45, x, 12.8, z);
    box(group, m.whiteLine, .86, .10, .10, x, 12.73, z + .24);
  }
  fence(group, m, [-37, -33], [37, -33]);
  fence(group, m, [-37, -33], [-37, 33]);
  bake(group);
  return group;
}

function fence(group, m, [x1, z1], [x2, z2]) {
  const posts = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 4.3);
  for (let i = 0; i <= posts; i++) {
    const p = i / posts;
    box(group, m.steel, .085, 2.3, .085, THREE.MathUtils.lerp(x1, x2, p), 1.18,
      THREE.MathUtils.lerp(z1, z2, p));
  }
  for (const y of [.23, 1.18, 2.24]) member(group, m.steel, [x1, y, z1], [x2, y, z2], .035);
}

function tankFarm(scene, m) {
  const group = setSite(scene, 'propellant');
  surfacing(group, m.concrete, 57, 48);
  for (const x of [-23, 23]) box(group, m.slab, .6, .44, 44, x, .25, 0);
  for (const z of [-22, 22]) box(group, m.slab, 46, .44, .6, 0, .25, z);
  for (const [x, height, radius] of [[-15, 13, 3.45], [-5, 15.5, 3.45], [5, 15.5, 3.45], [15, 12.5, 3.15]]) {
    cylinder(group, m.slab, radius + .5, radius + .55, .43, x, .22, -9);
    cylinder(group, m.tank, radius, radius, height, x, height / 2 + .4, -9, 32);
    cylinder(group, m.tank, radius * .55, radius, 1.32, x, height + 1.06, -9, 32);
    for (const y of [2.4, height - .7]) cylinder(group, m.silver, radius + .035, radius + .035, .12, x, y, -9, 32);
    member(group, m.pipe, [x, height + 1.74, -9], [x, height + 1.74, -5.21], .15, true);
    member(group, m.pipe, [x, height + 1.74, -5.21], [x, 1.45, -5.21], .15, true);
    member(group, m.pipe, [x, 1.45, -5.21], [x, 1.45, 0], .15, true);
  }
  for (const [x, z] of [[-12, 10], [-12, 16], [7, 10], [7, 16]]) {
    cylinder(group, m.tank, 1.39, 1.39, 9.2, x, 1.85, z).rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      mesh(group, new THREE.SphereGeometry(1.38, 12, 8), m.tank, x + side * 4.58, 1.85, z).scale.x = .55;
      box(group, m.slab, .7, .8, 2.25, x + side * 2.82, .42, z);
    }
  }
  for (const y of [1.42, 1.86]) {
    member(group, m.pipe, [-28, y, 0], [20, y, 0], .14, true);
    member(group, m.pipe, [20, y, 0], [20, y, 17], .14, true);
  }
  for (let x = -24; x <= 20; x += 5.5) box(group, m.steel, .22, 1.8, .36, x, .9, 0);
  box(group, m.dark, 6.8, 2.7, 4.5, 16, 1.39, 14);
  label(group, 'PROPELLANT', { width: 4.4, height: .8, x: 16, y: 1.9, z: 16.27 });
  fence(group, m, [-26, -23], [25, -23]);
  fence(group, m, [25, -23], [25, 23]);
  bake(group);
  return group;
}

function shed(group, m, width, height, depth, x, z, title) {
  box(group, m.slab, width + 1.7, .62, depth + 2.2, x, .32, z);
  box(group, m.zinc, width, height, depth, x, height / 2 + .5, z);
  const slope = .047;
  for (const side of [-1, 1]) {
    const roof = box(group, m.roof, width / 2 + .59, .25, depth + 1.52, x + side * width / 4,
      height + .6 + width * slope / 4, z);
    roof.rotation.z = -side * slope;
    box(group, m.silver, .23, .38, depth + 1.62, x + side * (width / 2 + .24), height + .61, z);
  }
  box(group, m.silver, .47, .28, depth + 1.58, x, height + .72 + width * slope / 2, z);
  const front = z + depth / 2;
  const doorW = width * .59, doorH = height * .63;
  box(group, m.dark, doorW + .7, doorH + .45, .32, x, doorH / 2 + .6, front);
  box(group, m.steel, doorW, doorH, .3, x, doorH / 2 + .51, front + .15);
  for (let y = .8; y < doorH + .5; y += .72) box(group, m.silver, doorW, .025, .04, x, y, front + .31, false);
  for (const side of [-1, 1]) {
    const edge = x + side * width / 2;
    box(group, m.dark, .15, height - .38, .20, edge, height / 2 + .57, front + .09);
    box(group, m.glass, .13, 1.55, depth * .81, edge, height * .77, z);
    for (let dz = -depth * .40; dz < depth * .46; dz += 4.3) {
      box(group, m.silver, .22, height - .4, .15, edge, height / 2 + .73, z + dz);
    }
    const post = x + side * (doorW / 2 + .8);
    box(group, m.hazard, .17, 1.3, .17, post, .72, front + .85);
    box(group, m.dark, 1.27, 2.3, .23, x + side * (width / 2 - 2.45), 1.67, front + .09);
  }
  if (title) label(group, title, {
    width: width * .64, height: width * .12, x, y: height - .75, z: front + .17,
  });
}

function assemblyHall(scene, m) {
  const group = setSite(scene, 'assembly');
  surfacing(group, m.concrete, 88, 98, 1, 11);
  shed(group, m, 38, 15, 55, 0, -5, 'VEHICLE INTEGRATION');
  shed(group, m, 14, 7, 35, 28, -5, 'WORKSHOP');
  for (const z of [1, -8, -16]) {
    box(group, m.steel, 3.1, .83, 2.5, 6, 16.85, z);
    box(group, m.dark, 2.8, .14, 2.2, 6, 17.33, z);
  }
  for (const x of [-6.4, 6.4]) {
    box(group, m.yellow, .17, .01, 24, x, .09, 35, false);
    for (let z = 48; z < 57; z += 1.08) box(group, m.whiteLine, 3.1, .02, .11, x, .095, z, false);
  }
  const trailer = new THREE.Group();
  trailer.position.set(-20.5, .10, 39);
  trailer.rotation.y = .32;
  group.add(trailer);
  box(trailer, m.dark, 2.85, .46, 16.7, 0, .87, 0);
  box(trailer, m.silver, 2.62, .18, 16.5, 0, 1.17, 0);
  for (const z of [-5.8, -4.4, 5.75]) for (const x of [-1.14, 1.14]) {
    cylinder(trailer, m.tire, .53, .53, .33, x, .54, z, 12).rotation.z = Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    box(group, i % 2 ? m.hazard : m.silver, 2.3, 2.44, 5.7, 30 + (i % 3) * 2.65, 1.3, 26 + Math.floor(i / 3) * 6.6);
  }
  bake(group);
  return group;
}

function road(group, material, waypoints, width, height) {
  const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 3.4)).map(({ x, z }) => [x, z]);
  const positions = [], uvs = [], indices = [];
  let distance = 0;
  for (const [i, point] of points.entries()) {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const [x, z] = point;
    if (i) distance += Math.hypot(x - before[0], z - before[1]);
    const d = Math.hypot(after[0] - before[0], after[1] - before[1]);
    const dx = (after[1] - before[1]) * width / (2 * d);
    const dz = -(after[0] - before[0]) * width / (2 * d);
    for (const side of [-1, 1]) {
      const px = x + dx * side, pz = z + dz * side;
      positions.push(px, height(px, pz), pz);
      uvs.push(side === -1 ? 0 : width / 9, distance / 9);
    }
    if (i) indices.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i, 2 * i + 1, 2 * i - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Road strips can run in either direction.
  material.side = THREE.DoubleSide;
  mesh(group, geometry, material, 0, 0, 0, false);
}

function car(group, m, color, x, z, angle, truck = false) {
  const model = new THREE.Group();
  model.position.set(x, .12, z);
  model.rotation.y = angle;
  group.add(model);
  const length = truck ? 5.85 : 4.12;
  const width = truck ? 2.18 : 1.77;
  box(model, color, width, truck ? .73 : .55, length, 0, .59, 0);
  box(model, m.glass, width * .86, .42, length * .53, 0, 1.03, -.29);
  box(model, color, width * .89, .09, length * .40, 0, 1.28, -.41);
  box(model, m.dark, width * .94, .18, .08, 0, .51, -length / 2);
  for (const side of [-1, 1]) {
    for (const axle of [-.32, .32]) {
      cylinder(model, m.tire, .32, .32, .23, side * width * .47, .35, length * axle, 10).rotation.z = Math.PI / 2;
    }
    box(model, m.whiteLine, .34, .15, .06, side * width * .35, .63, -length / 2 - .03);
    box(model, m.hazard, .28, .12, .06, side * width * .37, .63, length / 2 + .03);
  }
}

function infrastructure(scene, m) {
  const group = new THREE.Group();
  group.position.y = 1.65;
  scene.add(group);
  const height = (x, z) => groundHeight(x, z) - group.position.y + .115;
  road(group, m.asphalt, [[-126, -24], [-126, -14], [-122, -6], [-112, 1], [-84, 7], [-58, 11],
    [-24, 16], [15, 22], [28, 25], [42, 30], [69, 34], [122, 34], [147, 32], [167, 28]], 10, height);
  road(group, m.asphalt, [[15, 19], [19, 34], [20, 55], [18, 81], [15, 115], [18, 132], [23, 143], [29, 160],
    [36, 185], [47, 215], [56, 240], [66, 275], [85, 335], [103, 398], [119, 452],
    [135, 515], [151, 580], [169, 650], [185, 720]], 9.3, height);
  road(group, m.asphalt, [[-48, 13], [-45, 5], [-37, -2], [-27, -7], [-22, -15], [-21, -28]], 7.2, height);
  for (let i = 0; i < 16; i++) {
    const x = -110 + i * 7.5;
    const z = x < -85 ? 1 + (x + 112) * .21 : 7 + (x + 84) * .15;
    box(group, m.yellow, 3.5, .012, .12, x, .129, z, false).rotation.y = -.16;
  }
  for (let i = 0; i < 10; i++) box(group, m.yellow, .12, .012, 3.25, 19.5 - i * .42, .129, 41 + i * 8, false);
  road(group, m.asphaltDark, [[-58, 12], [-59, 26], [-58, 38], [-53, 49], [-47, 53]], 6.7, height);
  road(group, m.asphaltDark, [[-112, 6], [-112, 21], [-110, 30], [-104, 42]], 5.9, height);
  road(group, m.asphaltDark, [[122, 34], [135, 36], [142, 43], [150, 51], [175, 53]], 6.4, height);
  surfacing(group, m.asphaltDark, 50, 37, -34, 68);
  surfacing(group, m.concrete, 38, 33, -95, 55);
  const office = new THREE.Group();
  office.position.set(-96, 0, 52);
  office.rotation.y = .08;
  group.add(office);
  shed(office, m, 25, 4.75, 12, 0, 0, null);
  box(office, m.glass, 16.8, .97, .35, 0, 3.68, 6.13);
  label(office, 'OPERATIONS', { width: 6.3, height: 1.1, x: 0, y: 4.94, z: 6.18 });
  const random = seeded(180);
  const paint = [m.tank, m.glass, m.dark, m.silver, m.hazard];
  for (const z of [55.5, 79.5]) {
    for (let row = 0; row <= 13; row++) {
      const x = -56 + row * 3.36;
      box(group, m.whiteLine, .085, .012, 5.4, x - 1.5, .091, z, false);
      if (random() > .36) car(group, m, paint[Math.floor(random() * paint.length)], x, z, (z > 60 ? 0 : Math.PI), random() > .84);
    }
  }
  const utility = new THREE.Group();
  utility.position.set(155, 0, 60);
  utility.rotation.y = -.07;
  group.add(utility);
  surfacing(utility, m.concrete, 33, 25);
  shed(utility, m, 15, 5.4, 8, 1.8, 2, 'GROUND SERVICES');
  for (const [x, z] of [[-11, 5], [-11, -1], [12, -5]]) {
    box(utility, m.steel, 3.25, 2.65, 2.65, x, 1.37, z);
    box(utility, m.silver, 3.36, .12, 2.75, x, 2.76, z);
  }
  for (const x of [-16, 16]) fence(utility, m, [x, -12], [x, 12]);
  car(group, m, m.tank, -102, 62, Math.PI / 2, true);
  car(group, m, m.silver, -77, 9.5, 1.43, true);
  car(group, m, m.tank, 152, 49, 1.6);
  car(group, m, m.glass, 146, 44, .03);
  car(group, m, m.tank, 34, 57, -.2, true);
  for (const [x, z] of [[-61, 58], [-8, 53], [-61, 80], [-8, 80], [41, 22], [-71, 2]]) {
    cylinder(group, m.steel, .067, .13, 8.3, x, 4.2, z, 8);
    member(group, m.steel, [x, 8.3, z], [x, 8.5, z + 1.6], .066, true);
    box(group, m.dark, .31, .12, .64, x, 8.47, z + 1.64);
  }
  for (const y of [1.05, 1.45]) member(group, m.pipe, [-72, y, -49], [-42, y, -49], .14, true);
  for (let x = -71; x < -42; x += 6) box(group, m.steel, .18, 1.53, .35, x, .76, -49);
  fence(group, m, [-117, 41], [-117, 70]);
  fence(group, m, [-117, 70], [-71, 70]);
  bake(group);
}

export function buildSpaceport(scene, materials) {
  infrastructure(scene, materials);
  return {
    pad: launchPad(scene, materials),
    propellant: tankFarm(scene, materials),
    assembly: assemblyHall(scene, materials),
  };
}
