import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from '../src/core/game-state.js';
import { advance, settle } from '../src/core/simulation.js';
import { day } from '../src/data/scenario.js';
import { vehicles } from '../src/data/vehicles.js';
import { decodeSave, encodeSave } from '../src/saves/local.js';
import { forceNext, setDeveloperOptions } from '../src/systems/developer-options.js';
import { createTestWorld } from '../src/systems/developer-tools.js';
import { acceptContract, availableVehicles, contractBaseValue, installedPayload } from '../src/systems/contracts.js';
import { addDevelopmentBudget, potential, proposedChanges, setDevelopmentPriority, startDevelopment, toggleDevelopment } from '../src/systems/development.js';
import { engineKit, startGroundTest, startValidation, testProgress, testQuote, validationQuote } from '../src/systems/ground-testing.js';
import { launch, launchTestFlight, missionDuration, reserveVehicle } from '../src/systems/missions.js';
import { componentQuote, manufacturingAvailable, orderComponent, orderPrototype, orderRocket, prototypeQuote, rocketQuote } from '../src/systems/orders.js';
import { recordFlightKnowledge, vehicleProfile, vehicleReliability } from '../src/systems/reliability.js';
import { qualified, researchAllocations, researchStatus, startResearch } from '../src/systems/research.js';
import { retrofitQuote, startRetrofit } from '../src/systems/retrofits.js';
import { componentTerms, latestQualified, payloadCapacity, releaseRevision, setArchived } from '../src/systems/revisions.js';
import { makeVehicle } from '../src/systems/vehicle-identity.js';

const type = 'falcon-9-v1-1';
const engine = 'merlin_1d', vacuum = 'merlin_1d_vac', first = 'first_stage_11', second = 'second_stage_11';
const integration = 'falcon_11_integration';
const components = [engine, vacuum, first, second];
const save = state => decodeSave(encodeSave(state), 'normal');
const operateDay = state => { state.speed = 100; advance(state, .2); };
const reliability = (state, vehicle) => vehicleReliability(vehicleProfile(state, vehicle));
function waitUntil(state, expect, maximumDays = 1_000) {
  for (let elapsed = 0; !expect(); elapsed++) {
    assert.ok(elapsed < maximumDays, 'Timed out at game day ' + state.minutes / day);
    operateDay(state);
  }
}
function qualifyNormally() {
  const state = createGame();
  state.rng = 82;
  assert.equal(acceptContract(state, state.offers[0].id), '');
  assert.equal(launch(state, state.contracts[0].id), '');
  for (let step = 0; step < 3_000 && !qualified(state, integration); step++) {
    assert.ok(!availableVehicles(state).some(vehicle => vehicle.id === type));
    for (const id of [...components, integration]) if (researchStatus(state, id) === 'Available') startResearch(state, id);
    for (const id of components) {
      if (!qualified(state, id) && !prototypeQuote(state, id).reason) orderPrototype(state, id);
      if (!qualified(state, id) && !testQuote(state, id).reason) startGroundTest(state, id);
      const kit = engineKit(state, id);
      if (kit.count > kit.total && state.research[id] && !prototypeQuote(state, kit.technology, id).reason) orderPrototype(state, kit.technology, id);
    }
    const visual = state.groundTests.some(test => test.phase === 'running') ||
      state.missions.some(item => item.status === 'active') || state.transports.length;
    state.speed = visual ? 1 : 100;
    advance(state, visual ? .5 : .25);
  }
  assert.ok(qualified(state, integration));
  return state;
}
const qualifiedFixture = qualifyNormally();

test('normal qualification, retained hardware, paid Falcon 9 v1.1 production and test flight', () => {
  let state = save(qualifiedFixture);
  for (const id of components) {
    const progress = testProgress(state, id);
    assert.equal(progress.percent, 100);
    assert.equal(progress.done, progress.required);
  }
  assert.equal(state.groundTests.length, 21);
  const retained = new Set(state.prototypes.filter(part => part.status === 'delivered').map(part => part.id));
  const price = rocketQuote(state, type);
  assert.ok(price.cost < 10_000_000);
  assert.equal(orderRocket(state, type), '');
  settle(state);
  assert.ok(state.transports.some(move => move.from === 'stage_test' && move.to === 'assembly'));
  state = save(state);
  waitUntil(state, () => state.fleet.some(vehicle => vehicle.status === 'ready'));
  const [vehicle] = state.fleet;
  assert.equal(vehicle.type, type);
  assert.equal(vehicle.parts.length, 13);
  assert.ok(vehicle.parts.filter(part => retained.has(part.id)).length >= 11);
  assert.equal(installedPayload(state, vehicle), 13_150);
  assert.ok(reliability(state, vehicle) > .60 && reliability(state, vehicle) < .68);
  assert.equal(launchTestFlight(state, vehicle.id), '');
  state = save(state);
  const mission = state.missions.at(-1);
  waitUntil(state, () => mission.status === 'active', 10);
  state = save(state);
  const active = state.missions.at(-1);
  const reputation = state.reputation;
  const before = state.ledger.filter(entry => entry.label.includes('payload delivery')).length;
  state.speed = 1;
  advance(state, missionDuration(active));
  assert.equal(active.status, 'complete');
  assert.equal(state.reputation, reputation);
  assert.equal(state.fleet.length, active.outcome === 'abort' ? 1 : 0);
  assert.equal(state.ledger.filter(entry => entry.label.includes('payload delivery')).length, before);
  assert.deepEqual(save(state), state);
});

test('continuous directions share research, respect budgets, validate success only, and reach finite limits', () => {
  let state = save(qualifiedFixture);
  assert.equal(startDevelopment(state, engine, 'reliability', 1_000), '');
  assert.equal(startDevelopment(state, engine, 'manufacturing'), '');
  assert.equal(startDevelopment(state, engine, 'performance'), '');
  const [limited, manufacturing, performance] = state.development;
  assert.equal(setDevelopmentPriority(manufacturing, 'high'), '');
  settle(state);
  assert.deepEqual(researchAllocations(state).filter(job => job.continuous).map(job => job.share), [.25, .5, .25]);
  const start = structuredClone(componentTerms(state, engine));
  waitUntil(state, () => limited.paused, 10);
  assert.match(limited.paused, /Budget/);
  assert.ok(Math.abs(limited.spent - 1_000) < .02);
  assert.ok(limited.remaining > 0);
  assert.equal(addDevelopmentBudget(limited, 5_000_000), '');
  assert.equal(toggleDevelopment(limited), '');
  waitUntil(state, () => limited.phase === 'validation');
  assert.deepEqual(validationQuote(state, limited).odds, { success: 90, partial: 7, failure: 3 });
  assert.equal(startValidation(state, limited), '');
  assert.equal(toggleDevelopment(limited), '');
  const testing = state.groundTests.at(-1);
  state = save(state);
  const restored = state.development[0];
  const latest = state.groundTests.at(-1);
  waitUntil(state, () => latest.phase === 'service');
  assert.equal(latest.id, testing.id);
  assert.equal(latest.qualificationGain, 0);
  assert.equal(latest.developmentGain, undefined);
  assert.equal(componentTerms(state, engine).reliability, start.reliability);
  assert.deepEqual(save(state), state);
  waitUntil(state, () => restored.phase === 'analysis');
  assert.match(restored.paused, /manually/);
  assert.equal(toggleDevelopment(restored), '');
  const initialProgress = testProgress(state, engine);
  waitUntil(state, () => restored.cycles || restored.phase === 'refinement');
  if (latest.result === 'success') assert.ok(componentTerms(state, engine).reliability > start.reliability);
  else assert.equal(componentTerms(state, engine).reliability, start.reliability);
  assert.deepEqual(testProgress(state, engine), initialProgress);

  const manufacturingProject = state.development.find(project => project.id === manufacturing.id);
  const performanceProject = state.development.find(project => project.id === performance.id);
  waitUntil(state, () => manufacturingProject.cycles >= 1);
  assert.ok(componentTerms(state, engine).unitCost < start.unitCost);
  assert.ok(componentTerms(state, engine).bayDays < start.bayDays);
  assert.equal(state.groundTests.filter(test => test.developmentId === manufacturing.id).length, 0);
  waitUntil(state, () => performanceProject.phase === 'validation');
  assert.equal(componentTerms(state, engine).performance, 0);
  assert.equal(validationQuote(state, performanceProject).odds.success, 75);

  // Drive the normal release calculation to its mathematical limit. Operating
  // cash is replenished here so an intentionally long study can finish.
  state.cash += 200_000_000;
  waitUntil(state, () => manufacturingProject.phase === 'complete', 2_500);
  assert.equal(potential(state, engine, 'manufacturing'), 0);
  const spent = manufacturingProject.spent;
  for (let i = 0; i < 50; i++) operateDay(state);
  assert.equal(manufacturingProject.spent, spent);
  assert.deepEqual(save(state), state);
});

test('qualified orders keep purchased revision terms, and both retrofit paths retain identities', () => {
  let state = save(qualifiedFixture);
  state.cash += 100_000_000;
  const previous = latestQualified(state, first);
  const original = state.prototypes.find(part => part.component === first && part.status === 'delivered');
  assert.equal(orderComponent(state, first, 1), '');
  const oldOrder = state.orders.at(-1);
  assert.equal(oldOrder.lines[0].revision, previous.number);
  releaseRevision(state, first, { reliability: .955, unitCost: 10_700_000, bayDays: 47, performance: .02 });
  assert.equal(componentQuote(state, first, 1).cost, 10_700_000);
  assert.equal(oldOrder.lines[0].unitCost, 11_000_000);
  const quote = retrofitQuote(state, 'part', original.id);
  assert.ok(quote.cost > 0 && quote.afterReliability > quote.beforeReliability);
  assert.equal(startRetrofit(state, 'part', original.id), '');
  assert.ok(state.prototypes.find(part => part.id === original.id).retrofitId);
  state = save(state);
  waitUntil(state, () => !state.retrofits.length);
  const upgraded = state.prototypes.find(part => part.id === original.id);
  assert.equal(upgraded.unitCost, original.unitCost);
  assert.equal(upgraded.manufacturedRevision, original.revision);
  assert.ok(upgraded.revision > original.revision);
  waitUntil(state, () => !state.orders.length);
  assert.ok(state.prototypes.some(part => part.component === first && part.revision === previous.number));
  assert.equal(orderRocket(state, type), '');
  waitUntil(state, () => state.fleet.some(vehicle => vehicle.status === 'ready'));
  const vehicle = state.fleet[0];
  const parts = vehicle.parts.map(part => part.id);
  const beforePayload = installedPayload(state, vehicle);
  releaseRevision(state, vacuum, { reliability: .96, performance: .04 });
  const result = retrofitQuote(state, 'vehicle', vehicle.id);
  assert.equal(installedPayload(state, vehicle), beforePayload);
  assert.ok(result.afterPerformance > beforePayload);
  assert.ok(result.afterReliability > result.beforeReliability);
  assert.equal(startRetrofit(state, 'vehicle', vehicle.id), '');
  assert.match(launchTestFlight(state, vehicle.id), /ready/);
  assert.ok(state.transports.some(move => move.retrofitId));
  state = save(state);
  waitUntil(state, () => state.fleet[0].status === 'ready');
  assert.deepEqual(state.fleet[0].parts.map(part => part.id), parts);
  assert.equal(state.fleet[0].serial, vehicle.serial);
  assert.equal(installedPayload(state, state.fleet[0]), result.afterPerformance);
});

test('archiving leaves commitments and shared technologies available', () => {
  const state = save(qualifiedFixture);
  assert.equal(startDevelopment(state, engine, 'reliability'), '');
  assert.equal(orderRocket(state, type), '');
  assert.equal(setArchived(state, type, true), '');
  assert.equal(manufacturingAvailable(state, engine), false);
  assert.equal(manufacturingAvailable(state, 'fairing'), true);
  assert.match(rocketQuote(state, type).reason, /unavailable/);
  const archived = save(state);
  waitUntil(archived, () => archived.fleet.some(vehicle => vehicle.type === type && vehicle.status === 'ready'));
  assert.equal(archived.development.length, 1);
  assert.equal(launchTestFlight(archived, archived.fleet[0].id), '');
  assert.equal(setArchived(archived, type, false), '');
  assert.ok(availableVehicles(archived).some(vehicle => vehicle.id === type));
});

test('flight experience is phase-specific, non-retroactive and once-only across save and reload', () => {
  let state = save(qualifiedFixture);
  const base = componentTerms(state, engine);
  const original = makeVehicle(state, type, 'assembled');
  const before = reliability(state, original);
  state.fleet.push(original);
  assert.deepEqual(recordFlightKnowledge(state, { type, outcome: 'abort' }), undefined);
  assert.equal(componentTerms(state, engine).revision, base.revision);
  const early = { flight: 2, testFlight: true, type, outcome: 'failure', cause: 'firstPropulsion' };
  recordFlightKnowledge(state, early);
  assert.equal(early.experience.reduction, .15);
  assert.equal(early.experience.improved.includes(vacuum), false);
  const commercial = { flight: 3, type, outcome: 'success' };
  recordFlightKnowledge(state, commercial);
  assert.equal(commercial.experience.reduction, .09);
  assert.equal(state.flightTested[type], undefined);
  const firstSuccess = { flight: 4, testFlight: true, type, outcome: 'success' };
  const last = componentTerms(state, engine);
  recordFlightKnowledge(state, firstSuccess);
  assert.equal(firstSuccess.experience.reduction, .45);
  assert.equal(componentTerms(state, engine).reliability, last.reliability + .45 * (1 - last.reliability));
  assert.equal(state.flightTested[type], true);
  assert.equal(componentTerms(state, engine).unitCost, base.unitCost);
  assert.equal(componentTerms(state, engine).performance, base.performance);
  assert.equal(reliability(state, original), before);
  const standard = { flight: 5, testFlight: true, type, outcome: 'failure', cause: 'secondPropulsion' };
  recordFlightKnowledge(state, standard);
  assert.equal(standard.experience.reduction, .09);
  const stable = componentTerms(state, engine).reliability;
  state = save(state);
  recordFlightKnowledge(state, standard);
  assert.equal(componentTerms(state, engine).reliability, stable);
});

test('commercial launch uses fitted hardware and requires acknowledgment from a flight-untested generation', () => {
  const state = save(qualifiedFixture);
  state.cash += 100_000_000;
  const [offer] = state.offers;
  offer.massKg = 12_500;
  assert.equal(acceptContract(state, offer.id), '');
  assert.equal(orderRocket(state, type, offer.id), '');
  waitUntil(state, () => state.fleet.some(vehicle => vehicle.status === 'ready'));
  const [vehicle] = state.fleet;
  assert.equal(reserveVehicle(state, vehicle.id, offer.id), '');
  assert.match(launch(state, offer.id, vehicle.id), /no successful test flight/);
  assert.equal(state.contracts.find(item => item.id === offer.id).status, 'accepted');
  assert.equal(launch(state, offer.id, vehicle.id, true), '');
  const mission = state.missions.at(-1);
  waitUntil(state, () => mission.status === 'complete');
  const reloaded = save(state);
  const completed = reloaded.missions.at(-1);
  const ledger = reloaded.ledger.length;
  const before = structuredClone(reloaded.revisions);
  settle(reloaded);
  recordFlightKnowledge(reloaded, completed);
  assert.equal(reloaded.ledger.length, ledger);
  assert.deepEqual(reloaded.revisions, before);
  if (completed.outcome !== 'abort') assert.equal(completed.experience.reduction, .09);
  assert.equal(reloaded.flightTested[type], undefined);
});

test('balancing simulates the revised component curve and calibrated LEO market', () => {
  let state = save(qualifiedFixture);
  const estimates = () => {
    const configuration = Object.entries(vehicles[type].recipe).flatMap(([component, count]) =>
      Array.from({ length: count }, () => ({ component, revision: latestQualified(state, component).number })));
    return vehicleReliability(vehicleProfile(state, { type, revision: latestQualified(state, integration).number }, configuration));
  };
  const study = count => {
    for (let i = 0; i < count; i++) {
      const technology = components[i % components.length];
      const changes = proposedChanges(state, { technology, direction: 'reliability' });
      if (Object.keys(changes).length) releaseRevision(state, technology, changes);
    }
  };
  let id = 100;
  const flights = (count, testFlight = false) => {
    for (let i = 0; i < count; i++) recordFlightKnowledge(state, { flight: id++, type, outcome: 'success', testFlight });
  };

  const original = save(state);
  const start = estimates();
  flights(12);
  const commercialOnly = estimates();
  state = original;
  assert.ok(start > .64 && start < .67);
  flights(1, true);
  const tested = estimates();
  assert.ok(tested > .79 && tested < .83);
  study(4);
  const limited = estimates();
  flights(12);
  study(8);
  const intensive = estimates();
  flights(3);
  study(44);
  const mature = estimates();
  console.log('v1.1 estimates', [start, tested, limited, intensive, mature].map(value => (value * 100).toFixed(2) + '%').join(' → '));
  assert.ok(limited > tested && intensive > commercialOnly && mature > .99 && mature < .999);
  console.log('v1.1 after 12 commercial flights without a test flight or R&D', (commercialOnly * 100).toFixed(2) + '%');
  for (const technology of [...components, 'fairing']) for (let i = 0; i < 30; i++) {
    const changes = proposedChanges(state, { technology, direction: 'performance' });
    if (Object.keys(changes).length) releaseRevision(state, technology, changes);
  }
  assert.equal(payloadCapacity(state, type), 14_465);
  assert.equal(rocketQuote(state, type).lines.reduce((sum, line) => sum + line.count * line.unitCost, 2_000_000), 30_000_000);
  assert.ok(contractBaseValue(1_000) > 46_000_000);
  assert.ok(contractBaseValue(13_150) - contractBaseValue(10_450) > 7_000_000);
  assert.ok(contractBaseValue(14_465) - contractBaseValue(13_150) > 4_000_000);
});

test('performance validation covers destructive failure, paid replacement, success and save-safe analysis', () => {
  let state = createTestWorld();
  // Copy the normally qualified program into an isolated fixture so only the
  // next physical outcome is overridden. Production, stand and billing rules run normally.
  Object.assign(state, save(qualifiedFixture));
  state.cash += 30_000_000;
  setDeveloperOptions(state, {});
  const prior = componentTerms(state, vacuum);
  assert.equal(startDevelopment(state, vacuum, 'performance', 8_000_000), '');
  const project = state.development[0];
  waitUntil(state, () => project.phase === 'validation');
  const article = validationQuote(state, project).part.id;
  forceNext(state, 'ground', 'failure');
  assert.equal(startValidation(state, project), '');
  waitUntil(state, () => project.phase === 'refinement');
  assert.equal(state.prototypes.find(part => part.id === article).status, 'unusable');
  assert.deepEqual(componentTerms(state, vacuum), prior);
  waitUntil(state, () => project.phase === 'hardware');
  assert.ok(state.orders.some(order => order.developmentId === project.id));
  assert.ok(project.spent > prior.unitCost);
  waitUntil(state, () => project.phase === 'validation');
  assert.notEqual(validationQuote(state, project).part.id, article);
  forceNext(state, 'ground', 'success');
  assert.equal(startValidation(state, project), '');
  waitUntil(state, () => project.phase === 'analysis');
  state = decodeSave(encodeSave(state, 'developer'), 'developer');
  const live = state.development[0];
  waitUntil(state, () => live.cycles === 1);
  assert.ok(componentTerms(state, vacuum).performance > 0);
  assert.equal(componentTerms(state, vacuum).reliability, prior.reliability);
  assert.equal(componentTerms(state, vacuum).unitCost, prior.unitCost);
  assert.equal(testProgress(state, vacuum).percent, 100);
});

test('v9 upgrades preserve company state, accepted payment terms, and legacy hardware performance', () => {
  const state = createGame();
  acceptContract(state, state.offers[0].id);
  const old = JSON.parse(encodeSave(state));
  old.version = 9;
  for (const key of ['development', 'developmentAccrued', 'retrofits', 'archived', 'flightTested']) delete old.state[key];
  const saved = old.state.fleet[0];
  saved.profile = vehicleProfile(state, state.fleet[0]);
  delete saved.parts;
  old.state.stock.merlin_1c_sl = { engine: 2 };
  const migrated = decodeSave(JSON.stringify(old), 'normal');
  assert.equal(migrated.cash, old.state.cash);
  assert.deepEqual(migrated.contracts, old.state.contracts);
  assert.deepEqual(migrated.fleet[0].profile, saved.profile);
  assert.equal(migrated.fleet[0].serial, saved.serial);
  assert.equal(migrated.prototypes.length, 2);
  assert.ok(migrated.prototypes.every(part => part.revision === 1));
  assert.deepEqual(save(migrated), migrated);
});

test('a failed v1.1 test flight consumes its paid rocket and gives first-stage flight data without a reputation penalty', () => {
  const state = createTestWorld();
  Object.assign(state, save(qualifiedFixture));
  state.cash += 20_000_000;
  assert.equal(orderRocket(state, type), '');
  waitUntil(state, () => state.fleet.some(vehicle => vehicle.status === 'ready'));
  const [vehicle] = state.fleet;
  const before = state.reputation;
  const existingDeliveries = state.ledger.filter(entry => entry.label.includes('payload delivery')).length;
  forceNext(state, 'mission', 'firstPropulsion');
  assert.equal(launchTestFlight(state, vehicle.id), '');
  const mission = state.missions.at(-1);
  waitUntil(state, () => mission.status === 'complete');
  assert.equal(mission.outcome, 'failure');
  assert.equal(mission.experience.reduction, .15);
  assert.deepEqual(mission.experience.improved, [engine, first, integration]);
  assert.equal(state.fleet.length, 0);
  assert.equal(state.reputation, before);
  assert.equal(state.ledger.filter(entry => entry.label.includes('payload delivery')).length, existingDeliveries);
  assert.equal(state.orders.length, 0);
});
