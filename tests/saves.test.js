import { createGame } from '../src/core/game-state.js';
import { advance, setSpeed } from '../src/core/simulation.js';
import { cues, sequenceSeconds } from '../src/data/flight.js';
import { day } from '../src/data/scenario.js';
import { falcon } from '../src/data/vehicles.js';
import { decodeSave, encodeSave, localSaves, saveFiles, saveKey } from '../src/saves/local.js';
import { acceptContract } from '../src/systems/contracts.js';
import { expandFacility } from '../src/systems/facilities.js';
import { activeMission, launch } from '../src/systems/missions.js';
import { planExpansion } from '../src/worlds/expansion.js';
import { orderRocket } from '../src/systems/orders.js';
import test from 'node:test';
import assert from 'node:assert/strict';

function storageFixture() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}
const roundTrip = state => decodeSave(encodeSave(state));

test('one slot supports autosave, explicit save, load and confirmed reset', async () => {
  const saves = localSaves(storageFixture()), state = createGame();
  assert.equal(await saves.load(), null);
  await saves.save(state);
  acceptContract(state, state.offers[0].id);
  await saves.save(state);
  assert.deepEqual(await saves.load(), state);
  const restarted = createGame();
  await saves.reset(restarted);
  assert.deepEqual(await saves.load(), restarted);
});

test('mid-production and mid-transport snapshots resume exact work with no duplicate cargo', () => {
  const state = createGame();
  orderRocket(state, falcon.id);
  setSpeed(state, 100);
  advance(state, 1);
  assert.equal(state.orders[0].lines[0].work.length, 1);
  const restored = roundTrip(state);
  advance(state, 2);
  advance(restored, 2);
  assert.deepEqual(restored, state);
  assert.ok(state.transports.some(move => move.elapsed > 0));
  const moving = roundTrip(restored);
  advance(moving, 60);
  advance(state, 60);
  assert.deepEqual(moving, state);
  assert.equal(moving.fleet.length, 2);
  assert.equal(moving.orders.length, 0);
  assert.equal(moving.ledger.filter(entry => entry.label.includes('Order')).length, 1);
});

test('mid-launch and deployment saves progress exactly once', () => {
  const state = createGame();
  const id = state.offers[0].id;
  acceptContract(state, id);
  launch(state, id);
  const preparing = roundTrip(state);
  assert.deepEqual(preparing, state);
  advance(state, 6 * day / 72 + cues.countdown + 2);
  const restored = roundTrip(state);
  advance(restored, cues.deployment - cues.countdown);
  assert.ok(activeMission(restored).elapsed > cues.deployment);
  const midFlight = roundTrip(restored);
  advance(midFlight, sequenceSeconds);
  advance(restored, sequenceSeconds);
  assert.deepEqual(midFlight, restored);
  assert.equal(restored.ledger.filter(entry => entry.label.includes('payload delivery')).length, 1);
  assert.equal(restored.fleet.length, 0);
});

test('construction order round-trips with exact identifiers, geometry and capital', async () => {
  const files = saveFiles(), game = createGame();
  assert.equal(expandFacility(game, 'engine'), '');
  assert.equal(expandFacility(game, 'engine_research'), '');
  game.expansions.push(planExpansion('merlin_test', game.expansions)); // Previously purchased stand.
  const json = files.export(game);
  assert.equal(JSON.parse(json).version, 10);
  assert.deepEqual(await files.import(new Blob([json])), game);
  await assert.rejects(files.import({ size: 5 * 1024 * 1024, text: () => assert.fail('Read oversized input') }), /too large/);
  const invalid = JSON.parse(json);
  invalid.state.expansions.push('te');
  assert.throws(() => decodeSave(JSON.stringify(invalid)), /invalid/i);
});

test('corrupt local saves, future versions and inconsistent missions are rejected', async () => {
  const storage = storageFixture(), saves = localSaves(storage);
  storage.setItem(saveKey, '{');
  await assert.rejects(saves.load(), /not valid JSON/);
  assert.throws(() => decodeSave('{"version":99}'), /unsupported/);
  const game = createGame();
  const id = game.offers[0].id;
  acceptContract(game, id);
  launch(game, id);
  const snapshot = JSON.parse(encodeSave(game));
  snapshot.state.fleet.length = 0;
  assert.throws(() => decodeSave(JSON.stringify(snapshot)), /invalid/);
});

test('legacy saves migrate cash, physical expansion, pending vehicle and in-flight payment', async () => {
  const old = {
    minutes: 225, speed: 1, cash: 67_000_000, expansions: ['engine'], activities: [],
    vehicle: { id: 1, type: falcon.id, status: 'assigned' },
    mission: { id: 1, contractId: 'coastal-imaging', vehicleId: 1, phase: 'flight', prepStartedAt: 40,
      readyAt: 220, deadlineAt: 1480, flightSeconds: 6.5, countdownSeconds: 6 },
  };
  for (const version of [1, 2, 3]) {
    const storage = storageFixture();
    storage.setItem(saveKey + '.checkpoint', JSON.stringify({ version, state: old }));
    const game = await localSaves(storage).load();
    assert.equal(game.cash, old.cash);
    assert.equal(game.expansions.length, version === 3 ? 1 : 0);
    const flight = activeMission(game);
    assert.equal(flight.startedAt, 40);
    assert.equal(game.speed, 0);
    assert.ok(flight.elapsed >= cues.liftoff);
    setSpeed(game, 1);
    advance(game, 60);
    assert.equal(game.cash, old.cash + 61_000_000);
  }
  old.vehicle.status = 'manufacturing';
  old.vehicle.readyAt = 300;
  old.mission = null;
  const game = decodeSave(JSON.stringify({ version: 3, state: old }));
  setSpeed(game, 1);
  advance(game, 18);
  assert.equal(game.fleet[0].status, 'ready');
  assert.equal(game.cash, old.cash);
});

test('v4 paid bays and work migrate without losing in-progress parts', () => {
  const state = createGame();
  orderRocket(state, falcon.id);
  const order = state.orders[0];
  delete order.priority;
  order.lines[0].queued -= 2;
  for (const line of order.lines) {
    line.ends = line === order.lines[0] ? [3 * day, 4 * day] : [];
    delete line.work;
  }
  order.kit = true;
  state.expansions = ['engine', 'engine'];
  const migrated = decodeSave(JSON.stringify({ version: 4, state }));
  assert.equal(migrated.orders[0].priority, 'normal');
  assert.deepEqual(migrated.orders[0].lines[0].work, [3 * day, 4 * day]);
  assert.equal(migrated.expansions[1].internal, true);
  assert.equal(migrated.expansions[1].gain, 1);
  assert.deepEqual(roundTrip(migrated), migrated);
});
