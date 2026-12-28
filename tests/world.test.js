import test from 'node:test';
import assert from 'node:assert/strict';
import { complexes, earthExpansionSites, earthLayout, launchRail, roadCurves } from '../src/worlds/earth-layout.js';
import { coastZ, groundHeight } from '../src/worlds/earth-terrain.js';
import { acceptContract, advance, createGame, launch, setSpeed } from '../src/systems/operations.js';
import { launchPose } from '../src/rendering/launch-motion.js';

test('separate campuses share one region with a coastal pad and natural expansion sites', () => {
  const { pad, factory, test: range } = earthLayout;
  assert.ok(pad.z - coastZ(pad.x) < 400);
  assert.ok(factory.z > pad.z && range.z > factory.z);
  for (const [a, b] of [[pad, factory], [factory, range], [range, pad]]) {
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2000);
  }
  assert.equal(groundHeight(pad.x, pad.z), pad.y);
  assert.deepEqual(new Set(earthExpansionSites.map(site => site.complex)), new Set(Object.keys(complexes)));
  assert.ok(roadCurves[0].curve.getLength() > 5_000 && roadCurves[1].curve.getLength() > 2_000);
});

test('the launch vehicle travels by rail, erects, and clears the strongback before flight', () => {
  const state = createGame();
  const parked = launchPose(state);
  assert.equal(parked.railZ, launchRail.hangarZ);
  assert.equal(parked.tilt, -Math.PI / 2);
  acceptContract(state, 'standard');
  advance(state, 5);
  const rollout = launchPose(state);
  assert.ok(rollout.railZ < parked.railZ && rollout.railZ > launchRail.padZ);
  advance(state, 4);
  const erecting = launchPose(state);
  assert.equal(erecting.railZ, launchRail.padZ);
  assert.ok(erecting.tilt > parked.tilt && erecting.tilt < 0);
  setSpeed(state, 20);
  advance(state, 5);
  assert.equal(launchPose(state).tilt, 0);
  launch(state);
  advance(state, 5);
  const countdown = launchPose(state);
  assert.equal(countdown.tilt, 0);
  assert.ok(countdown.arm < 0);
});
