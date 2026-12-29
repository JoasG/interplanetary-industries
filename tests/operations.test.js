import test from 'node:test';
import assert from 'node:assert/strict';
import { contracts, defaultContractId, preparationPlans, scenario } from '../src/data/scenario.js';
import {
  acceptContract, advance, canAccept, createGame, falcon, launch, manufactureVehicle,
  missionPlan, preparationProgress, preparationStage, setSpeed,
} from '../src/systems/operations.js';

const introductory = contracts[defaultContractId];
const standard = preparationPlans.standard;
const extended = preparationPlans.extended;
const flightDuration = scenario.countdownSeconds + scenario.flightSeconds;

function prepare(state, checks = 'standard', offer = defaultContractId) {
  assert.equal(acceptContract(state, checks, offer), '');
  setSpeed(state, 20);
  advance(state, 40);
  assert.equal(state.mission.phase, 'ready');
  assert.equal(state.speed, 0);
}

test('the introductory flight finances a new vehicle and another contract', () => {
  const state = createGame();
  prepare(state);
  assert.equal(state.minutes, standard.minutes);
  assert.equal(state.cash, scenario.startingCash - standard.cost);
  assert.equal(launch(state), '');
  assert.equal(state.mission.phase, 'countdown');
  assert.equal(state.speed, 1);
  assert.notEqual(launch(state), '');
  assert.equal(state.vehicle.status, 'assigned');

  advance(state, flightDuration + 8);
  assert.equal(state.minutes, standard.minutes + scenario.countdownMinutes + scenario.flightMinutes);
  assert.equal(state.mission.phase, 'success');
  assert.equal(state.vehicle, null);
  const payment = scenario.startingCash - standard.cost + introductory.award;
  assert.equal(state.cash, payment);
  advance(state, 100);
  assert.equal(state.cash, payment);

  assert.equal(manufactureVehicle(state), '');
  assert.notEqual(manufactureVehicle(state), '');
  assert.equal(state.cash, payment - falcon.manufacturingCost);
  assert.equal(state.vehicle.status, 'manufacturing');
  assert.notEqual(canAccept(state, 'standard'), '');
  setSpeed(state, 20);
  advance(state, 20);
  assert.equal(state.vehicle.id, 2);
  assert.equal(state.vehicle.status, 'ready');
  assert.equal(state.minutes, standard.minutes + scenario.countdownMinutes + scenario.flightMinutes + falcon.manufacturingMinutes);
  assert.equal(state.speed, 0);
  prepare(state, 'extended', 'ocean-research');
  assert.equal(state.mission.id, 2);
  assert.equal(state.vehicle.status, 'assigned');
});

test('three contracts have distinct payout, deadline, and payload and enforce plan requirements', () => {
  const offers = Object.values(contracts);
  for (const field of ['award', 'deadlineMinutes', 'massKg']) {
    assert.equal(new Set(offers.map(offer => offer[field])).size, 3);
  }
  for (const offer of offers) {
    const state = createGame();
    const checks = offer.plans[0];
    const plan = missionPlan(offer.id, checks);
    if (checks === 'extended') {
      assert.notEqual(canAccept(state, 'standard', offer.id), '');
      assert.equal(state.cash, scenario.startingCash);
    }
    prepare(state, checks, offer.id);
    assert.equal(state.mission.readyAt, plan.minutes);
    assert.equal(state.mission.deadlineAt, offer.deadlineMinutes);
    assert.equal(state.cash, scenario.startingCash - plan.cost);
    launch(state);
    advance(state, flightDuration);
    assert.equal(state.cash, scenario.startingCash - plan.cost + offer.award);
  }
});

test('preparation exposes rollout, erection, and propellant loading on the same calendar', () => {
  const state = createGame();
  acceptContract(state, 'standard');
  assert.equal(preparationStage(state), 'Rollout to the pad');
  assert.equal(preparationProgress(state), 0);
  advance(state, 7.2);
  assert.equal(preparationStage(state), 'Vehicle erection');
  assert.equal(preparationProgress(state), .6);
  advance(state, 3);
  assert.equal(preparationStage(state), 'Propellant loading');
  advance(state, 2);
  assert.equal(state.mission.phase, 'ready');
  assert.equal(state.speed, 0);
});

test('pause stops countdown and ascent and launch runs at normal speed', () => {
  const state = createGame();
  setSpeed(state, 5);
  advance(state, 2);
  assert.equal(state.minutes, 2 * scenario.minutesPerSecond * 5);
  setSpeed(state, 0);
  advance(state, 100);
  assert.equal(state.minutes, 2 * scenario.minutesPerSecond * 5);
  prepare(state);
  launch(state);
  setSpeed(state, 20);
  assert.equal(state.speed, 1);
  advance(state, 2);
  const time = state.minutes;
  setSpeed(state, 0);
  advance(state, 500);
  assert.equal(state.minutes, time);
  assert.equal(state.mission.countdownSeconds, 2);
  setSpeed(state, 1);
  advance(state, scenario.countdownSeconds - 2 + 2.5);
  assert.equal(state.mission.flightSeconds, 2.5);
  assert.equal(state.mission.phase, 'flight');
  setSpeed(state, 0);
  advance(state, 500);
  assert.equal(state.mission.flightSeconds, 2.5);
  setSpeed(state, 1);
  advance(state, scenario.flightSeconds - 2.5);
  assert.equal(state.mission.phase, 'success');
});

test('a missed window charges preparation and releases the unflown rocket', () => {
  const state = createGame();
  prepare(state, 'extended');
  setSpeed(state, 1);
  advance(state, (introductory.deadlineMinutes - extended.minutes - .5) / scenario.minutesPerSecond);
  assert.notEqual(launch(state), '');
  advance(state, 1);
  assert.equal(state.minutes, introductory.deadlineMinutes);
  assert.equal(state.mission.phase, 'failed');
  assert.equal(state.vehicle.status, 'ready');
  assert.equal(state.cash, scenario.startingCash - extended.cost);
  assert.equal(acceptContract(state, 'standard'), '');
  assert.equal(state.mission.vehicleId, 1);
});

test('later on-time flights succeed and pay the contracted award once', () => {
  const state = createGame();
  state.nextFlight = 2;
  prepare(state, 'extended');
  launch(state);
  advance(state, flightDuration + 20);
  assert.equal(state.mission.phase, 'success');
  assert.equal(state.vehicle, null);
  const cash = scenario.startingCash - extended.cost + introductory.award;
  assert.equal(state.cash, cash);
  advance(state, 200);
  assert.equal(state.cash, cash);
});

test('the calendar has 100× while rollout takes the same real time at every running speed', () => {
  const first = createGame();
  const second = createGame();
  setSpeed(second, 100);
  advance(second, 1);
  assert.equal(second.minutes, 7200);
  const start = second.minutes;
  for (const state of [first, second]) {
    acceptContract(state, 'standard');
    advance(state, 4);
  }
  assert.equal(first.minutes, second.minutes - start);
  assert.equal(preparationProgress(first), preparationProgress(second));
});

test('invalid actions and insufficient capital leave all game state intact', () => {
  const state = createGame();
  state.cash = standard.cost - 1;
  const before = structuredClone(state);
  assert.notEqual(acceptContract(state, 'standard'), '');
  assert.notEqual(acceptContract(state, '__proto__'), '');
  assert.notEqual(acceptContract(state, 'standard', '__proto__'), '');
  assert.notEqual(launch(state), '');
  assert.notEqual(manufactureVehicle(state), '');
  setSpeed(state, 7);
  advance(state, Infinity);
  assert.deepEqual(state, before);
  state.vehicle = null;
  assert.notEqual(manufactureVehicle(state), '');
});

test('accepting twice cannot double-charge or replace a mission in preparation', () => {
  const state = createGame();
  assert.equal(acceptContract(state, 'standard'), '');
  const before = structuredClone(state);
  assert.notEqual(acceptContract(state, 'extended', 'telecom-relay'), '');
  assert.notEqual(launch(state), '');
  assert.deepEqual(state, before);
});
