import * as THREE from 'three';
import { earthLayout, launchRail } from '../worlds/earth-layout.js';
import { bake, box, cylinder, label, member, mesh, seeded } from './model-tools.js';
import { buildTransport } from './transport.js';

function subgroup(parent, x = 0, z = 0, angle = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = angle;
  parent.add(group);
  return group;
}

function setSite(scene, id) {
  const { x, y, z, angle } = earthLayout[id];
  const body = subgroup(scene, x, z, angle);
  body.position.y = y;
  body.userData.facility = id;
  return { body, details: subgroup(body) };
}

function finish({ body, details }) {
  // Detail geometry stays separate so distant campuses need only their major forms.
  body.remove(details);
  bake(body);
  bake(details);
  body.add(details);
  return body;
}

function pavement(group, material, width, depth, x = 0, z = 0) {
  box(group, material, width, .13, depth, x, .058, z, false);
}

function apron(group, material, points, height = .09) {
  const contour = points.map(([x, z]) => new THREE.Vector2(x, -z));
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(contour));
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 13, pos.getZ(i) / 13);
  mesh(group, geometry, material, 0, height, 0, false);
}

function car(group, m, color, x, z, angle, truck = false) {
  const model = subgroup(group, x, z, angle);
  model.position.y = .14;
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

function parking(group, m, x, z, count, angle, seed) {
  const lot = subgroup(group, x, z, angle);
  pavement(lot, m.asphaltDark, count * 2.96 + 5.4, 17.6);
  const random = seeded(seed);
  const colors = [m.tank, m.glass, m.dark, m.silver, m.roofWarm, m.hazard];
  for (const row of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 2.96;
      box(lot, m.whiteLine, .077, .012, 4.4, offset - 1.46, .133, row * 5.85, false);
      if (random() > .33) car(lot, m, colors[Math.floor(random() * colors.length)],
        offset + (random() - .5) * .32, row * 5.49, row === 1 ? 0 : Math.PI, random() > .87);
    }
  }
}

function lamp(group, m, x, z, height = 8) {
  cylinder(group, m.steel, .064, .14, height, x, height / 2, z, 8);
  member(group, m.steel, [x, height, z], [x, height + .25, z + 1.48], .067, true);
  box(group, m.dark, .35, .15, .62, x, height + .24, z + 1.5);
}

function fence(group, m, [x1, z1], [x2, z2]) {
  const posts = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 4.9);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    box(group, m.steel, .078, 2.12, .078, THREE.MathUtils.lerp(x1, x2, t), 1.07,
      THREE.MathUtils.lerp(z1, z2, t));
  }
  for (const y of [.19, 1.08, 2.08]) member(group, m.steel, [x1, y, z1], [x2, y, z2], .028);
}

function lattice(group, m, x, z, height) {
  const foot = 1.35;
  const corners = [[-foot, -foot], [-foot, foot], [foot, foot], [foot, -foot]];
  const at = (index, y) => [x + corners[index][0] * (1 - .73 * y / height), y, z + corners[index][1] * (1 - .73 * y / height)];
  box(group, m.slab, 4.1, .52, 4.1, x, .24, z);
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    member(group, m.steel, at(side, .45), at(side, height), .145);
    for (let y = 1.4; y < height - 3.8; y += 3.65) {
      member(group, m.steel, at(side, y), at(next, y), .095);
      member(group, m.steel, at(side, y), at(next, y + 3.65), .071);
    }
  }
  cylinder(group, m.hazard, .27, .33, 1.14, x, height + .18, z, 8);
  cylinder(group, m.silver, .043, .072, 3.5, x, height + 1.91, z, 8);
}

function launchPad(scene, m) {
  const site = setSite(scene, 'pad');
  const { body, details } = site;
  apron(body, m.concrete, [[-58, -31], [-39, -49], [44, -48], [60, -26], [57, 34], [39, 43],
    [17, 43], [9, 54], [-13, 54], [-22, 38], [-56, 32]]);
  pavement(body, m.asphaltDark, 50, 26, 38, 29);
  box(body, m.slab, 23.5, 1.08, 29.5, 0, .62, -5.6);
  box(body, m.dark, 8.2, .22, 28.5, 0, 1.19, -10.0);
  for (const x of [-5.3, 5.3]) box(body, m.concrete, 2.5, 2.38, 19.5, x, 1.18, -.4);
  const rim = launchRail.deckY - earthLayout.pad.y;
  cylinder(body, m.steel, 3.18, 3.62, .83, 0, rim - .415, 0, 27);
  cylinder(body, m.dark, 2.69, 3.18, .26, 0, rim - .13, 0, 27);
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) box(details, m.silver, .49, .49, .68, x, rim - .15, z);
  for (const x of [-10.2, 10.2]) {
    box(details, m.yellow, .12, .02, 25, x, .112, 14, false);
    box(details, m.steel, .26, .47, 11, x, 1.48, -.6);
  }
  for (const [x, z, h] of [[-45, -37, 37], [46, -34, 39], [41, 28, 35], [-45, 28, 36]]) lattice(body, m, x, z, h);
  for (const [x, z] of [[-35, -17], [30, 15], [21, 33]]) lamp(details, m, x, z, 9.5);

  const support = subgroup(body, 36, 7, .12);
  shed(support, support, m, 13, 4.1, 8.6, 0, 0, 'LC–01');
  fence(details, m, [-57, -34], [-42, -50]);
  fence(details, m, [-42, -50], [47, -49]);
  fence(details, m, [-57, -34], [-60, 33]);
  fence(details, m, [47, -49], [61, -28]);
  for (const [x, z] of [[-35, -30], [33, -16], [27, 21]]) {
    box(body, m.slab, 4.6, .73, 2.9, x, .4, z);
    box(details, m.steel, 3.4, 1.11, 2.1, x, 1.26, z);
  }
  car(details, m, m.tank, 49, 26, 1.57, true);
  return finish(site);
}

function tankFarm(scene, m) {
  const site = setSite(scene, 'propellant');
  const { body, details } = site;
  apron(body, m.concrete, [[-29, -21], [-20, -27], [28, -24], [27, 21], [10, 25], [-30, 20]]);
  for (const x of [-24, 23]) box(body, m.slab, .68, .69, 42, x, .36, -1.2);
  for (const z of [-22, 20]) box(body, m.slab, 47, .69, .68, -.5, .36, z);
  for (const [x, h, r] of [[-14, 14.8, 3.45], [-4.6, 15.6, 3.45], [5.1, 13.2, 3.32], [14.5, 10.1, 2.94]]) {
    cylinder(body, m.slab, r + .38, r + .52, .47, x, .24, -10);
    cylinder(body, m.tank, r, r, h, x, h / 2 + .45, -10, 31);
    mesh(body, new THREE.SphereGeometry(r, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2),
      m.tank, x, h + .45, -10).scale.y = .38;
    for (const y of [2.4, h - .64]) cylinder(details, m.silver, r + .038, r + .038, .10, x, y, -10, 30);
    member(details, m.pipe, [x, h + .63, -10 + r], [x, 1.45, -10 + r], .125, true);
    member(details, m.pipe, [x, 1.45, -10 + r], [x, 1.45, 0], .13, true);
  }
  for (const [x, z, length] of [[-12, 8, 9.7], [-12, 14, 9.7], [5, 11, 10.6]]) {
    cylinder(body, m.tank, 1.42, 1.42, length, x, 1.86, z).rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      mesh(body, new THREE.SphereGeometry(1.42, 15, 10), m.tank, x + side * length / 2, 1.86, z).scale.x = .55;
      box(body, m.slab, .72, .85, 2.25, x + side * 2.87, .43, z);
    }
  }
  for (const y of [1.42, 1.86]) {
    member(details, m.pipe, [-28, y, 0], [20, y, 0], .16, true);
    member(details, m.pipe, [20, y, 0], [20, y, 17], .14, true);
  }
  for (let x = -24; x <= 20; x += 5.5) box(details, m.steel, .24, 1.79, .37, x, .91, 0);
  box(body, m.dark, 6.8, 2.7, 4.5, 16, 1.39, 14);
  label(details, 'GROUND SYSTEMS', { width: 5.5, height: .9, x: 16, y: 1.9, z: 16.27 });
  fence(details, m, [-27, -25], [28, -25]);
  fence(details, m, [28, -25], [28, 23]);
  return finish(site);
}

function shed(group, details, m, width, height, depth, x, z, title, { doorOpen = false, roof = m.roof } = {}) {
  const front = z + depth / 2;
  const doorW = Math.min(width * .52, doorOpen ? 15.2 : 29);
  const doorH = height * .64;
  box(group, m.slab, width + .85, .39, depth + 1.3, x, .20, z);
  if (doorOpen) {
    const wall = (width - doorW) / 2;
    for (const side of [-1, 1]) {
      box(group, m.zinc, .46, height, depth, x + side * width / 2, height / 2 + .39, z);
      box(group, m.zinc, wall, height, .5, x + side * (doorW / 2 + wall / 2), height / 2 + .39, front);
    }
    box(group, m.zinc, width, height, .44, x, height / 2 + .39, z - depth / 2);
    box(group, m.zinc, doorW, height - doorH, .5, x, (height + doorH) / 2 + .39, front);
    box(group, m.dark, width - .75, .035, depth - .48, x, .42, z - .25, false);
    for (const side of [-1, 1]) box(details, m.yellow, .19, doorH, .31, x + side * (doorW / 2 - .1), doorH / 2 + .39, front + .17);
  } else {
    box(group, m.zinc, width, height, depth, x, height / 2 + .39, z);
    box(group, m.dark, doorW + .7, doorH + .45, .32, x, doorH / 2 + .41, front);
    box(group, m.steel, doorW, doorH, .30, x, doorH / 2 + .39, front + .145);
    for (let y = .74; y < doorH + .34; y += .58) box(details, m.silver, doorW, .025, .04, x, y, front + .312, false);
  }
  const slope = .069;
  for (const side of [-1, 1]) {
    const canopy = box(group, roof, width / 2 + .57, .21, depth + 1.48, x + side * width / 4,
      height + .48 + width * slope / 4, z);
    canopy.rotation.z = -side * slope;
    box(group, m.silver, .19, .28, depth + 1.49, x + side * (width / 2 + .23), height + .41, z);
    const edge = x + side * width / 2;
    box(details, m.steel, .23, height - .36, .12, edge, height / 2 + .49, front + .18);
    if (height > 6) box(details, m.glass, .13, height * .081, depth * .77, edge + side * .24, height * .77, z);
    for (let dz = -depth * .39; dz < depth * .46; dz += 5.5) {
      box(details, m.silver, .2, height - .47, .12, edge + side * .25, height / 2 + .55, z + dz);
    }
    box(details, m.hazard, .15, 1.13, .15, x + side * (doorW / 2 + .71), .69, front + .81);
    box(details, m.dark, 1.23, 2.19, .20, x + side * (width / 2 - 2.18), 1.53, front + .09);
  }
  box(group, m.silver, .41, .26, depth + 1.48, x, height + .55 + width * slope / 2, z);
  if (title) label(details, title, {
    width: Math.min(width * .64, 27), height: Math.min(width * .106, 4.3),
    x, y: height - .45, z: front + .272,
  });
  return { roofY: height + .7 + width * slope / 2, front };
}

function roofEquipment(group, m, x, y, z) {
  box(group, m.silver, 3.05, .69, 2.1, x, y + .27, z);
  box(group, m.dark, 2.80, .11, 1.78, x, y + .63, z);
  for (const side of [-1, 1]) cylinder(group, m.steel, .49, .49, .067, x + side * .71, y + .719, z, 12);
}

function container(group, m, x, z, material) {
  box(group, material, 2.44, 2.57, 6.05, x, 1.38, z);
  for (const side of [-1, 1]) box(group, m.silver, .115, 2.57, .085, x + side * 1.12, 1.38, z + 3.036);
}

function assemblyHall(scene, m) {
  const site = setSite(scene, 'assembly');
  const { body, details } = site;
  apron(body, m.concrete, [[-58, -33], [-37, -49], [41, -48], [64, -25], [61, 58],
    [36, 63], [19, 62], [-14, 78], [-55, 66]]);
  const main = shed(body, details, m, 49, 13.8, 69, 0, 0, 'HORIZONTAL INTEGRATION', { doorOpen: true });
  const utility = subgroup(body, 35, -9, -.11);
  const utilityDetail = subgroup(details, 35, -9, -.11);
  shed(utility, utilityDetail, m, 15.8, 6.4, 35, 0, 0, 'WORKSHOP', { roof: m.roofWarm });
  for (const z of [-22, -9, 12, 23]) roofEquipment(details, m, 1.8, main.roofY - .1, z);
  for (const x of [-6.4, 6.4]) {
    box(details, m.yellow, .15, .016, 24, x, .115, 49, false);
    for (let z = 57; z < 64; z += 1.06) box(details, m.whiteLine, 2.5, .014, .11, x, .114, z, false);
  }
  for (const [x, z] of [[-34, 21], [-37, 21], [-40, 21], [45, 36], [48, 36]]) container(details, m, x, z, x % 2 ? m.hazard : m.silver);
  parking(details, m, -36, -20, 7, .10, 314);
  car(details, m, m.tank, 28, 33, .85, true);
  lamp(details, m, -29, 34, 9.1);
  lamp(details, m, 37, 40);
  return finish(site);
}

function factory(scene, m) {
  const site = setSite(scene, 'factory');
  const { body, details } = site;
  apron(body, m.asphaltDark, [[-128, -60], [-100, -84], [70, -84], [119, -65],
    [128, -26], [116, 87], [77, 102], [-99, 103], [-133, 71]]);
  pavement(body, m.concrete, 172, 65, -5, 35);
  const hall = shed(body, details, m, 98, 14.3, 73, -45, -19, 'BAYLINE MANUFACTURING');
  shed(body, details, m, 51, 10.3, 62, 53, -20, 'STAGE SYSTEMS', { roof: m.roofWarm });
  const annex = subgroup(body, 93, -23, .14);
  const annexDetail = subgroup(details, 93, -23, .14);
  shed(annex, annexDetail, m, 16, 6.1, 36, 0, 0, 'RECEIVING');
  const office = subgroup(body, -72, 39, -.13);
  const officeDetail = subgroup(details, -72, 39, -.13);
  shed(office, officeDetail, m, 40, 5.1, 15, 0, 0, 'ENGINEERING', { roof: m.roofWarm });
  box(officeDetail, m.glass, 29, 1.22, .31, 0, 3.7, 7.72);

  for (const x of [-76, -59, -35, -18]) roofEquipment(details, m, x, hall.roofY - .92, -25);
  for (const z of [-37, -20, -2]) roofEquipment(details, m, 53, 12.60, z);
  parking(details, m, -81, 75, 14, -.11, 294);
  parking(details, m, -23, 76, 11, .13, 431);
  parking(details, m, 68, 67, 11, .07, 917);
  for (const [x, z] of [[-107, 40], [-44, 70], [8, 63], [45, 58], [96, 48], [108, -43]]) lamp(details, m, x, z, 9);
  for (const [x, z] of [[28, 45], [31, 45], [34, 45], [88, 17], [91, 17], [98, 24]]) container(details, m, x, z, x % 2 ? m.roofWarm : m.hazard);
  for (const [x, z, yaw] of [[15, 34, 0], [89, 49, .69], [108, -1, -.43]]) car(details, m, m.tank, x, z, yaw, true);
  fence(details, m, [-99, -86], [67, -86]);
  fence(details, m, [67, -86], [124, -66]);
  return finish(site);
}

function berm(group, m, x, z, width, depth, height, angle) {
  const hill = subgroup(group, x, z, angle);
  const ground = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
  const positions = ground.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const size = y > 0 ? .50 : 1;
    positions.setXYZ(i, positions.getX(i) * size * width / 2, (y + .5) * height, positions.getZ(i) * size * depth / 2);
  }
  ground.computeVertexNormals();
  mesh(hill, ground, m.turf, 0, 0, 0, false);
}

function engineRange(scene, m) {
  const site = setSite(scene, 'test');
  const { body, details } = site;
  apron(body, m.gravel, [[-109, -55], [-76, -79], [26, -76], [101, -50], [106, 40], [62, 79], [-89, 76], [-114, 43]]);
  pavement(body, m.concrete, 44, 47, -23, -35);
  pavement(body, m.asphalt, 75, 14, -5, 35);
  berm(body, m, -80, -31, 26, 81, 6.2, .16);
  berm(body, m, 21, -64, 88, 24, 7.1, -.09);
  berm(body, m, 43, 9, 32, 63, 5.0, -.38);
  const stand = subgroup(body, -24, -41, 0);
  for (const x of [-6.9, 6.9]) {
    box(stand, m.slab, 2.9, 6.9, 14.3, x, 3.45, 0);
    box(stand, m.steel, 1.24, 5.2, 1.41, x, 9.1, -3);
  }
  box(stand, m.dark, 11.6, .28, 16.7, 0, .27, 3);
  box(stand, m.steel, 15.1, 1.04, 4.4, 0, 11.58, -3);
  box(stand, m.roofWarm, 16.4, .31, 8.2, 0, 12.27, -2.5);
  for (const x of [-6, 6]) {
    member(details, m.silver, [x - 24, 2.9, -34], [x - 24, 2.9, -19], .17, true);
    member(details, m.steel, [x - 24, 2.9, -19], [x - 24, 7.9, -41], .21);
  }
  const control = subgroup(body, 57, 44, -.14);
  const controlDetail = subgroup(details, 57, 44, -.14);
  shed(control, controlDetail, m, 28, 5.1, 16, 0, 0, 'RANGE CONTROL', { roof: m.roofWarm });
  shed(body, details, m, 24, 6.1, 21, -62, 52, 'MERLIN SERVICE');
  parking(details, m, 55, 63, 8, -.14, 607);
  for (const [x, z] of [[-58, -33], [8, -24], [34, 48]]) lamp(details, m, x, z);
  for (const x of [18, 24, 30]) {
    cylinder(body, m.tank, 1.58, 1.58, 7.35, x, 2, -15, 19).rotation.z = Math.PI * .5;
    for (const end of [-1, 1]) mesh(body, new THREE.SphereGeometry(1.57, 14, 8), m.tank, x + end * 3.7, 2, -15).scale.x = .47;
  }
  fence(details, m, [-102, -55], [-80, -79]);
  fence(details, m, [-80, -79], [22, -79]);
  fence(details, m, [22, -79], [104, -49]);
  car(details, m, m.hazard, -49, 37, .81, true);
  return finish(site);
}

export function buildSpaceport(scene, materials, surfaceHeight) {
  buildTransport(scene, materials, surfaceHeight);
  const sites = {
    pad: launchPad(scene, materials), propellant: tankFarm(scene, materials),
    assembly: assemblyHall(scene, materials), factory: factory(scene, materials), test: engineRange(scene, materials),
  };
  return {
    sites: Object.values(sites),
    update(camera, preset) {
      for (const group of Object.values(sites)) group.children.at(-1).visible =
        camera.position.distanceTo(group.position) < preset.detailDistance;
    },
  };
}
