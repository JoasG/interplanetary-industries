import test from 'node:test';
import assert from 'node:assert/strict';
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
  advance(state, 5);
  const restored = decodeSave(encodeSave(state));
  advance(state, 8);
  advance(restored, 8);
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
  assert.throws(() => decodeSave('{"version":1,"state":{}}'), /invalid/);
  const game = createGame();
  acceptContract(game, 'standard');
  const snapshot = JSON.parse(encodeSave(game));
  snapshot.state.vehicle = null;
  assert.throws(() => decodeSave(JSON.stringify(snapshot)), /invalid/);
});
