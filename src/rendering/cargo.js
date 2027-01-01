import { components } from '../data/vehicles.js';
import { box, cylinder } from './model-tools.js';
import { roadCurves } from '../worlds/earth-layout.js';
import * as THREE from 'three';

const docks = {
  engine: 'dock-engine', structures: 'dock-structures', assembly: 'dock-assembly-front', hif: 'dock-hif',
  merlin_test: 'dock-test-stand', stage_test: 'dock-stage-stand',
};

export function cargoRoute(from, to) {
  const source = roadCurves.find(road => road.id === docks[from]).to;
  const target = roadCurves.find(road => road.id === docks[to]).to;
  const pending = [{ node: source, path: [] }];
  const visited = new Set([source]);
  for (const { node, path } of pending) {
    if (node === target) return path;
    for (const road of roadCurves) {
      if (road.from !== node && road.to !== node) continue;
      const reverse = road.to === node;
      const next = reverse ? road.from : road.to;
      if (visited.has(next)) continue;
      visited.add(next);
      pending.push({ node: next, path: [...path, { curve: road.curve, reverse, length: road.curve.getLength() }] });
    }
  }
  throw new Error(`No road route from ${from} to ${to}.`);
}

function roadSample(path, fraction, point, tangent) {
  let traveled = path.reduce((sum, segment) => sum + segment.length, 0) * fraction;
  for (const [i, segment] of path.entries()) {
    if (traveled <= segment.length || i === path.length - 1) {
      const t = Math.min(1, traveled / segment.length);
      const u = segment.reverse ? 1 - t : t;
      segment.curve.getPointAt(u, point);
      segment.curve.getTangentAt(u, tangent);
      if (segment.reverse) tangent.negate();
      return;
    }
    traveled -= segment.length;
  }
}

export function cargoRenderer(scene, m, surfaceHeight) {
  const routes = new Map(), active = new Map();
  const point = new THREE.Vector3(), tangent = new THREE.Vector3();
  const models = new Map();
  function model(kind, count, stretched = false) {
    const key = `${kind}:${count}:${stretched}`;
    if (models.has(key)) return models.get(key).clone();
    const group = new THREE.Group();
    const length = { engine: 8, fairing: 14, second: 18, first: stretched ? 48 : 37, vehicle: stretched ? 73 : 50 }[kind];
    const cab = length / 2 - 1.5;
    box(group, m.steel, 3.2, .5, length, 0, .9, 0);
    box(group, m.silver, 2.65, 2.2, 2.6, 0, 1.95, cab);
    box(group, m.dark, 2.44, .75, .12, 0, 2.55, cab + 1.32);
    for (const z of [-length / 2 + 1, -length * .26, cab]) for (const x of [-1.4, 1.4]) {
      cylinder(group, m.dark, .68, .68, .36, x, .68, z, 12).rotation.z = Math.PI / 2;
    }
    if (kind === 'engine') {
      for (let i = 0; i < count; i++) {
        const boxZ = -2.8 + (i % 3) * 1.45;
        box(group, m.concrete, 1.2, 1.25, 1.25, (Math.floor(i / 3) - .5) * 1.25, 1.72, boxZ);
      }
    } else {
      const radius = kind === 'fairing' ? 1.62 : 1.83;
      cylinder(group, m.silver, radius, radius, length - 4.5, 0, 1.32 + radius, -1.6, 24).rotation.x = Math.PI / 2;
      if (kind === 'vehicle' || kind === 'fairing') {
        cylinder(group, m.silver, .08, radius, 3, 0, 1.32 + radius, length / 2 - 5.35, 24).rotation.x = Math.PI / 2;
      }
    }
    models.set(key, group);
    return group.clone();
  }
  return transports => {
    let changed = false;
    const ids = new Set();
    for (const move of transports) {
      const route = `${move.from}:${move.to}`;
      const payload = move.vehicleId ?? move.items.map(item => `${item.type}:${item.count}`).join(',');
      const key = `${move.id}/${route}/${payload}`;
      ids.add(key);
      if (!active.has(key)) {
        if (!routes.has(route)) routes.set(route, cargoRoute(move.from, move.to));
        const count = move.items?.reduce((sum, item) => sum + item.count, 0) ?? 1;
        const kind = move.vehicleId ? 'vehicle' : components[move.items[0].type].cargo;
        // A fabrication batch can contain different oversized loads. Give each its own carrier.
        const group = new THREE.Group();
        const loads = kind === 'engine' ?
          Array.from({ length: Math.ceil(count / 6) }, (_, i) => model(kind, Math.min(6, count - i * 6))) :
          move.vehicleId ? [model(kind, 1, move.vehicleType === 'falcon-9-v1-1')] :
          move.items.flatMap(item => Array.from({ length: item.count }, () => model(components[item.type].cargo, 1, item.type === 'first_stage_11')));
        for (const load of loads) group.add(load);
        scene.add(group);
        active.set(key, { group, loads, path: routes.get(route), elapsed: -1 });
      }
      const entry = active.get(key);
      if (entry.elapsed === move.elapsed) continue;
      entry.elapsed = move.elapsed;
      changed = true;
      for (const [i, load] of entry.loads.entries()) {
        const t = (move.elapsed - i * .65) / (move.duration - i * .65);
        load.visible = t >= 0;
        if (!load.visible) continue;
        roadSample(entry.path, t, point, tangent);
        const offset = Math.sin(Math.PI * t) * 1.25;
        point.x += tangent.z * offset;
        point.z -= tangent.x * offset;
        load.position.set(point.x, Math.max(1.02, surfaceHeight(point.x, point.z) + .145), point.z);
        load.rotation.y = Math.atan2(tangent.x, tangent.z);
      }
    }
    for (const [id, entry] of active) if (!ids.has(id)) {
      scene.remove(entry.group);
      active.delete(id);
      changed = true;
    }
    return changed;
  };
}
