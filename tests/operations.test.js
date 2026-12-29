import { nextMonth } from '../src/core/clock.js';
import { createGame } from '../src/core/game-state.js';
import { advance, setSpeed, settle } from '../src/core/simulation.js';
import { cues, phaseAt, sequenceSeconds, telemetry } from '../src/data/flight.js';
import { day, scenario } from '../src/data/scenario.js';
import { components, falcon } from '../src/data/vehicles.js';
import { acceptContract, acceptanceReason } from '../src/systems/contracts.js';
import { cashWarning, fixedCosts } from '../src/systems/economy.js';
import { capacity, expandFacility, improveFacility } from '../src/systems/facilities.js';
import { inventory, stockAdd } from '../src/systems/inventory.js';
import { activeMission, launch, launchCost, launchReason, operationDays, reserveVehicle } from '../src/systems/missions.js';
import { cancelOrder, componentQuote, orderComponent, orderRocket, orderStatus, rocketQuote, setOrderPriority } from '../src/systems/orders.js';
import { factoryAllocations } from '../src/systems/production.js';
import test from 'node:test';
import assert from 'node:assert/strict';

function prepare(state) {
  const { speed } = state;
  setSpeed(state, 100);
  const remaining = Math.max(...state.missions.filter(mission => mission.status === 'preparing').map(mission =>
    mission.prepareUntil - state.minutes), 0);
  advance(state, remaining / (100 * scenario.minutesPerSecond));
  setSpeed(state, speed);
}
const sl = 'merlin_1c_sl';
const orderId = state => state.orders.at(-1).id;
const compatible = state => state.offers.find(offer => !acceptanceReason(state, offer));
function until(state, condition, limit = 400) {
  for (let i = 0; i < limit && !condition(); i++) advance(state, 1);
  assert.ok(condition(), 'Timed out waiting for operation');
}

test('full paid production, transport, 60s launch and contract settlement', () => {
  const state = createGame(), offer = compatible(state);
  assert.equal(state.cash, 50_000_000);
  assert.equal(state.fleet[0].status, 'ready');
  assert.equal(acceptContract(state, offer.id), '');
  const advancePaid = offer.award * .2;
  assert.equal(state.cash, 50_000_000 + advancePaid);
  assert.equal(orderRocket(state, falcon.id), '');
  assert.equal(state.cash, 50_000_000 + advancePaid - 28_500_000);
  setSpeed(state, 100);
  until(state, () => state.transports.some(move => move.from === 'engine'));
  const order = state.orders[0];
  assert.ok(order.lines.some(line => line.delivered < line.total));
  until(state, () => order.status === 'assembling');
  assert.ok(order.lines.every(line => line.queued === 0 && !line.work.length));
  assert.equal(state.transports.filter(move => move.orderId === order.id).length, 0);
  assert.equal(acceptContract(state, compatible(state).id), '');
  assert.equal(expandFacility(state, 'hif'), '');
  until(state, () => state.transports.some(move => move.to === 'hif'));
  const shipment = state.transports.find(move => move.to === 'hif');
  assert.ok(shipment.duration - shipment.elapsed > 8);
  assert.equal(state.fleet.find(item => item.id === shipment.vehicleId).status, 'transport');
  until(state, () => state.fleet.some(item => item.id === shipment.vehicleId && item.status === 'ready'));
  setSpeed(state, 1);
  const cash = state.cash;
  assert.equal(launch(state, offer.id, shipment.vehicleId), '');
  assert.equal(state.cash, cash - launchCost);
  assert.equal(state.missions[0].vehicleId, shipment.vehicleId);
  assert.equal(state.missions[0].status, 'preparing');
  prepare(state);
  assert.notEqual(launch(state, offer.id), '');
  const visited = new Set([phaseAt(0).id]);
  for (let i = 1; i < sequenceSeconds; i++) {
    advance(state, 1);
    visited.add(phaseAt(activeMission(state).elapsed).id);
  }
  assert.equal(visited.size, 13);
  assert.equal(state.cash, cash - launchCost);
  assert.ok(telemetry(cues.seco).altitude >= 190);
  advance(state, 1);
  assert.equal(activeMission(state), undefined);
  assert.equal(state.missions[0].status, 'complete');
  assert.equal(state.cash, cash - launchCost + offer.award - advancePaid);
  assert.equal(state.fleet[0].id, 1);
  advance(state, 15);
  assert.equal(state.ledger.filter(entry => entry.label.includes('payload delivery')).length, 1);
});

test('one order uses the entire factory, expansions accelerate it, and priorities share capacity per order', () => {
  const state = createGame();
  orderComponent(state, sl, 4);
  settle(state);
  assert.equal(factoryAllocations(state)[0].rate, 2);
  assert.equal(expandFacility(state, 'engine'), '');
  assert.equal(factoryAllocations(state)[0].rate, 4);
  advance(state, 50);
  assert.equal(state.orders[0].lines[0].done, 1);
  orderComponent(state, sl, 1);
  settle(state);
  assert.deepEqual(factoryAllocations(state).map(job => job.rate), [2, 2]);
  state.cash += 28_500_000;
  orderRocket(state, falcon.id);
  settle(state);
  const [normal, low, high] = state.orders;
  setOrderPriority(state, high.id, 'high');
  setOrderPriority(state, low.id, 'low');
  const engines = () => factoryAllocations(state).filter(job => job.facility === 'engine');
  assert.deepEqual(engines().map(job => job.share), [2/7, 1/7, 4/7]);
  const before = normal.lines[0].work[0];
  setOrderPriority(state, normal.id, 'high');
  assert.equal(normal.lines[0].work[0], before);
  assert.deepEqual(engines().map(job => job.share), [4/9, 1/9, 4/9]);
  cancelOrder(state, low.id); // The started unit still completes and becomes stock.
  setSpeed(state, 100);
  until(state, () => !state.orders.includes(low), 25);
  assert.ok(engines().every(job => job.share === .5 || job.share === 1));
  assert.ok(state.ledger.some(entry => entry.label.includes('stock reuse credit')));
});

test('rocket orders reserve purchased stock once and reuse cargo retained on cancellation', () => {
  const state = createGame();
  state.cash = 100_000_000;
  stockAdd(state, sl, 'engine', 9);
  assert.equal(rocketQuote(state, falcon.id).cost, 19_500_000);
  orderRocket(state, falcon.id);
  const first = orderId(state);
  assert.equal(rocketQuote(state, falcon.id).cost, 28_500_000);
  orderRocket(state, falcon.id);
  assert.equal(inventory(state).available[sl], 0);
  assert.equal(state.transports[0].items[0].count, 9);
  settle(state);
  assert.equal(state.orders[0].lines[0].queued, 0);
  assert.equal(state.orders[1].lines[0].total, 9);
  const cash = state.cash;
  assert.equal(cancelOrder(state, first), '');
  assert.notEqual(cancelOrder(state, first), '');
  assert.ok(state.cash > cash);
  assert.ok(state.cash < cash + 19_500_000);
  advance(state, 5);
  assert.equal(inventory(state).available[sl], 1);
  assert.equal(inventory(state).reserved[sl], 8);
  assert.equal(state.ledger.filter(entry => entry.label.includes('stock reuse credit')).at(-1).amount, 8_000_000);
});

test('full storage blocks fabrication and frees up after a warehouse expansion', () => {
  const state = createGame();
  stockAdd(state, sl, 'engine', 120);
  orderComponent(state, sl, 2);
  settle(state);
  assert.equal(orderStatus(state, state.orders[0]), 'Waiting for component storage');
  assert.equal(inventory(state).booked, 0);
  assert.equal(expandFacility(state, 'warehouse'), '');
  settle(state);
  assert.equal(inventory(state).booked, 1);
  assert.equal(inventory(state).limit, 180);
});

test('cancellation refunds unstarted units, retains in-progress units and ignores repeats', () => {
  const state = createGame();
  orderComponent(state, sl, 4);
  const id = orderId(state);
  settle(state);
  assert.equal(cancelOrder(state, id), '');
  assert.equal(state.cash, 49_000_000);
  assert.notEqual(cancelOrder(state, id), '');
  setSpeed(state, 100);
  advance(state, 3);
  assert.equal(inventory(state).available[sl], 1);
  assert.equal(state.orders.length, 0);
  assert.equal(state.cash, 49_000_000);
});

test('offers renew on acceptance and expiry, including incompatible payloads and multiple active contracts', () => {
  const state = createGame();
  const first = compatible(state);
  assert.equal(acceptContract(state, first.id), '');
  assert.notEqual(acceptContract(state, first.id), '');
  assert.equal(acceptContract(state, compatible(state).id), '');
  assert.equal(state.contracts.length, 2);
  assert.equal(state.offers.length, 3);
  setSpeed(state, 100);
  let heavy;
  until(state, () => {
    heavy = state.offers.find(offer => offer.massKg > falcon.maxPayloadKg);
    return heavy;
  });
  assert.match(acceptContract(state, heavy.id), /capacity/);
  const ids = state.offers.map(offer => offer.id);
  advance(state, 15);
  assert.ok(state.offers.every(offer => !ids.includes(offer.id)));
  until(state, () => state.contracts.every(contract => contract.status === 'expired'));
  assert.equal(state.ledger.filter(entry => entry.label.includes('expired advance')).length, 2);
  assert.equal(state.offers.length, 3);
});

test('insufficient funds and invalid actions keep state unchanged', () => {
  const state = createGame();
  acceptContract(state, compatible(state).id);
  state.cash = 999_999;
  const before = structuredClone(state);
  assert.match(launch(state, state.contracts[0].id), /capital/);
  assert.match(orderRocket(state, falcon.id), /capital/);
  const quote = componentQuote(state, sl, 2);
  assert.equal(quote.cost, 2_000_000);
  assert.match(quote.reason, /capital/);
  assert.equal(orderComponent(state, sl, 2), quote.reason);
  assert.match(expandFacility(state, 'engine'), /capital/);
  const invalid = componentQuote(state, '__proto__', 2);
  assert.equal(invalid.cost, undefined);
  assert.ok(invalid.reason);
  assert.equal(orderComponent(state, '__proto__', 2), invalid.reason);
  assert.notEqual(orderRocket(state, '__proto__'), '');
  assert.notEqual(cancelOrder(state, 99), '');
  setSpeed(state, 7);
  advance(state, Infinity);
  assert.deepEqual(state, before);
  assert.ok(cashWarning(state));
});

test('all clock speeds, real-time transports, paused missions and once-only monthly bills', () => {
  for (const speed of scenario.timeSpeeds) {
    const state = createGame();
    stockAdd(state, sl, 'engine', 9);
    orderRocket(state, falcon.id);
    acceptContract(state, compatible(state).id);
    launch(state, state.contracts[0].id);
    setSpeed(state, speed);
    advance(state, 2);
    assert.equal(state.minutes, 2 * speed * scenario.minutesPerSecond);
    assert.ok(Math.abs((activeMission(state)?.elapsed ?? 0) - Math.max(0, 2 - operationDays.hif * day / (speed * scenario.minutesPerSecond))) < 1e-10);
    assert.ok(Math.abs(state.transports[0].elapsed - (speed ? 2 : 0)) < 1e-10);
    advance(state, 3);
    assert.equal(inventory(state).available[sl], 0);
    assert.equal(state.orders[0].lines[0].delivered, speed ? 9 : 0);
  }
  const state = createGame();
  setSpeed(state, 100);
  advance(state, 74);
  const debits = state.ledger.filter(entry => entry.label === 'Personnel');
  assert.equal(debits.length, 12);
  assert.equal(new Set(debits.map(entry => entry.minutes)).size, 12);
  assert.equal(state.cash, scenario.startingCash - 12 * (scenario.payroll + scenario.maintenance));
});

test('a prudent first year grows from opening capital with actual production and launches', () => {
  const state = createGame();
  let launched = 0, minCash = state.cash;
  while (state.minutes < 365 * day) {
    if (state.fleet.some(vehicle => vehicle.status === 'ready')) {
      if (!state.contracts.some(item => item.status === 'accepted')) acceptContract(state, compatible(state).id);
      const contract = state.contracts.find(item => item.status === 'accepted');
      if (!launchReason(state, contract)) {
        assert.equal(launch(state, contract.id), '');
        setSpeed(state, 1);
        prepare(state);
        advance(state, sequenceSeconds);
        launched++;
      }
    }
    if (!state.orders.some(order => order.status !== 'assembling') &&
      state.fleet.length + state.orders.length < 2 && state.cash >= 60_000_000) assert.equal(orderRocket(state, falcon.id), '');
    setSpeed(state, 100);
    advance(state, .25);
    minCash = Math.min(minCash, state.cash);
  }
  assert.ok(launched >= 3);
  assert.ok(minCash > 35_000_000);
  assert.ok(state.cash > scenario.startingCash, JSON.stringify({cash: state.cash, launched, minCash}));
});

test('base fabrication and assembly can sustain nearly six annual rockets after warmup', () => {
  const state = createGame();
  state.cash = 2_000_000_000;
  state.fleet.length = 0;
  let early = 0, late = 0;
  while (state.minutes < 2 * 365 * day) {
    if (!state.orders.some(order => order.status !== 'assembling') && state.fleet.length + state.orders.length < 2) {
      assert.equal(orderRocket(state, falcon.id), '');
    }
    const ready = state.fleet.find(item => item.status === 'ready');
    if (ready) {
      if (!state.contracts.some(item => item.status === 'accepted')) acceptContract(state, compatible(state).id);
      const contract = state.contracts.find(item => item.status === 'accepted');
      if (!launchReason(state, contract)) {
        assert.equal(launch(state, contract.id), '');
        setSpeed(state, 1);
        prepare(state);
        advance(state, sequenceSeconds);
        if (state.minutes < 365 * day) early++;
        else late++;
      }
    }
    setSpeed(state, 20);
    advance(state, .1);
  }
  assert.ok(early >= 3, `First year: ${early}`);
  assert.ok(late >= 5 && late <= 7, `Second year: ${late}`);
});

test('assembly stays exclusive, keeps started work and chooses ready rockets by priority', () => {
  const state = createGame();
  state.cash = 300_000_000;
  state.fleet = [];
  for (const [type, count] of Object.entries(falcon.recipe)) stockAdd(state, type, 'assembly', 3 * count);
  orderRocket(state, falcon.id);
  settle(state);
  const first = state.orders[0];
  assert.equal(first.endsAt, 60 * day);
  orderRocket(state, falcon.id);
  orderRocket(state, falcon.id);
  const high = state.orders.at(-1);
  setOrderPriority(state, high.id, 'high');
  settle(state);
  assert.equal(high.endsAt, undefined);
  assert.equal(improveFacility(state, 'assembly'), '');
  assert.equal(expandFacility(state, 'assembly'), '');
  settle(state);
  assert.equal(first.endsAt, 60 * day);
  assert.equal(high.endsAt, 45 * day);
  assert.equal(state.orders[1].endsAt, undefined);
});

test('second pad, HIF and tank upgrades support two paid missions and impose independent cooldowns', () => {
  const state = createGame();
  state.cash = 200_000_000;
  for (const id of ['pad1', 'hif', 'launch_tanks']) assert.equal(expandFacility(state, id), '');
  for (const id of ['pad1', 'hif', 'launch_tanks']) assert.equal(improveFacility(state, id), '');
  const secondId = state.nextId++;
  state.fleet.push({ id: secondId, type: falcon.id, status: 'ready' });
  const first = compatible(state).id;
  acceptContract(state, first);
  const second = compatible(state).id;
  acceptContract(state, second);
  assert.equal(reserveVehicle(state, secondId, first), '');
  assert.match(launch(state, second, secondId), /compatible/);
  assert.equal(launch(state, first), '');
  assert.equal(state.missions[0].vehicleId, secondId);
  assert.equal(launch(state, second), '');
  assert.notEqual(state.missions[0].padId, state.missions[1].padId);
  assert.equal(state.missions[1].prepareUntil, 4.5 * day);
  assert.equal(state.fuelReady[0], (4.5 + 16 * .65) * day);
  assert.notEqual(reserveVehicle(state, secondId), '');
  assert.notEqual(launch(state, first), '');
  prepare(state);
  assert.ok(state.missions.every(mission => mission.status === 'active'));
  advance(state, sequenceSeconds);
  assert.ok(state.missions.every(mission => mission.status === 'complete'));
  assert.equal(state.ledger.filter(entry => entry.label.includes('payload delivery')).length, 2);
  assert.equal(state.padReady.pad1, state.minutes + 12 * .65 * day);
});

test('paid upgrades post their published price and actual incremental monthly charge', () => {
  const state = createGame();
  assert.equal(expandFacility(state, 'engine'), '');
  assert.equal(improveFacility(state, 'engine'), '');
  assert.equal(state.cash, 18_000_000);
  assert.equal(fixedCosts(state).reduce((sum, [, value]) => sum + value, 0), 1_596_000);
  setSpeed(state, 100);
  advance(state, nextMonth(state.minutes) / (100 * scenario.minutesPerSecond));
  assert.equal(state.cash, 16_404_000);
});

test('a rocket reaches assembly sooner when both fabrication bottlenecks are expanded', () => {
  const startAssembly = expanded => {
    const state = createGame();
    state.cash = 120_000_000;
    if (expanded) for (const facility of ['engine', 'structures']) assert.equal(expandFacility(state, facility), '');
    orderRocket(state, falcon.id);
    setSpeed(state, 20);
    until(state, () => state.orders[0]?.status === 'assembling');
    return state.orders[0].assemblyStartedAt;
  };
  assert.ok(startAssembly(false) - startAssembly(true) > 25 * day);
});

test('a base pad becomes ready before the automatic propellant refill finishes', () => {
  const state = createGame();
  state.fleet.push({ id: state.nextId++, type: falcon.id, status: 'assembled' });
  const first = compatible(state).id;
  acceptContract(state, first);
  assert.equal(launch(state, first), '');
  prepare(state);
  advance(state, sequenceSeconds);
  const next = compatible(state).id;
  acceptContract(state, next);
  const contract = state.contracts.at(-1);
  assert.match(launchReason(state, contract), /cooling down/);
  setSpeed(state, 100);
  advance(state, 12 * day / (100 * scenario.minutesPerSecond));
  assert.match(launchReason(state, contract), /Propellant resupply/);
  advance(state, day / (100 * scenario.minutesPerSecond));
  assert.equal(launchReason(state, contract), '');
});
