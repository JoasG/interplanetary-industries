import { createGame } from '../src/core/game-state.js';
import { advance, settle } from '../src/core/simulation.js';
import { sequenceSeconds } from '../src/data/flight.js';
import { scenario } from '../src/data/scenario.js';
import { falcon } from '../src/data/vehicles.js';
import { decodeSave, encodeSave, localSaves, saveKey, testSaveKey } from '../src/saves/local.js';
import { acceptContract } from '../src/systems/contracts.js';
import { developerOptions, developerSettings, setDeveloperOptions } from '../src/systems/developer-options.js';
import { completeTestWork } from '../src/systems/developer-production.js';
import { createTestWorld, developerScenarios, generateTestOffers, maximizeTestFacilities, resetTestMission, setTestCapital } from '../src/systems/developer-tools.js';
import { capacity, expandFacility } from '../src/systems/facilities.js';
import { inventory } from '../src/systems/inventory.js';
import { fleetCapacity, fleetOccupied } from '../src/systems/logistics.js';
import { activeMission, launch, launchCooldownReason } from '../src/systems/missions.js';
import { orderComponent, orderRocket } from '../src/systems/orders.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const offer = state => state.offers.find(item => item.massKg <= falcon.maxPayloadKg);
const payouts = state => state.ledger.filter(entry => entry.label.endsWith('payload delivery'));
const refill = state => ['ready', 'transport'].filter(status => state.fleet.some(vehicle => vehicle.status === status));

test('developer storage isolates startup, save, reset and recovery checkpoints', async () => {
  const values = new Map([[saveKey + '.checkpoint', encodeSave(createGame())]]);
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const normal = localSaves(storage), dev = localSaves(storage, testSaveKey);
  const original = createGame();
  advance(original, 1);
  await normal.save(original);
  const normalBytes = values.get(saveKey), normalCheckpoint = values.get(saveKey + '.checkpoint');
  assert.equal(await dev.load(), null);
  const state = createTestWorld('launch');
  setTestCapital(state, -1);
  await dev.save(state);
  assert.equal((await dev.load()).cash, -1);
  assert.deepEqual(developerSettings(await dev.load()), {});
  values.set(testSaveKey + '.checkpoint', values.get(testSaveKey));
  await dev.reset(createTestWorld());
  assert.equal(values.has(testSaveKey + '.checkpoint'), false);
  assert.equal(values.get(saveKey), normalBytes);
  assert.equal(values.get(saveKey + '.checkpoint'), normalCheckpoint);
  assert.throws(() => setTestCapital(original, 0), /developer test world/);
  assert.throws(() => completeTestWork(original, true, true), /developer test world/);
});

test('scenarios are repeatable with realistic resources and independent settings', () => {
  for (const id of Object.keys(developerScenarios)) {
    const state = createTestWorld(id);
    assert.deepEqual(state, createTestWorld(id));
    assert.deepEqual(decodeSave(encodeSave(state)), state);
    assert.equal(state.speed, 0);
    const enabled = Object.keys(developerOptions).filter(key => developerSettings(state)[key]);
    assert.deepEqual(enabled, {
      launch: ['unlimitedFunds', 'refillRockets', 'ignoreLaunchCooldown', 'renewContracts'],
      production: ['unlimitedFunds'],
      facility: ['unlimitedFunds'],
    }[id] ?? []);
  }
  const logistics = createTestWorld('logistics');
  assert.equal(orderRocket(logistics, falcon.id), '');
  settle(logistics);
  assert.equal(logistics.transports.length, 2);
  assert.ok(logistics.transports.every(move => move.elapsed === 0 && move.duration === scenario.transportSeconds[move.from]));
  const stress = createTestWorld('stress');
  assert.ok(stress.expansions.some(site => site.parentId === 'engine_research' && site.internal));
  assert.ok(stress.orders.length >= fleetCapacity(stress));
  const stock = inventory(stress);
  assert.ok(stock.used + stock.booked <= stock.limit);
  assert.equal(maximizeTestFacilities(stress), 0);
  assert.match(expandFacility(stress, 'engine'), /No further/);
});

test('funds override keeps actual charges and offers regenerate without new advances', () => {
  const state = createTestWorld();
  setTestCapital(state, 0);
  assert.match(setTestCapital(state, Number.MAX_SAFE_INTEGER), /whole dollar/);
  assert.match(orderComponent(state, 'merlin_1c_sl', 1), /capital/);
  assert.match(expandFacility(state, 'engine'), /capital/);
  const chosen = offer(state);
  acceptContract(state, chosen.id);
  setTestCapital(state, 0);
  assert.match(launch(state, chosen.id), /capital/);
  setDeveloperOptions(state, { unlimitedFunds: true });
  assert.equal(orderComponent(state, 'merlin_1c_sl', 1), '');
  assert.equal(expandFacility(state, 'engine'), '');
  assert.equal(launch(state, chosen.id), '');
  assert.ok(state.cash < 0);
  const before = structuredClone(state.ledger);
  const offerIds = state.offers.map(item => item.id);
  generateTestOffers(state);
  assert.ok(state.offers.every(item => !offerIds.includes(item.id)));
  assert.deepEqual(state.ledger, before);
  assert.equal(state.contracts[0].status, 'assigned');
});

test('instant production and transport each preserve the other clock and once-only settlement', () => {
  const state = createTestWorld();
  setDeveloperOptions(state, { instantProduction: true });
  orderRocket(state, falcon.id);
  settle(state);
  assert.equal(state.minutes, 0);
  assert.ok(state.transports.length && state.transports.every(move => move.elapsed === 0));
  assert.equal(state.orders[0].status, 'queued');
  assert.equal(state.fleet.length, 1);
  const charges = structuredClone(state.ledger);
  completeTestWork(state, false, true);
  settle(state);
  assert.equal(state.orders.length, 0);
  assert.equal(state.fleet.filter(vehicle => vehicle.status === 'ready').length, 1);
  assert.equal(state.fleet.length, 2);
  expandFacility(state, 'hif');
  settle(state);
  assert.equal(state.transports[0].elapsed, 0);
  setDeveloperOptions(state, { instantTransport: true });
  settle(state);
  assert.equal(state.fleet.filter(vehicle => vehicle.status === 'ready').length, 2);
  orderComponent(state, 'merlin_1c_sl', 1);
  settle(state);
  assert.equal(state.orders[0].status, 'producing');
  assert.ok(state.orders[0].lines[0].work[0] > 0);
  completeTestWork(state, true, false);
  assert.equal(inventory(state).available.merlin_1c_sl, 1);
  assert.equal(state.ledger.filter(entry => entry.label === charges[0].label).length, 1);
});

test('component refill includes incoming and booked units and preserves fleet reservations', () => {
  const state = createTestWorld();
  orderRocket(state, falcon.id);
  settle(state);
  const before = inventory(state);
  assert.ok(before.booked > 0);
  setDeveloperOptions(state, { refillComponents: true });
  settle(state);
  const full = inventory(state);
  assert.equal(full.used + full.booked, full.limit);
  assert.equal(full.booked, before.booked);
  assert.equal(settle(state), undefined);
  const supplied = inventory(state);
  assert.equal(supplied.used + supplied.booked, supplied.limit);
  assert.ok(supplied.booked < full.booked);
  settle(state);
  assert.deepEqual(inventory(state), supplied);
  expandFacility(state, 'warehouse');
  settle(state);
  const expanded = inventory(state);
  assert.equal(expanded.used + expanded.booked, expanded.limit);

  const logistics = createTestWorld('logistics');
  orderRocket(logistics, falcon.id);
  settle(logistics);
  completeTestWork(logistics, false, true);
  assert.equal(logistics.orders[0].status, 'assembling');
  setDeveloperOptions(logistics, { refillRockets: true });
  settle(logistics);
  assert.equal(fleetOccupied(logistics), fleetCapacity(logistics));
  assert.equal(logistics.fleet.length, 1);
});

test('launch testing handles three complete launches, replay, reload and renewals without duplicate charges', () => {
  let state = createTestWorld('launch');
  const override = developerSettings(state);
  state.speed = 1;
  for (let i = 0; i < 3; i++) {
    const chosen = offer(state);
    assert.equal(acceptContract(state, chosen.id), '');
    assert.equal(launch(state, chosen.id), '');
    const cash = state.cash;
    settle(state);
    state.speed = 100;
    advance(state, 1.2);
    state.speed = 1;
    advance(state, 18);
    state = decodeSave(encodeSave(state));
    setDeveloperOptions(state, override);
    if (i === 0) {
      assert.equal(resetTestMission(state), '');
      settle(state);
      assert.match(resetTestMission(state), /No active/);
      assert.equal(state.contracts[0].status, 'accepted');
      assert.equal(payouts(state).length, 0);
      assert.equal(launch(state, chosen.id), '');
      assert.equal(state.cash, cash);
      state.speed = 100;
      advance(state, 1.2);
      state.speed = 1;
    }
    advance(state, sequenceSeconds);
    assert.equal(activeMission(state), undefined);
    assert.equal(payouts(state).length, i + 1);
    assert.equal(payouts(state).at(-1).amount, chosen.award - Math.round(chosen.award * .2));
    assert.equal(fleetOccupied(state), fleetCapacity(state));
    assert.ok(refill(state).length);
    assert.equal(new Set(state.fleet.map(vehicle => vehicle.id)).size, state.fleet.length);
  }
  const chosen = offer(state);
  acceptContract(state, chosen.id);
  const contract = state.contracts.at(-1), ledgerLength = state.ledger.length;
  state.minutes = contract.deadline;
  settle(state);
  assert.equal(contract.status, 'accepted');
  assert.ok(contract.deadline > state.minutes);
  assert.equal(state.ledger.length, ledgerLength);
  state.padReady.pad1 = state.minutes + 1440;
  assert.equal(launchCooldownReason(state), '');
  setDeveloperOptions(state, {});
  assert.match(launchCooldownReason(state), /cooling down/);
  state.minutes = contract.deadline;
  settle(state);
  assert.equal(contract.status, 'expired');
  assert.equal(state.ledger.at(-1).amount, -contract.deposit);
});
