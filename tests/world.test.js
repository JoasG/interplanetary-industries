import { createGame } from '../src/core/game-state.js';
import { advance } from '../src/core/simulation.js';
import { facilities } from '../src/data/facilities.js';
import { cargoRoute } from '../src/rendering/cargo.js';
import { makeTerrain } from '../src/rendering/earth-terrain.js';
import { regionFrame } from '../src/rendering/earth-view.js';
import { ascent, ascentOrientation, launchPose } from '../src/rendering/launch-motion.js';
import { buildRoad, buildTransport } from '../src/rendering/transport.js';
import { acceptContract } from '../src/systems/contracts.js';
import { expandFacility, expansionQuote } from '../src/systems/facilities.js';
import { activeMission, launch } from '../src/systems/missions.js';
import { asRoadCurve, complexes, earthLayout, launchRail, roadCurves, roadNetwork } from '../src/worlds/earth-layout.js';
import { coastX, groundHeight } from '../src/worlds/earth-surface.js';
import { expansionRecord, footprintDistance, footprintsOverlap, planExpansion } from '../src/worlds/expansion.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial, PerspectiveCamera, Quaternion, Texture, TextureLoader, Vector3 } from 'three';

test('the start master plan has 13 fixed assets, one transporter and the specified distances', () => {
  const { pad1, hif, merlin_test, test_control } = earthLayout;
  assert.equal(Object.keys(earthLayout).length, 13);
  assert.equal(Object.keys(facilities).length, 14);
  assert.equal(facilities.te.kind, 'mobile');
  assert.equal(complexes.coast.center[0] - complexes.works.center[0], 1300);
  assert.equal(complexes.range.center[1] - complexes.works.center[1], 1200);
  assert.deepEqual([hif.x, hif.z, hif.width, hif.depth], [2085, 805, 70, 30]);
  assert.ok(coastX(pad1.z) > pad1.x);
  assert.equal(groundHeight(pad1.x, pad1.z), pad1.y);
  assert.ok(footprintDistance(test_control, merlin_test.x, merlin_test.z) >= facilities.merlin_test.bufferM);
});

test('the road graph is connected and its pavement clears every building footprint', () => {
  const { nodes, edges } = roadNetwork();
  const visited = new Set([edges[0].from]);
  let previous;
  do {
    previous = visited.size;
    for (const edge of edges) {
      if (visited.has(edge.from)) visited.add(edge.to);
      if (visited.has(edge.to)) visited.add(edge.from);
    }
  } while (visited.size > previous);
  assert.equal(visited.size, Object.keys(nodes).length);
  const buildings = Object.values(earthLayout);
  for (const [i, a] of buildings.entries()) for (const b of buildings.slice(i + 1)) assert.ok(!footprintsOverlap(a, b));
  for (const road of roadCurves) for (const point of road.curve.getSpacedPoints(Math.ceil(road.curve.getLength()))) {
    assert.ok(buildings.every(site => footprintDistance(site, point.x, point.z) >= road.width / 2), road.id);
  }
});

test('annex placement is deterministic, pays immediately and extends the parent without overlap', () => {
  const state = createGame();
  const before = state.cash;
  const quote = expansionQuote(state, 'engine');
  assert.equal(expandFacility(state, 'engine'), '');
  assert.equal(state.cash, before - quote.cost);
  assert.equal(expansionQuote(state, 'engine').capacity, quote.capacity + quote.gain);
  const [site] = state.expansions;
  const parent = earthLayout.engine;
  assert.deepEqual(site, planExpansion('engine', []));
  assert.equal(site.x + site.width / 2, parent.x - parent.width / 2);
  assert.ok(Object.values(earthLayout).every(base => !footprintsOverlap(site, base)));
  state.cash = 0;
  const copy = structuredClone(state);
  assert.notEqual(expandFacility(state, 'engine'), '');
  assert.deepEqual(state, copy);
});

test('detached stands stay separated from other stands and controls and receive an access spur', () => {
  const start = earthLayout.merlin_test;
  const sites = [planExpansion('merlin_test', [])];
  sites.push(planExpansion('merlin_test', sites));
  const controls = [earthLayout.test_control, earthLayout.test_workshop];
  for (const site of sites) {
    assert.ok(site.road && roadNetwork(sites).nodes[site.road.to]);
    assert.ok(Math.hypot(site.x - start.x, site.z - start.z) >= 200);
    assert.ok(controls.every(control => footprintDistance(control, site.x, site.z) >= 100));
  }
  assert.ok(Math.hypot(sites[0].x - sites[1].x, sites[0].z - sites[1].z) >= 200);
});

test('overview fits the full set of facilities after expansion at desktop and narrow aspect ratios', () => {
  const expansions = [planExpansion('merlin_test', [])];
  for (const aspect of [1.71, 1.13, .68]) {
    const { position, target } = regionFrame(expansions, aspect);
    const camera = new PerspectiveCamera(45, aspect, .2, 20_000);
    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    for (const site of [...Object.values(earthLayout), ...expansions]) {
      const square = new Vector3(site.x, site.y, site.z).project(camera);
      assert.ok(Math.abs(square.x) < 1 && Math.abs(square.y) < 1, site.id);
    }
  }
});

test('the launch vehicle travels east, erects, and clears the strongback before flight', () => {
  const state = createGame();
  const parked = launchPose(activeMission(state));
  assert.equal(parked.x, launchRail.from[0]);
  assert.equal(parked.tilt, -Math.PI / 2);
  const contract = state.offers[0].id;
  acceptContract(state, contract);
  launch(state, contract);
  advance(state, 6 * 20 + 4);
  const rollout = launchPose(activeMission(state));
  assert.ok(rollout.x > parked.x && rollout.x < launchRail.to[0]);
  advance(state, 3.2);
  const erecting = launchPose(activeMission(state));
  assert.equal(erecting.x, launchRail.to[0]);
  assert.ok(erecting.tilt > parked.tilt && erecting.tilt < 0);
  advance(state, 7);
  const countdown = launchPose(activeMission(state));
  assert.equal(countdown.tilt, 0);
  assert.ok(countdown.arm < 0);
});

test('mature campuses keep paid capacity while physical growth stays within the authored reservations', async () => {
  const {restoreExpansions} = await import('../src/worlds/expansion.js');
  const sites = [], occupied = Object.values(earthLayout);
  const state=createGame();
  state.cash=1e10;
  for(let round=0; round<7; round++) {
    for(const [id, item] of Object.entries(facilities)) {
      if(!item.upgrade) continue;
      const before=expansionQuote(state,id);
      if (!before.site) continue;
      assert.equal(expandFacility(state,id),'');
      const site=state.expansions.at(-1);
      assert.equal(expansionQuote(state,id).capacity,before.capacity + before.gain);
      sites.push(site);
      if(site.internal) continue;
      assert.ok(occupied.every(other=>!footprintsOverlap(other,site)),site.id);
      occupied.push(site);
    }
  }
  assert.ok(sites.every(site => !site.internal));
  assert.ok(sites.filter(site=>site.form==='stand').length>=5);
  assert.deepEqual(restoreExpansions(sites.map(expansionRecord)),sites);
  assert.equal(restoreExpansions(Array(201).fill('engine')).length,201);
});

test('cargo routes connect each factory and the HIF on existing roads', () => {
  for (const [from, to] of [['engine', 'assembly'], ['structures', 'assembly'], ['assembly', 'hif']]) {
    const path = cargoRoute(from, to);
    assert.ok(path.length > 1);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      assert.ok(a.curve.getPoint(a.reverse ? 0 : 1).distanceTo(b.curve.getPoint(b.reverse ? 1 : 0)) < 1e-9);
    }
  }
});

test('pavement covers shared nodes and stays above the rendered ground at base and detached roads', t => {
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture());
  const height = makeTerrain(new Group(), () => {});
  const materials = new Proxy({}, { get: (target, key) => target[key] ??= new MeshBasicMaterial() });
  const scene = new Group();
  buildTransport(scene, materials, height);
  const roadGroups = scene.children.slice(0, roadCurves.length);
  const state = createGame();
  state.cash = 1_000_000_000;
  while (!expandFacility(state, 'merlin_test')) {
    roadGroups.push(buildRoad(scene, materials, height, asRoadCurve(state.expansions.at(-1).road)));
  }
  const caps = new Set();
  for (const group of roadGroups) for (const piece of group.children) {
    if (piece.material !== materials.asphalt) continue;
    const position = piece.geometry.attributes.position;
    if (piece.geometry.type === 'CircleGeometry') caps.add(`road:${position.getX(0)}:${position.getZ(0)}`);
    const vertices = piece.geometry.index.array;
    for (let i = 0; i < vertices.length; i += 3) {
      const [a, b, c] = vertices.subarray(i, i + 3);
      for (let u = 0; u <= 5; u++) for (let v = 0; v <= 5 - u; v++) {
        const sample = axis => (position[axis](a) * (5 - u - v) + position[axis](b) * u + position[axis](c) * v) / 5;
        assert.ok(sample('getY') > height(sample('getX'), sample('getZ')), 'Buried pavement');
      }
    }
  }
  const connections = new Map();
  for (const { from, to } of roadNetwork(state.expansions).edges) for (const id of [from, to]) {
    connections.set(id, (connections.get(id) ?? 0) + 1);
  }
  for (const [id, count] of connections) if (count > 1) assert.ok(caps.has(id), 'Missing pavement at ' + id);
});

test('the first five seconds of ascent are vertical and pitch follows the velocity tangent', () => {
  const start = ascent(0), initial = ascent(5);
  assert.equal(initial.x, start.x);
  assert.equal(initial.z, start.z);
  assert.ok(initial.y - start.y > 45);
  for (const time of [1, 5, 6, 12, 24, 35, 44]) {
    const tangent = ascent(time + .001).sub(ascent(time - .001)).normalize();
    const axis = new Vector3(0, 1, 0).applyQuaternion(ascentOrientation(time, launchRail, new Quaternion()));
    assert.ok(tangent.dot(axis) > .99999, `Attitude at T+${time}`);
  }
});
