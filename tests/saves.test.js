import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from '../src/data/scenario.js';
import { acceptContract, advance, createGame, expandFacility, launch, setSpeed } from '../src/systems/operations.js';
import { decodeSave, encodeSave, localSaves, saveFiles, saveKey } from '../src/saves/local.js';

function storageFixture() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test('one slot supports autosave, explicit save, load and confirmed reset', async () => {
  const storage = storageFixture(), saves = localSaves(storage), state = createGame();
  assert.equal(await saves.load(), null);
  await saves.save(state);
  assert.equal((await saves.load()).mission, null);
  acceptContract(state, 'standard');
  await saves.save(state);
  assert.deepEqual(await saves.load(), state);
  const restarted = createGame();
  await saves.reset(restarted);
  assert.deepEqual(await saves.load(), restarted);
});

test('mid-launch and terminal countdown saves progress exactly once', () => {
  const state = createGame();
  acceptContract(state, 'extended', 'telecom-relay');
  advance(state, 30);
  launch(state);
  advance(state, 3);
  const restored = decodeSave(encodeSave(state));
  advance(restored, scenario.countdownSeconds);
  assert.equal(restored.mission.phase, 'flight');
  assert.equal(restored.mission.flightSeconds, 3);
  const midFlight = decodeSave(encodeSave(restored));
  advance(midFlight, scenario.flightSeconds);
  advance(restored, scenario.flightSeconds);
  assert.deepEqual(midFlight, restored);
  assert.equal(restored.activities.filter(event => event.kind === 'liftoff').length, 1);
});

test('construction order round-trips with exact identifiers, geometry and capital', async () => {
  const files = saveFiles(), game = createGame();
  assert.equal(expandFacility(game, 'engine'), '');
  assert.equal(expandFacility(game, 'merlin_test'), '');
  const json = files.export(game);
  assert.equal(JSON.parse(json).version, 3);
  assert.deepEqual(await files.import(new Blob([json])), game);
  await assert.rejects(files.import({ size: 131_073, text: () => assert.fail('Read oversized input') }), /too large/);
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
  acceptContract(game, 'standard');
  const snapshot = JSON.parse(encodeSave(game));
  snapshot.state.vehicle = null;
  assert.throws(() => decodeSave(JSON.stringify(snapshot)), /invalid/);
});

test('v0.2 and v0.1 saves migrate without losing cash or operations', async () => {
  const old = createGame();
  delete old.expansions;
  old.cash = 67_000_000;
  old.minutes = 160;
  old.nextFlight = 2;
  old.mission = { id: 1, contractId: 'coastal-imaging', vehicleId: 1, phase: 'preparing', checks: 'standard',
    prepStartedAt: 40, readyAt: 220, deadlineAt: 1480, flightSeconds: 0, countdownSeconds: 0 };
  old.vehicle.status = 'assigned';
  const storage = storageFixture();
  storage.setItem(saveKey + '.checkpoint', JSON.stringify({ version: 2, state: old }));
  const prep = await localSaves(storage).load();
  assert.equal(prep.mission.prepStartedAt, 40);
  assert.equal(prep.cash, 67_000_000);
  assert.deepEqual(prep.expansions, []);
  old.minutes = 225;
  old.mission.phase = 'flight';
  old.mission.flightSeconds = 6.5;
  const flight = decodeSave(JSON.stringify({ version: 1, state: old }));
  assert.equal(flight.mission.flightSeconds, scenario.flightSeconds / 2);
  assert.equal(flight.mission.countdownSeconds, scenario.countdownSeconds);
});
