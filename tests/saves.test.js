import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from '../src/data/scenario.js';
import { acceptContract, advance, createGame, launch, setSpeed } from '../src/systems/operations.js';
import { decodeSave, encodeSave, localSaves, saveFiles, saveKey } from '../src/saves/local.js';

function storageFixture() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test('manual checkpoint and autosave persist independently and reset cleanly', async () => {
  const storage = storageFixture();
  const saves = localSaves(storage);
  assert.equal(await saves.load(), null);
  const state = createGame();
  await saves.save(state, 'manual');
  acceptContract(state, 'standard');
  await saves.save(state);
  assert.equal((await saves.load('manual')).mission, null);
  assert.deepEqual(await saves.load(), state);
  const restarted = createGame();
  await saves.reset(restarted);
  assert.equal(await saves.load('manual'), null);
  assert.deepEqual(await saves.load(), restarted);
});

test('a saved flight can finish after reloading with the same result and payment', () => {
  const state = createGame();
  acceptContract(state, 'standard');
  setSpeed(state, 20);
  advance(state, 4);
  launch(state);
  advance(state, scenario.countdownSeconds + 5);
  const restored = decodeSave(encodeSave(state));
  advance(state, 10);
  advance(restored, 10);
  assert.deepEqual(restored, state);
  assert.equal(restored.mission.phase, 'success');
});

test('JSON import/export round-trips and rejects excessive files before reading', async () => {
  const files = saveFiles();
  const game = createGame();
  const json = files.export(game);
  assert.deepEqual(await files.import(new Blob([json])), game);
  await assert.rejects(files.import({ size: 131_073, text: () => assert.fail('Read oversized input') }), /too large/);
});

test('corrupt local saves, future versions and inconsistent missions are rejected', async () => {
  const storage = storageFixture();
  const saves = localSaves(storage);
  storage.setItem(saveKey, '{');
  await assert.rejects(saves.load(), /not valid JSON/);
  assert.throws(() => decodeSave('{"version":99}'), /unsupported/);
  assert.throws(() => decodeSave('{"version":2,"state":{}}'), /invalid/);
  const game = createGame();
  acceptContract(game, 'standard');
  const snapshot = JSON.parse(encodeSave(game));
  snapshot.state.vehicle = null;
  assert.throws(() => decodeSave(JSON.stringify(snapshot)), /invalid/);
});

test('a saved terminal countdown continues into ascent once', () => {
  const state = createGame();
  acceptContract(state, 'extended', 'telecom-relay');
  setSpeed(state, 20);
  advance(state, 4);
  launch(state);
  advance(state, 3);
  const restored = decodeSave(encodeSave(state));
  advance(restored, scenario.countdownSeconds);
  assert.equal(restored.mission.phase, 'flight');
  assert.equal(restored.mission.flightSeconds, 3);
  assert.equal(restored.activities.filter(event => event.kind === 'liftoff').length, 1);
});

test('v0.1 saves migrate preparation, ascent, and assembly without losing progress', () => {
  const legacy = createGame();
  legacy.minutes = 160;
  legacy.nextFlight = 2;
  legacy.mission = {
    id: 1, contractId: 'coastal-imaging', vehicleId: 1, phase: 'preparing', checks: 'standard',
    readyAt: 220, deadlineAt: 1480, flightSeconds: 0,
  };
  legacy.vehicle.status = 'assigned';
  const restore = () => decodeSave(JSON.stringify({ version: 1, state: legacy }));
  const prep = restore();
  assert.equal(prep.mission.prepStartedAt, 40);
  assert.equal(prep.minutes, 160);
  assert.equal(prep.mission.readyAt - prep.minutes, 60);

  legacy.minutes = 225;
  legacy.mission.phase = 'flight';
  legacy.mission.flightSeconds = 6.5;
  const flight = restore();
  assert.equal(flight.mission.flightSeconds, scenario.flightSeconds / 2);
  assert.equal(flight.mission.countdownSeconds, scenario.countdownSeconds);
  advance(flight, scenario.flightSeconds / 2);
  assert.equal(flight.mission.phase, 'success');

  legacy.mission.phase = 'success';
  legacy.mission.result = 'Payload delivered to orbit';
  legacy.mission.flightSeconds = 13;
  legacy.nextVehicle = 3;
  legacy.vehicle = { id: 2, type: 'falcon-9-v1', status: 'assembly', readyAt: 395 };
  const inProduction = restore();
  assert.equal(inProduction.vehicle.status, 'manufacturing');
  assert.equal(inProduction.vehicle.readyAt, 395);
  assert.equal(inProduction.mission.result, 'Payload delivered to orbit');
  assert.equal(JSON.parse(encodeSave(inProduction)).version, 2);
});
