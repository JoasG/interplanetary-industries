import * as THREE from 'three';
import { earthLayout, launchRail, roadCurves } from '../worlds/earth-layout.js';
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
  if (road.primary) {
    strip(parent, whiteLine, points, -half + .33, -half + .46, edge);
    strip(parent, whiteLine, points, half - .46, half - .33, edge);
    strip(parent, yellow, points, -.074, .074, edge, distance => distance % 13 > 4);
  }
  return parent;
}

export function buildTransport(scene, materials, surfaceHeight) {
  for (const road of roadCurves) buildRoad(scene, materials, surfaceHeight, road);
  const track = new THREE.Group();
  scene.add(track);
  const [a, b] = [launchRail.from, launchRail.to];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  track.position.set((a[0] + b[0]) / 2, earthLayout.pad1.y+.15, (a[1] + b[1]) / 2);
  track.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  box(track, materials.concrete, 7.5, .15, length, 0, .08, 0, false);
  for(let z=-length/2+1;z<length/2;z+=1.55) box(track,materials.slab,5.1,.10,.39,0,.19,z,false);
  for (const side of [-1, 1]) {
  const x = side * 2.06;
  box(track, materials.steel, .16, .08, length, x, .27, 0, false);
  box(track, materials.silver, .078, .066, length, x, .343, 0, false);
  }
  bake(track);
}
