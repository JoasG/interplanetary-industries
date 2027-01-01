import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from '../src/core/game-state.js';
import { advance, settle } from '../src/core/simulation.js';
import { cues, sequenceSeconds } from '../src/data/flight.js';
import { day } from '../src/data/scenario.js';
import { falcon } from '../src/data/vehicles.js';
import { decodeSave, encodeSave } from '../src/saves/local.js';
import { acceptContract, refreshOffers } from '../src/systems/contracts.js';
import { forceNext, forcedOutcome, setDeveloperOptions } from '../src/systems/developer-options.js';
import { createTestWorld } from '../src/systems/developer-tools.js';
import { capacity, expandFacility, improveFacility } from '../src/systems/facilities.js';
import { canQualify, groundTestProbabilities, engineKit, startGroundTest, testProgress, testQuote, testSeconds } from '../src/systems/ground-testing.js';
import { inventory } from '../src/systems/inventory.js';
import { flightCode, launch, launchCost, launchTestFlight, missionDuration, missionResult, testVehicles } from '../src/systems/missions.js';
import { componentQuote, orderPrototype, orderRocket, prototypeQuote } from '../src/systems/orders.js';
import { engineOutReliability, recordFlightKnowledge, vehicleEstimate, vehicleProfile, vehicleReliability } from '../src/systems/reliability.js';
import { issueRevision, partEligible, partReliability, qualified, researchStatus, startResearch } from '../src/systems/research.js';
import { setTestReputation } from '../src/systems/reputation.js';
import { groundTestEffect } from '../src/rendering/test-view.js';
import { makeVehicle } from '../src/systems/vehicle-identity.js';

const engine = 'merlin_1d', vacuum = 'merlin_1d_vac', first = 'first_stage_11', second = 'second_stage_11';
const instant = { instantResearch: true, instantPrototypes: true, instantTransport: true, instantPreparation: true };
const launchOptions = { ignoreLaunchCooldown: true, refillRockets: true };
const compatible = state => state.offers.find(offer => offer.massKg <= falcon.maxPayloadKg);
const roundTrip = (state, world = 'developer') => decodeSave(encodeSave(state, world), world);

function prepare(state, id) {
  assert.equal(startResearch(state, id), '');
  settle(state);
  assert.equal(orderPrototype(state, id), '');
  settle(state);
}

function finishTest(state, test) {
  state.speed = 100;
  advance(state, testSeconds(test) - test.elapsed);
  assert.equal(test.phase, 'service');
  assert.equal(test.elapsed, testSeconds(test));
  advance(state, 1 + (test.until - state.minutes) / (state.speed * 72));
  assert.equal(test.phase, 'complete');
  return test;
}

function runTest(state, id, result = 'success') {
  forceNext(state, 'ground', result);
  assert.equal(startGroundTest(state, id), '');
  settle(state);
  settle(state);
  const test = state.groundTests.at(-1);
  assert.equal(test.phase, 'running');
  return finishTest(state, test);
}

test('ground articles keep their revision through reuse, automatic repair, loss and replacement', () => {
  let state = createTestWorld();
  setDeveloperOptions(state, instant);
  prepare(state, engine);
  const original = state.prototypes[0].id;
  const reliability = partReliability(state, state.prototypes[0]);
  const ignition = runTest(state, engine);
  assert.equal(ignition.partId, original);
  assert.equal(state.prototypes[0].testDevelopment, ignition.developmentGain);
  assert.equal(testProgress(state, engine).next, 'shortFire');

  setDeveloperOptions(state, { ...instant, instantPreparation: false, instantResearch: false });
  forceNext(state, 'ground', 'partial');
  assert.equal(startGroundTest(state, engine), '');
  assert.match(startGroundTest(state, engine), /in progress/);
  const saved = roundTrip(state);
  setDeveloperOptions(saved, { ...instant, instantResearch: false });
  assert.equal(saved.prototypes[0].reservedFor, state.groundTests.at(-1).id);
  assert.equal(saved.groundTests.at(-1).phase, 'preparing');
  const corrupt = JSON.parse(encodeSave(state, 'developer'));
  delete corrupt.state.prototypes[0].reservedFor;
  assert.throws(() => decodeSave(JSON.stringify(corrupt), 'developer'), /incomplete or invalid/);
  assert.equal(forcedOutcome(saved, 'ground'), undefined);
  forceNext(saved, 'ground', 'partial');
  settle(saved);
  const running = roundTrip(saved);
  setDeveloperOptions(running, { ...instant, instantResearch: false });
  const partial = running.groundTests.at(-1);
  assert.equal(partial.partId, original);
  const beforeAnalysis = testProgress(running, engine).percent;
  assert.equal(partial.result, 'partial');
  running.speed = 100;
  advance(running, testSeconds(partial));
  assert.equal(running.prototypes[0].condition, .85);
  assert.deepEqual(roundTrip(running), running);
  advance(running, (partial.until - running.minutes) / 7200 + .05);
  assert.equal(running.prototypes[0].condition, 1);
  assert.equal(running.research[engine].phase, 'analysis');
  assert.equal(testProgress(running, engine).percent, beforeAnalysis);
  assert.deepEqual(roundTrip(running), running);
  assert.equal(running.ledger.filter(entry => entry.label.includes('repair #')).length, 1);
  assert.equal(testProgress(running, engine).done, 1);

  state = running;
  setDeveloperOptions(state, instant);
  settle(state);
  const failure = runTest(state, engine, 'failure');
  assert.equal(failure.partId, original);
  assert.equal(state.prototypes[0].status, 'unusable');
  assert.equal(testProgress(state, engine).done, 1);
  assert.ok(failure.developmentGain >= 10 && failure.developmentGain <= 20);
  assert.equal(partReliability(state, state.prototypes[0]), reliability);
  assert.equal(inventory(state).prototypeUnits, 0);
  assert.equal(orderPrototype(state, engine), '');
  settle(state);
  const replacement = state.prototypes.at(-1);
  assert.notEqual(replacement.id, original);
  assert.ok(partReliability(state, replacement) > reliability);
  for (const type of ['shortFire', 'fullFire', 'fullFire']) assert.equal(runTest(state, engine).type, type);
  while (!qualified(state, engine)) runTest(state, engine);
  assert.equal(qualified(state, engine), true);
  assert.equal(partEligible(state, replacement), true);
  assert.equal(partEligible(state, state.prototypes[0]), false);
  assert.deepEqual(roundTrip(state), state);
});

test('stage tests require compatible engine kits, reserve each article once and recover undamaged engines', () => {
  let state = createTestWorld();
  setDeveloperOptions(state, { ...instant, unlimitedFunds: true });
  for (const id of [engine, vacuum, first, second]) prepare(state, id);
  for (const id of [engine, vacuum]) while (!qualified(state, id)) runTest(state, id);

  assert.equal(startGroundTest(state, first), '');
  assert.match(startGroundTest(state, second), /occupied/);
  assert.equal(expandFacility(state, 'stage_test'), '');
  assert.equal(capacity(state, 'stage_test'), 2);
  assert.equal(startGroundTest(state, second), '');
  settle(state);
  const [firstStructural, secondStructural] = state.groundTests.slice(-2);
  assert.notEqual(firstStructural.position, secondStructural.position);
  finishTest(state, firstStructural);
  if (secondStructural.phase === 'service') advance(state, 1);
  assert.deepEqual(state.groundTests.slice(-2).map(test => test.result), ['success', 'success']);
  assert.equal(runTest(state, first).type, 'pressure');
  assert.equal(runTest(state, first).type, 'pressure');
  assert.equal(testQuote(state, first).type, 'stageFire');
  assert.match(startGroundTest(state, first), /9 compatible engines/);
  assert.equal(orderPrototype(state, engine, first), '');
  assert.match(orderPrototype(state, engine, first), /already in progress/);
  settle(state);
  assert.equal(engineKit(state, first).ready.length, 9);

  setDeveloperOptions(state, { ...instant, unlimitedFunds: true, instantTransport: false });
  assert.equal(startGroundTest(state, first), '');
  const fire = state.groundTests.at(-1);
  assert.equal(fire.engineIds.length, 9);
  assert.equal(new Set(fire.engineIds).size, 9);
  assert.equal(engineKit(state, first).ready.length, 0);
  assert.ok(state.transports.some(move => move.testId === fire.id));
  assert.equal(testQuote(state, engine).part, undefined);
  state = roundTrip(state);
  setDeveloperOptions(state, { ...instant, unlimitedFunds: true });
  forceNext(state, 'ground', 'failure');
  settle(state);
  settle(state);
  const failed = finishTest(state, state.groundTests.at(-1));
  assert.equal(failed.type, 'stageFire');
  assert.equal(failed.engineIds.filter(id => state.prototypes.find(part => part.id === id).status === 'unusable').length, 1);
  assert.equal(engineKit(state, first).ready.length, 8);
  assert.equal(state.prototypes.find(part => part.id === failed.partId).status, 'delivered');
  assert.equal(orderPrototype(state, engine, first), '');
  settle(state);
  const passed = runTest(state, first);
  assert.equal(passed.type, 'stageFire');
  assert.equal(state.prototypes.find(part => part.id === passed.partId).testedWith.length, 9);
  while (!qualified(state, first)) runTest(state, first);
  assert.equal(runTest(state, second).type, 'pressure');
  assert.equal(runTest(state, second).engineIds.length, 1);
  while (!qualified(state, second)) runTest(state, second);
  assert.equal(state.prototypes.filter(part => part.reservedFor !== undefined).length, 0);
  assert.deepEqual(roundTrip(state), state);
});

const delivered = state => state.ledger.filter(entry => entry.label.endsWith('payload delivery'));

test('commercial abort, retry, failure and success settle once and keep attempt and flight numbers distinct', () => {
  let state = createTestWorld();
  setDeveloperOptions(state, launchOptions);
  assert.equal(setTestReputation(state, 90), '');
  const award = compatible(state).award;
  const id = compatible(state).id;
  acceptContract(state, id);
  const cash = state.cash;
  const original = state.fleet[0].id;
  const deposit = state.contracts[0].deposit;
  forceNext(state, 'mission', 'abort');
  assert.equal(launch(state, id, original), '');
  state.speed = 100;
  advance(state, 1.2);
  state.speed = 1;
  advance(state, missionDuration(state.missions[0]));
  assert.equal(state.reputation, 88);
  assert.equal(state.missions[0].flight, undefined);
  assert.equal(flightCode(state.missions[0]), 'ATT-001');
  assert.equal(missionResult(state.missions[0]), 'Launch Abort');
  assert.equal(state.cash, cash - launchCost);
  assert.equal(state.contracts[0].status, 'accepted');
  assert.equal(state.fleet[0].id, original);
  assert.match(launch(state, id, original), /compatible uncommitted/);
  state = roundTrip(state);
  setDeveloperOptions(state, launchOptions);
  state.speed = 100;
  advance(state, .81);
  forceNext(state, 'mission', 'secondPropulsion');
  assert.equal(launch(state, id, original), '');
  advance(state, 1.2);
  state.speed = 1;
  advance(state, cues.liftoff + 1);
  const flight = state.missions.at(-1);
  assert.equal(flightCode(flight), 'II-001');
  state = roundTrip(state);
  setDeveloperOptions(state, launchOptions);
  advance(state, 60);
  assert.equal(state.contracts[0].status, 'failed');
  assert.equal(state.contracts[0].deposit, deposit);
  assert.equal(delivered(state).length, 0);
  assert.equal(state.fleet.some(vehicle => vehicle.id === original), false);
  assert.equal(state.reputation, 76);
  assert.ok(state.knowledge.falcon_10_integration > 0);

  const offer = compatible(state);
  assert.equal(acceptContract(state, offer.id), '');
  forceNext(state, 'mission', 'success');
  assert.equal(launch(state, offer.id), '');
  state.speed = 100;
  advance(state, 1.2);
  state.speed = 1;
  advance(state, sequenceSeconds);
  assert.equal(flightCode(state.missions.at(-1)), 'II-002');
  assert.equal(state.reputation, 79 + state.reputationEvents.filter(event => event.reason === 'Monthly recovery').length);
  assert.equal(state.ledger.filter(entry => entry.label === `Contract ${id} · advance`).length, 1);
  assert.equal(delivered(state)[0].amount, offer.award - Math.round(offer.award * .2));
  assert.equal(state.contracts[0].award, award);
  const final = roundTrip(state);
  settle(final);
  assert.deepEqual(final, state);
});

test('test flights use an assembled rocket and normal preparation without commercial payment or reputation changes', () => {
  const state = createTestWorld();
  setDeveloperOptions(state, launchOptions);
  const [ready] = testVehicles(state);
  const cash = state.cash;
  forceNext(state, 'mission', 'success');
  assert.equal(launchTestFlight(state, ready.id), '');
  const [mission] = state.missions;
  assert.equal(mission.prepareUntil, 6 * day);
  assert.equal(mission.testFlight, true);
  assert.equal(mission.contractId, undefined);
  assert.equal(missionDuration(mission), cues.deployment);
  state.speed = 100;
  advance(state, 1.2);
  state.speed = 1;
  advance(state, missionDuration(mission));
  assert.equal(missionResult(mission), 'Flight Test Completed');
  assert.equal(mission.flight, 1);
  assert.equal(state.cash, cash - launchCost);
  assert.equal(state.reputation, 100);
  assert.equal(mission.data, 10);
  assert.deepEqual(roundTrip(state), state);
  assert.throws(() => decodeSave(encodeSave(state, 'developer'), 'normal'), /different game mode/);
});

test('new offers use reputation at generation, deadlines penalize once and reputation recovers monthly', () => {
  const a = createTestWorld(), b = createTestWorld();
  assert.equal(setTestReputation(b, 50), '');
  a.offers = b.offers = [];
  refreshOffers(a);
  refreshOffers(b);
  assert.deepEqual(b.offers.map(offer => offer.award), a.offers.map(offer => Math.round(offer.award * .7)));
  acceptContract(b, compatible(b).id);
  const [contract] = b.contracts;
  const award = contract.award;
  b.minutes = contract.deadline;
  settle(b);
  settle(b);
  assert.equal(b.reputation, 45);
  assert.equal(b.reputationEvents.filter(event => event.reason.includes('expired')).length, 1);
  assert.equal(contract.award, award);
  b.speed = 100;
  advance(b, 7);
  assert.equal(b.reputation, 46);
});

test('mission estimates reflect actual assigned hardware and engine-out capability', () => {
  const state = createGame();
  const original = state.fleet[0];
  const initial = vehicleProfile(state, original);
  const reliability = vehicleReliability(initial);
  assert.ok(reliability > .95 && reliability < .98);
  assert.match(vehicleEstimate(state, original), /%–/);
  assert.ok(engineOutReliability(Array(9).fill(.98)) > .98 ** 9);
  assert.equal(engineOutReliability([0, ...Array(8).fill(1)]), 1);
  assert.equal(engineOutReliability([0, 0, ...Array(7).fill(1)]), 0);
  const developer = createTestWorld();
  setDeveloperOptions(developer, launchOptions);
  const early = developer.fleet[0];
  forceNext(developer, 'mission', 'success');
  launchTestFlight(developer, early.id);
  developer.speed = 100;
  advance(developer, 1.2);
  developer.speed = 1;
  advance(developer, 54);
  const later = makeVehicle(developer, early.type, 'ready');
  assert.ok(vehicleReliability(vehicleProfile(developer, later)) > reliability);
  assert.deepEqual(vehicleProfile(developer, early), initial);
});

test('v6 migration preserves prototype identity and an already rolled-out commercial attempt', () => {
  const state = createTestWorld();
  setDeveloperOptions(state, instant);
  prepare(state, engine);
  const id = compatible(state).id;
  acceptContract(state, id);
  launch(state, id);
  state.speed = 100;
  advance(state, 1.2);
  const old = JSON.parse(encodeSave(state, 'developer'));
  old.version = 6;
  const [prototype] = old.state.prototypes;
  delete prototype.unitCost;
  prototype.component = 'merlin_1c_sl';
  prototype.reservedFor = prototype.technology;
  const [mission] = old.state.missions;
  for (const key of ['attempt', 'flight', 'profile', 'outcome']) delete mission[key];
  const standby = makeVehicle(state, falcon.id, 'ready');
  delete standby.profile;
  old.state.fleet.push(standby);
  old.state.nextId = state.nextId;
  old.state.nextVehicleSerial = state.nextVehicleSerial;
  const restored = decodeSave(JSON.stringify(old), 'developer');
  assert.equal(restored.prototypes[0].id, prototype.id);
  assert.equal(restored.prototypes[0].unitCost, 1_250_000);
  assert.equal(restored.prototypes[0].reservedFor, undefined);
  assert.equal(restored.missions[0].attempt, 1);
  assert.equal(restored.missions[0].flight, undefined);
  restored.speed = 1;
  advance(restored, sequenceSeconds);
  assert.equal(flightCode(restored.missions[0]), 'II-001');
  assert.equal(delivered(restored).length, 1);
  assert.deepEqual(roundTrip(restored), restored);
});

test('v1.1 design estimates use calibrated component revisions and integrated flight evidence', () => {
  const state = createGame();
  const type = 'falcon-9-v1-1', integration = 'falcon_11_integration';
  for (const [id, data] of [[engine, 16], [vacuum, 12], [first, 16], [second, 12], [integration, 0]]) {
    state.research[id] = { data };
    issueRevision(state, id, 'qualified');
  }
  const reliability = vehicle => vehicleReliability(vehicleProfile(state, vehicle));
  const initial = makeVehicle(state, type, 'ready');
  const before = reliability(initial);
  assert.ok(before > .64 && before < .67);
  recordFlightKnowledge(state, { type, flight: 1, outcome: 'success', testFlight: true });
  const firstFlight = reliability(makeVehicle(state, type, 'ready'));
  assert.ok(firstFlight > .79 && firstFlight < .83);
  for (let i = 0; i < 12; i++) recordFlightKnowledge(state, { type, flight: i + 2, outcome: 'success' });
  assert.ok(reliability(makeVehicle(state, type, 'ready')) > .94);
  assert.equal(reliability(initial), before);
});

test('upgraded engineering unlocks ordering while actual deliveries and critical tests gate qualification', () => {
  const state = createGame();
  assert.match(componentQuote(state, engine, 1).reason, /engineering/);
  assert.equal(startResearch(state, engine), '');
  assert.equal(expandFacility(state, 'engine_research'), '');
  assert.equal(improveFacility(state, 'engine_research'), '');
  state.speed = 100;
  advance(state, 20);
  assert.equal(qualified(state, engine), false);
  assert.equal(componentQuote(state, engine, 1).reason, '');
  assert.match(startGroundTest(state, engine), /Order a component/);
  assert.equal(orderPrototype(state, engine), '');
  settle(state);
  assert.match(startGroundTest(state, engine), /in production/);
  const production = state.orders.find(order => order.technology === engine);
  assert.equal(production.type, 'merlin_1d');
  state.cash += 50_000_000;
  assert.equal(orderRocket(state, falcon.id), '');
  assert.ok(state.orders.some(order => order.kind === 'rocket' && order.lines.some(line => line.type === 'merlin_1c_sl')));
});

test('representative development campaign uses paid production, normal odds and starting-level infrastructure', () => {
  const state = createGame();
  state.rng = 82;
  const ids = [engine, vacuum, first, second];
  const integration = 'falcon_11_integration';
  const offer = compatible(state);
  assert.equal(acceptContract(state, offer.id), '');
  assert.equal(launch(state, offer.id), '');
  for (let step = 0; step < 3_000 && !qualified(state, integration); step++) {
    for (const id of [...ids, integration]) if (researchStatus(state, id) === 'Available') startResearch(state, id);
    for (const id of ids) {
      if (!qualified(state, id) && !prototypeQuote(state, id).reason) orderPrototype(state, id);
      if (!qualified(state, id) && !testQuote(state, id).reason) startGroundTest(state, id);
      const kit = engineKit(state, id);
      if (kit.count > kit.total && state.research[id] && !prototypeQuote(state, kit.technology, id).reason) orderPrototype(state, kit.technology, id);
    }
    const visual = state.groundTests.some(test => test.phase === 'running') ||
      state.missions.some(mission => mission.status === 'active') || state.transports.length;
    state.speed = visual ? 1 : 100;
    advance(state, visual ? .5 : .25);
  }
  assert.ok(qualified(state, integration));
  assert.ok(state.minutes / day >= 360 && state.minutes / day <= 550);
  assert.deepEqual(ids.map(id => state.groundTests.filter(test => test.technology === id).length), [6, 6, 5, 4]);
  const cost = -state.ledger.filter(entry => /Order.*R&D|^R&D ·/.test(entry.label)).reduce((sum, entry) => sum + entry.amount, 0);
  assert.ok(cost >= 40_000_000 && cost < 60_000_000);
  assert.equal(state.prototypes.filter(part => part.status === 'delivered').length, 12);
  assert.deepEqual(roundTrip(state, 'normal'), state);
});


test('ground odds, evidence gates and non-firing failure effects are independent', () => {
  assert.deepEqual(groundTestProbabilities('fullFire', 50), { success: 67, partial: 14.5, failure: 18.5 });
  assert.deepEqual(groundTestProbabilities('ignition', 100), { success: 98.5, partial: 1, failure: .5 });
  const state = createTestWorld();
  setDeveloperOptions(state, instant);
  prepare(state, engine);
  assert.equal(testProgress(state, engine).percent, 0);
  const success = roundTrip(state), failure = roundTrip(state);
  setDeveloperOptions(success, instant);
  setDeveloperOptions(failure, instant);
  assert.equal(runTest(success, engine, 'success').developmentGain, runTest(failure, engine, 'failure').developmentGain);
  assert.equal(testProgress(failure, engine).done, 0);
  assert.ok(testProgress(failure, engine).percent > 0);
  state.research[engine].qualification = 100;
  assert.equal(canQualify(state, engine), false);
  state.research[engine].qualification = 0;
  for (let i = 0; i < 4; i++) runTest(state, engine);
  assert.equal(testProgress(state, engine).done, 4);
  assert.ok(testProgress(state, engine).percent < 100);
  assert.equal(canQualify(state, engine), false);
  for (const type of ['structural', 'pressure']) {
    const effect = groundTestEffect({ type, result: 'failure', elapsed: 4 });
    assert.equal(effect.strength, 0);
    assert.equal(effect.effect, 'vent');
  }
  assert.equal(groundTestEffect({ type: 'fullFire', result: 'failure', elapsed: 7 }).effect, 'burst');
  assert.equal(groundTestEffect({ type: 'ignition', result: 'failure', elapsed: 2 }).strength, 0);
});
