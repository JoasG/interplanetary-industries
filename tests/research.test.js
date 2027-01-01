import assert from 'node:assert/strict';
import test from 'node:test';
import { monthStart, nextMonth } from '../src/core/clock.js';
import { createGame } from '../src/core/game-state.js';
import { advance, settle } from '../src/core/simulation.js';
import { technologies } from '../src/data/research.js';
import { day, scenario } from '../src/data/scenario.js';
import { falcon } from '../src/data/vehicles.js';
import { decodeSave, encodeSave, saveFiles } from '../src/saves/local.js';
import { availableVehicles } from '../src/systems/contracts.js';
import { setDeveloperOptions } from '../src/systems/developer-options.js';
import { completeTestPrototypes, completeTestWork } from '../src/systems/developer-production.js';
import { createTestWorld } from '../src/systems/developer-tools.js';
import { fixedCosts, researchMonthlyRate } from '../src/systems/economy.js';
import { expandFacility, improveFacility } from '../src/systems/facilities.js';
import { inventory, stockAdd } from '../src/systems/inventory.js';
import { orderComponent, orderForecast, orderPrototype, rocketQuote, setOrderPriority } from '../src/systems/orders.js';
import { factoryAllocations, productionTime } from '../src/systems/production.js';
import {
  fastForwardResearch, qualifyTestTechnology, researchAllocations, researchStatus,
  setResearchPriority, startResearch, testQueue, toggleResearch,
} from '../src/systems/research.js';
import { planExpansion } from '../src/worlds/expansion.js';

const engine = 'merlin_1d', vacuum = 'merlin_1d_vac', first = 'first_stage_11', second = 'second_stage_11';
const integration = 'falcon_11_integration';
const seconds = (state, minutes) => minutes / (state.speed * scenario.minutesPerSecond);
const days = (state, count) => advance(state, seconds(state, count * day));
const roundTrip = state => decodeSave(encodeSave(state));
const near = (value, expected) => assert.ok(Math.abs(value - expected) < .00001, `${value} ≠ ${expected}`);

test('v1.0 starts qualified and engineering uses speltime at every speed, with no start fee', () => {
  for (const speed of scenario.timeSpeeds) {
    const state = createGame();
    assert.equal(researchStatus(state, 'merlin_1c_sl'), 'Qualified');
    assert.equal(researchStatus(state, integration), 'Locked');
    assert.equal(researchStatus(state, vacuum), 'Locked');
    assert.match(startResearch(state, integration), /unavailable/);
    assert.deepEqual(availableVehicles(state).map(vehicle => vehicle.id), [falcon.id]);
    assert.equal(startResearch(state, engine), '');
    assert.equal(state.cash, scenario.startingCash);
    assert.equal(state.ledger.length, 0);
    state.speed = speed;
    advance(state, 1);
    near(state.research[engine].remaining, day * technologies[engine].engineeringDays - speed * scenario.minutesPerSecond);
  }
});

test('same-department priorities redistribute capacity on pause, resume and completion', () => {
  const state = createGame();
  state.speed = 100;
  assert.equal(startResearch(state, engine), '');
  assert.equal(startResearch(state, first), '');
  assert.equal(startResearch(state, second), '');
  setResearchPriority(state, first, 'high');
  setResearchPriority(state, second, 'low');
  days(state, 10);
  near(state.research[first].remaining, 76 * day);
  near(state.research[second].remaining, 64 * day);
  near(state.research[engine].remaining, 95 * day);
  assert.equal(toggleResearch(state, first), '');
  days(state, 10);
  near(state.research[first].remaining, 76 * day);
  near(state.research[second].remaining, 54 * day);
  assert.equal(researchStatus(state, first), 'Paused');
  assert.equal(toggleResearch(state, first), '');
  setResearchPriority(state, first, 'normal');
  assert.deepEqual(researchAllocations(state).map(job => [job.id, job.share]),
    [[engine, 1], [first, 2 / 3], [second, 1 / 3]]);
  days(state, 95);
  assert.equal(researchStatus(state, vacuum), 'Available');
  assert.equal(startResearch(state, vacuum), '');
  days(state, 25); // First stage completes while both structures share the department.
  assert.equal(researchStatus(state, first), 'Hardware available to order');
  near(state.research[second].remaining, 10 * day);
  near(state.research[vacuum].remaining, 27 * day);
  assert.equal(researchAllocations(state).find(job => job.id === second).share, 1);
});

test('department upgrades independently accelerate real engineering and retain paid upkeep', () => {
  const base = createGame(), upgraded = createGame();
  for (const state of [base, upgraded]) {
    state.speed = 100;
    startResearch(state, engine);
    startResearch(state, first);
  }
  assert.equal(expandFacility(upgraded, 'engine_research'), '');
  assert.equal(improveFacility(upgraded, 'engine_research'), '');
  assert.equal(upgraded.cash, scenario.startingCash - 22_000_000);
  assert.equal(researchMonthlyRate(upgraded, new Set()), 231_000);
  assert.equal(researchAllocations(upgraded).find(job => job.id === engine).rate, 2.5);
  days(base, 42);
  days(upgraded, 42);
  assert.equal(researchStatus(upgraded, engine), 'Hardware available to order');
  assert.equal(researchStatus(base, engine), 'In development');
  assert.equal(upgraded.research[first].remaining, base.research[first].remaining);
  assert.deepEqual(roundTrip(upgraded), upgraded);
  assert.equal(startResearch(base, vacuum), '');
  assert.deepEqual(researchAllocations(base).filter(job => job.department === 'engine_research').map(job => job.share), [.5, .5]);
});

test('fixed research payroll is included once and active charges are prorated per UTC department-month', () => {
  const state = createGame();
  state.speed = 100;
  assert.equal(fixedCosts(state).reduce((sum, [, amount]) => sum + amount, 0), 1_500_000);
  const end = nextMonth(0);
  advance(state, seconds(state, end));
  const monthLength = nextMonth(end) - monthStart(end);
  startResearch(state, first);
  startResearch(state, second);
  startResearch(state, engine);
  assert.equal(researchMonthlyRate(state, new Set(researchAllocations(state).map(job => job.department))), 525_000);
  advance(state, seconds(state, monthLength / 2));
  for (const id of [first, second, engine]) toggleResearch(state, id);
  assert.equal(researchMonthlyRate(state, new Set()), 175_000);
  const resumed = roundTrip(state);
  advance(resumed, seconds(state, monthLength / 2));
  const bill = resumed.ledger.filter(entry => entry.minutes > end);
  assert.deepEqual(bill.filter(entry => entry.label.includes('R&D')).map(entry => entry.amount), [-175_000, -100_000, -75_000]);
  assert.equal(resumed.cash, scenario.startingCash - 3_175_000);
  for (const id of [engine, first]) toggleResearch(resumed, id);
  resumed.cash = -1;
  const before = resumed.research[engine].remaining;
  days(resumed, 3);
  assert.equal(resumed.research[engine].remaining, before);
  assert.deepEqual(resumed.researchBilling, {});
});

test('prototype orders share factory capacity and reserve unique cargo away from commercial stock', () => {
  const state = createGame();
  state.speed = 100;
  startResearch(state, engine);
  startResearch(state, first);
  assert.match(orderPrototype(state, engine), /engineering/);
  days(state, 105);
  const before = state.cash;
  assert.equal(orderComponent(state, 'merlin_1d', 1), '');
  assert.equal(orderPrototype(state, first), '');
  assert.equal(state.cash, before - 1_080_000 - 13_200_000);
  assert.match(orderPrototype(state, engine), /already/);
  assert.equal(orderComponent(state, 'merlin_1c_sl', 2), '');
  assert.equal(setResearchPriority(state, engine, 'high'), '');
  settle(state);
  const [prototypeOrder, stageOrder, commercial] = state.orders;
  assert.equal(prototypeOrder.bayDays, 13.5);
  assert.equal(prototypeOrder.priority, 'high');
  assert.equal(setOrderPriority(state, prototypeOrder.id, 'low'), '');
  assert.equal(state.research[engine].priority, 'low');
  const shares = factoryAllocations(state).filter(job => job.facility === 'engine');
  near(shares.find(job => job.order === prototypeOrder).share, 1 / 3);
  near(shares.find(job => job.order === commercial).share, 2 / 3);
  assert.equal(factoryAllocations(state).find(job => job.order === stageOrder).share, 1);
  assert.deepEqual(roundTrip(state), state);

  while (!state.prototypes.some(part => part.technology === engine)) {
    advance(state, seconds(state, productionTime(state) - state.minutes) + .001);
  }
  const part = state.prototypes.find(part => part.technology === engine);
  const move = state.transports.find(move => move.prototypeId === part.id);
  assert.equal(move.to, 'merlin_test');
  assert.equal(move.from, 'engine');
  assert.equal(part.revision, 1);
  assert.equal(part.condition, 1);
  assert.equal(part.reservedFor, undefined);
  assert.equal(researchStatus(state, engine), 'Hardware in transit');
  assert.equal(testQueue(state, 'merlin_test').inbound.length, 1);
  assert.equal(inventory(state).prototypeUnits, 1);
  assert.deepEqual(roundTrip(state), state);
  const corrupt = JSON.parse(encodeSave(state));
  corrupt.state.transports.find(item => item.prototypeId === part.id).to = 'stage_test';
  assert.throws(() => decodeSave(JSON.stringify(corrupt)), /invalid/i);
  advance(state, 25);
  assert.equal(researchStatus(state, engine), 'Ready for testing');
  assert.equal(researchStatus(state, first), 'Ready for testing');
  assert.equal(testQueue(state, 'stage_test').assigned[0].technology, first);
  assert.equal(rocketQuote(state, falcon.id).lines.find(line => line.type === 'merlin_1c_sl').stock, 2);
  assert.equal(rocketQuote(state, falcon.id).lines.find(line => line.type === 'first_stage_structure').stock, 0);
  assert.equal(researchStatus(state, integration), 'Locked');
  assert.deepEqual(roundTrip(state), state);
});

test('full prototype storage blocks production until a normal upgrade frees space', () => {
  const state = createTestWorld();
  startResearch(state, engine);
  fastForwardResearch(state, 1);
  settle(state);
  stockAdd(state, 'merlin_1c_sl', 'engine', inventory(state).limit);
  assert.equal(orderPrototype(state, engine), '');
  settle(state);
  let [order] = state.orders;
  assert.equal(orderForecast(state, order).facility, 'warehouse');
  completeTestPrototypes(state);
  assert.equal(state.prototypes.length, 0);
  assert.equal(expandFacility(state, 'warehouse'), '');
  settle(state);
  completeTestPrototypes(state);
  assert.equal(state.prototypes.length, 1);
  assert.equal(inventory(state).used, 121);
});

test('isolated instant actions respect slots, populate real test queues and can simulate qualification', async () => {
  const normal = createGame();
  assert.throws(() => fastForwardResearch(normal, 1), /developer test world/);
  assert.throws(() => qualifyTestTechnology(normal, engine), /developer test world/);
  const state = createTestWorld();
  setDeveloperOptions(state, { instantResearch: true });
  for (const id of [engine, vacuum, first, second]) {
    assert.equal(startResearch(state, id), '');
    settle(state);
    assert.equal(orderPrototype(state, id), '');
    settle(state);
  }
  setDeveloperOptions(state, { instantPrototypes: true });
  settle(state);
  assert.equal(state.prototypes.length, 4);
  assert.equal(testQueue(state, 'stage_test').inbound.length, 2);
  completeTestWork(state, false, true);
  assert.equal(testQueue(state, 'stage_test').assigned.length, 1);
  assert.equal(testQueue(state, 'stage_test').waiting.length, 1);
  assert.equal(researchStatus(state, integration), 'Locked');
  for (const id of [engine, vacuum, first, second]) assert.equal(qualifyTestTechnology(state, id), '');
  assert.equal(researchStatus(state, integration), 'Available');
  assert.equal(startResearch(state, integration), '');
  fastForwardResearch(state, 1);
  settle(state);
  assert.equal(researchStatus(state, integration), 'Awaiting qualification evidence');
  qualifyTestTechnology(state, integration);
  assert.deepEqual(availableVehicles(state).map(vehicle => vehicle.id), [falcon.id, 'falcon-9-v1-1']);
  assert.equal(state.prototypes[0].revision, 1);
  assert.equal(state.revisions[engine].at(-1).number, 2);
  assert.equal(state.revisions[engine].at(-1).maturity, 'qualified');
  const devSave = saveFiles('developer').export(state);
  assert.deepEqual(await saveFiles('developer').import(new Blob([devSave])), state);
  await assert.rejects(saveFiles().import(new Blob([devSave])), /different game mode/);
});

test('v5 saves retain annexes and old vehicle identities across serial allocation', () => {
  const state = createGame();
  const old = JSON.parse(encodeSave(state));
  old.version = 5;
  old.state.nextId = 35;
  old.state.expansions = [{ parentId: 'test_workshop', step: 0 }, { parentId: 'test_workshop', step: 2 }];
  let site;
  for (let i = 0; i < 6; i++) {
    site = planExpansion('merlin_test', decodeSave(JSON.stringify(old)).expansions);
    old.state.expansions.push({ parentId: site.parentId, step: i });
  }
  for (const key of ['nextVehicleSerial', 'prototypes', 'revisions', 'research', 'researchBilling']) delete old.state[key];
  delete old.state.fleet[0].serial;
  const migrated = decodeSave(JSON.stringify(old));
  assert.equal(migrated.fleet[0].serial, 1);
  assert.equal(migrated.nextVehicleSerial, 35);
  assert.equal(migrated.expansions.length, 8);
  assert.deepEqual(roundTrip(migrated), migrated);
  setDeveloperOptions(migrated, { refillRockets: true });
  settle(migrated);
  assert.deepEqual(migrated.fleet.map(vehicle => vehicle.serial), [1, 35]);
  assert.equal(migrated.nextVehicleSerial, 36);
});
