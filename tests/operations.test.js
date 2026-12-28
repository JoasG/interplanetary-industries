import test from 'node:test';
import assert from 'node:assert/strict';
import { contract, scenario } from '../src/data/scenario.js';
import {
  acceptContract, advance, canAccept, createGame, falcon, launch, orderVehicle, setSpeed,
} from '../src/systems/operations.js';

function prepare(state, checks = 'standard') {
  assert.equal(acceptContract(state, checks), '');
  setSpeed(state, 20);
  advance(state, 10);
  assert.equal(state.mission.phase, 'ready');
  assert.equal(state.speed, 0);
}

test('the initial vehicle completes the first contract and funds a repeatable launch loop', () => {
  const state = createGame();
  prepare(state);
  assert.equal(state.minutes, contract.checks.standard.minutes);
  assert.equal(state.cash, scenario.startingCash - contract.checks.standard.cost);
  assert.equal(launch(state), '');
  assert.equal(state.speed, 1);
  assert.notEqual(launch(state), '');
  assert.equal(state.vehicle.status, 'assigned');

  advance(state, scenario.flightSeconds + 8);
  assert.equal(state.minutes, contract.checks.standard.minutes + scenario.flightMinutes);
  assert.equal(state.mission.phase, 'success');
  assert.equal(state.vehicle, null);
  const payment = scenario.startingCash - contract.checks.standard.cost + contract.award;
  assert.equal(state.cash, payment);
  advance(state, 100);
  assert.equal(state.cash, payment);

  assert.equal(orderVehicle(state), '');
  assert.notEqual(orderVehicle(state), '');
  assert.equal(state.cash, payment - falcon.replacementCost);
  assert.equal(state.vehicle.status, 'assembly');
  assert.notEqual(canAccept(state, 'standard'), '');
  setSpeed(state, 20);
  advance(state, 20);
  assert.equal(state.vehicle.id, 2);
  assert.equal(state.vehicle.status, 'ready');
  assert.equal(state.minutes, contract.checks.standard.minutes + scenario.flightMinutes + falcon.assemblyMinutes);
  assert.equal(state.speed, 0);
  prepare(state, 'extended');
  assert.equal(state.mission.id, 2);
  assert.equal(state.vehicle.status, 'assigned');
});

test('pause stops the calendar and ascent while a flight uses normal speed', () => {
  const state = createGame();
  setSpeed(state, 5);
  advance(state, 2);
  assert.equal(state.minutes, 2 * scenario.minutesPerSecond * 5);
  setSpeed(state, 0);
  advance(state, 100);
  assert.equal(state.minutes, 120);
  prepare(state);
  launch(state);
  setSpeed(state, 20);
  assert.equal(state.speed, 1);
  advance(state, 2.5);
  const time = state.minutes;
  setSpeed(state, 0);
  advance(state, 500);
  assert.equal(state.minutes, time);
  assert.equal(state.mission.flightSeconds, 2.5);
  setSpeed(state, 1);
  advance(state, scenario.flightSeconds - 2.5);
  assert.equal(state.mission.phase, 'success');
});

test('a missed launch window consumes preparation costs and releases the unflown rocket', () => {
  const state = createGame();
  prepare(state, 'extended');
  setSpeed(state, 20);
  advance(state, 40);
  assert.equal(state.minutes, contract.deadlineMinutes);
  assert.equal(state.mission.phase, 'failed');
  assert.equal(state.vehicle.status, 'ready');
  assert.equal(state.cash, scenario.startingCash - contract.checks.extended.cost);
  assert.notEqual(launch(state), '');
  assert.equal(acceptContract(state, 'standard'), '');
  assert.equal(state.mission.vehicleId, 1);
});

test('a failed flight consumes the vehicle without paying the award', () => {
  const state = createGame();
  state.nextFlight = 2;
  // This fixture advances the deterministic generator to a value above either reliability threshold.
  state.rng = 1964;
  prepare(state, 'extended');
  launch(state);
  advance(state, scenario.flightSeconds);
  assert.equal(state.mission.phase, 'failed');
  assert.equal(state.vehicle, null);
  assert.equal(state.cash, scenario.startingCash - contract.checks.extended.cost);
});

test('invalid actions and insufficient capital leave all game state intact', () => {
  const state = createGame();
  state.cash = contract.checks.standard.cost - 1;
  const before = structuredClone(state);
  assert.notEqual(acceptContract(state, 'standard'), '');
  assert.notEqual(acceptContract(state, '__proto__'), '');
  assert.notEqual(launch(state), '');
  assert.notEqual(orderVehicle(state), '');
  setSpeed(state, 7);
  advance(state, Infinity);
  assert.deepEqual(state, before);
  state.vehicle = null;
  assert.notEqual(orderVehicle(state), '');
});

test('accepting twice cannot double-charge or replace a mission in preparation', () => {
  const state = createGame();
  assert.equal(acceptContract(state, 'standard'), '');
  const before = structuredClone(state);
  assert.notEqual(acceptContract(state, 'extended'), '');
  assert.notEqual(launch(state), '');
  assert.deepEqual(state, before);
});
