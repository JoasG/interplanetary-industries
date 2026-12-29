import test from 'node:test';
import assert from 'node:assert/strict';
import { day, components, falcon, scenario } from '../src/data/scenario.js';
import { cues, phaseAt, sequenceSeconds, telemetry } from '../src/data/flight.js';
import { acceptanceReason } from '../src/systems/contracts.js';
import { cashWarning } from '../src/systems/economy.js';
import { acceptContract, activeMission, advance, createGame, expandFacility, launch, launchCost, setSpeed, settle } from '../src/systems/operations.js';
import { cancelOrder, capacity, inventory, orderComponent, orderRocket, orderStatus, rocketQuote, stockAdd } from '../src/systems/production.js';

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
  assert.ok(order.lines.every(line => line.queued === 0 && !line.ends.length));
  assert.equal(state.transports.filter(move => move.orderId === order.id).length, 0);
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
  assert.equal(activeMission(state).vehicleId, shipment.vehicleId);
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

test('FIFO fabrication orders run in parallel across bays with functional expansions', () => {
  const state = createGame();
  orderComponent(state, sl, 4);
  const first = state.orders[0];
  orderComponent(state, sl, 2);
  const second = state.orders[1];
  orderComponent(state, 'first_stage_structure', 1);
  settle(state);
  assert.equal(first.lines[0].ends.length, 2);
  assert.equal(second.lines[0].ends.length, 0);
  assert.equal(state.orders[2].lines[0].ends.length, 1);
  assert.equal(expandFacility(state, 'engine'), '');
  settle(state);
  assert.equal(capacity(state, 'engine'), 3);
  assert.equal(first.lines[0].ends.length, 3);
  assert.equal(second.lines[0].ends.length, 0);
  setSpeed(state, 100);
  advance(state, 2);
  assert.equal(first.lines[0].done, 3);
  assert.equal(second.lines[0].ends.length, 2);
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
  assert.equal(inventory(state).available[sl], 9);
  assert.equal(state.stock[sl].assembly, 9);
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
  assert.equal(inventory(state).booked, 2);
  assert.equal(inventory(state).limit, 180);
});

test('cancellation refunds unstarted units, retains in-progress units and ignores repeats', () => {
  const state = createGame();
  orderComponent(state, sl, 4);
  const id = orderId(state);
  settle(state);
  assert.equal(cancelOrder(state, id), '');
  assert.equal(state.cash, 48_000_000);
  assert.notEqual(cancelOrder(state, id), '');
  setSpeed(state, 100);
  advance(state, 3);
  assert.equal(inventory(state).available[sl], 2);
  assert.equal(state.orders.length, 0);
  assert.equal(state.cash, 48_000_000);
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
  assert.match(orderComponent(state, sl, 2), /capital/);
  assert.match(expandFacility(state, 'engine'), /capital/);
  assert.notEqual(orderComponent(state, '__proto__', 2), '');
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
    assert.ok(Math.abs((activeMission(state)?.elapsed ?? 0) - (speed ? 2 : 0)) < 1e-10);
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
    const idle = !activeMission(state);
    if (idle && state.fleet.some(vehicle => vehicle.status === 'ready')) {
      const offer = compatible(state);
      assert.equal(acceptContract(state, offer.id), '');
      assert.equal(launch(state, offer.id), '');
      setSpeed(state, 1);
      advance(state, sequenceSeconds);
      launched++;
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
    if (state.orders.length < 3) assert.equal(orderRocket(state, falcon.id), '');
    const ready = state.fleet.find(item => item.status === 'ready');
    if (ready) {
      const offer = compatible(state);
      acceptContract(state, offer.id);
      launch(state, offer.id);
      setSpeed(state, 1);
      advance(state, sequenceSeconds);
      if (state.minutes < 365 * day) early++;
      else late++;
    }
    setSpeed(state, 100);
    advance(state, .1);
  }
  assert.ok(early >= 3, `First year: ${early}`);
  assert.ok(late >= 5 && late <= 7, `Second year: ${late}`);
});
