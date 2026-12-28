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

export function buildTransport(scene, materials, surfaceHeight) {
  const { asphalt, gravel, whiteLine, yellow } = materials;
  const asphaltHeight = (x, z, offset, center) =>
    Math.max(1.02, surfaceHeight(x, z) + .145, surfaceHeight(center.x, center.z) + .11) - Math.abs(offset) * .007;
  for (const road of roadCurves) {
    const parent = new THREE.Group();
    scene.add(parent);
    const length = road.curve.getLength();
    const points = road.curve.getSpacedPoints(Math.ceil(length / 3.2));
    const half = road.width / 2;
    const edge = (x, z, offset, center) => asphaltHeight(x, z, offset, center) + .014;
    const shoulder = (x, z, offset, center) => Math.abs(offset) > half + 1
      ? Math.max(surfaceHeight(x, z) + .062, asphaltHeight(x, z, offset, center) - .55)
      : asphaltHeight(x, z, offset, center) - .042;
    strip(parent, gravel, points, -half - 2.45, -half + .18, shoulder);
    strip(parent, gravel, points, half - .18, half + 2.45, shoulder);
    strip(parent, asphalt, points, -half, half, asphaltHeight);
    if (road.primary) {
      strip(parent, whiteLine, points, -half + .33, -half + .46, edge);
      strip(parent, whiteLine, points, half - .46, half - .33, edge);
      strip(parent, yellow, points, -.074, .074, edge, distance => distance % 13 > 4);
    }
  }

  const track = new THREE.Group();
  scene.add(track);
  const x = earthLayout.pad.x;
  const length = launchRail.hangarZ - launchRail.padZ;
  const z = (launchRail.hangarZ + launchRail.padZ) / 2;
  const y = earthLayout.pad.y;
  box(track, materials.concrete, 8.6, .16, length, x, y + .075, z, false);
  for (const side of [-1, 1]) {
    const railX = x + side * 2.06;
    box(track, materials.steel, .16, .086, length, railX, y + .168, z, false);
    box(track, materials.silver, .078, .077, length, railX, y + .226, z, false);
    for (let i = 3; i < length - 3; i += 4.55) {
      box(track, materials.slab, .38, .027, .28, railX, y + .17, launchRail.padZ + i, false);
    }
  }
  bake(track);
}
