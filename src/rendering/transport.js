import * as THREE from 'three';
import { launchRail, roadCurves } from '../worlds/earth-layout.js';
import { bake, box, mesh } from './model-tools.js';

function strip(parent, material, points, left, right, elevation, skip = null) {
  const positions = [], uv = [], indices = [];
  let distance = 0;
  for (const [i, point] of points.entries()) {
  const before = points[Math.max(0, i - 1)];
  const after = points[Math.min(points.length - 1, i + 1)];
  if (i) distance += point.distanceTo(before);
  const length = Math.hypot(after.x - before.x, after.z - before.z);
  const dx = (after.z - before.z) / length, dz = -(after.x - before.x) / length;
  for (const offset of [left, right]) {
    const x = point.x + dx * offset, z = point.z + dz * offset;
    positions.push(x, elevation(x, z, offset, point), z);
    uv.push(offset / 4, distance / 4);
  }
  const a = i * 2 - 2;
  if (i && (!skip || !skip(distance))) indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(parent, geometry, material, 0, 0, 0, false);
}

const roadJunctions = new Map();
for (const road of roadCurves) for (const id of [road.from, road.to]) {
  const junction = roadJunctions.get(id) ?? { count: 0, width: 0 };
  junction.count++;
  junction.width = Math.max(junction.width, road.width);
  roadJunctions.set(id, junction);
}

function junctionSurface(parent, material, center, width, surfaceHeight) {
  // A road strip ends perpendicular to its own heading. Fill the wedge where
  // strips with different headings meet, keeping the patch below lane paint.
  const geometry = new THREE.CircleGeometry(width / 2, 20).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const x = center.x + position.getX(i), z = center.z + position.getZ(i);
    position.setXYZ(i, x, Math.max(1.0, surfaceHeight(x, z) + .108), z);
    uv.setXY(i, x / 4, z / 4);
  }
  geometry.computeVertexNormals();
  mesh(parent, geometry, material, 0, 0, 0, false);
}

export function buildRoad(scene, materials, surfaceHeight, road) {
  const { asphalt, gravel, whiteLine, yellow } = materials;
  const asphaltHeight = (x, z, offset, center) =>
  Math.max(1.02, surfaceHeight(x, z) + .145, surfaceHeight(center.x, center.z) + .11) - Math.abs(offset) * .007;
  const parent = new THREE.Group();
  scene.add(parent);
  const length = road.curve.getLength();
  const points = road.curve.getSpacedPoints(Math.ceil(length / 3.2));
  const half = road.width / 2;
  const edge = (x, z, offset, center) => asphaltHeight(x, z, offset, center) + .014;
  const shoulder = (x, z, offset, center) => Math.abs(offset) > half + 1
    ? Math.max(surfaceHeight(x, z) + .062, asphaltHeight(x, z, offset, center) - .55)
    : asphaltHeight(x, z, offset, center) - .042;
  if (road.primary || road.id.endsWith('-access') || road.id.startsWith('access-')) {
    strip(parent, gravel, points, -half - 1.75, -half + .18, shoulder);
    strip(parent, gravel, points, half - .18, half + 1.75, shoulder);
  }
  strip(parent, asphalt, points, -half, half, asphaltHeight);
  if (road.id.startsWith('access-') && (roadJunctions.get(road.from)?.count ?? 0) < 2) {
    junctionSurface(parent, asphalt, points[0], road.width, surfaceHeight);
  }
  if (road.primary) {
    strip(parent, whiteLine, points, -half + .33, -half + .46, edge);
    strip(parent, whiteLine, points, half - .46, half - .33, edge);
    strip(parent, yellow, points, -.074, .074, edge, distance => distance % 13 > 4);
  }
  return parent;
}

export function buildTransport(scene, materials, surfaceHeight) {
  const paved = new Set();
  for (const road of roadCurves) {
    const group = buildRoad(scene, materials, surfaceHeight, road);
    for (const [id, point] of [[road.from, 0], [road.to, 1]]) {
      const junction = roadJunctions.get(id);
      if (junction.count < 2 || paved.has(id)) continue;
      junctionSurface(group, materials.asphalt, road.curve.getPoint(point), junction.width, surfaceHeight);
      paved.add(id);
    }
  }
  buildLaunchRail(scene, materials, launchRail);
}

export function buildLaunchRail(scene, materials, rail) {
  const track = new THREE.Group();
  scene.add(track);
  const [a, b] = [rail.from, rail.to];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  track.position.set((a[0] + b[0]) / 2, rail.deckY - 2.3, (a[1] + b[1]) / 2);
  track.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  box(track, materials.concrete, 7.5, .15, length, 0, .08, 0, false);
  for(let z=-length/2+1;z<length/2;z+=1.55) box(track,materials.slab,5.1,.10,.39,0,.19,z,false);
  for (const side of [-1, 1]) {
  const x = side * 2.06;
  box(track, materials.steel, .16, .08, length, x, .27, 0, false);
  box(track, materials.silver, .078, .066, length, x, .343, 0, false);
  }
  bake(track);
  return track;
}
