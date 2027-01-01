import { cues } from '../data/flight.js';
import { groundTests, prototypeMaturity, technologies } from '../data/research.js';
import { components } from '../data/vehicles.js';
import { testStandFor } from '../systems/hardware.js';
import { validationType } from '../systems/development.js';
import { standPositions, testPending, testSeconds } from '../systems/ground-testing.js';
import { missionPending } from '../systems/missions.js';

const finite = value => Number.isFinite(value) && value >= 0;
const count = value => Number.isSafeInteger(value) && value >= 0;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const positive = value => count(value) && value > 0;
const profileKeys = ['abort', 'firstPropulsion', 'firstStructure', 'separation', 'secondPropulsion', 'secondStructure', 'fairing', 'insertion'];
export const validProfile = profile => profile === undefined || record(profile) &&
  Object.keys(profile).length === profileKeys.length && profileKeys.every(key => finite(profile[key]) && profile[key] <= 1);

const legacyCost = (state, id, revision, component) =>
  Math.round(components[component].cost * (state.revisions[id]?.[revision - 1]?.maturity === 'experimental' ?
    1.25 : prototypeMaturity[state.revisions[id]?.[revision - 1]?.maturity]?.cost));

export function migrateTesting(state) {
  state.groundTests = [];
  state.knowledge = {};
  state.reputation = 100;
  state.reputationEvents = [];
  state.nextAttempt = 1;
  state.nextFlight = 1;
  if (Array.isArray(state.missions)) {
    const missions = state.missions.filter(record);
    for (const mission of missions) {
      mission.attempt = state.nextAttempt++;
      mission.outcome = 'success';
      if (missionPending(mission)) mission.legacyAttempt = true;
    }
    const flown = missions.filter(item => item.elapsed >= cues.liftoff || item.status === 'complete');
    flown.sort((a, b) => (a.completedAt ?? state.minutes) - (b.completedAt ?? state.minutes) || a.id - b.id);
    for (const mission of flown) mission.flight = state.nextFlight++;
  }
  if (record(state.research)) for (const project of Object.values(state.research)) if (record(project)) {
    project.phase = project.remaining ? 'design' : 'ready';
  }
  if (Array.isArray(state.prototypes)) for (const part of state.prototypes) if (record(part)) {
    if (part.reservedFor === part.technology) delete part.reservedFor;
    if (Object.hasOwn(components, part.component)) part.unitCost = legacyCost(state, part.technology, part.revision, part.component);
  }
  if (Array.isArray(state.orders)) for (const order of state.orders) {
    if (order?.kind === 'prototype' && Object.hasOwn(components, order.type)) {
      order.unitCost = legacyCost(state, order.technology, order.revision, order.type);
    }
  }
}

export function validTesting(state) {
  if (!Array.isArray(state.groundTests) || !record(state.knowledge) ||
      !Object.entries(state.knowledge).every(([id, value]) => Object.hasOwn(technologies, id) && finite(value) && value <= 140) ||
      !count(state.reputation) || state.reputation > 100 || !Array.isArray(state.reputationEvents) ||
      !state.reputationEvents.every(event => record(event) && finite(event.minutes) && event.minutes <= state.minutes &&
        Number.isSafeInteger(event.delta) && Math.abs(event.delta) <= 100 && count(event.value) && event.value <= 100 &&
        typeof event.reason === 'string') || !positive(state.nextAttempt) || !positive(state.nextFlight)) return false;
  const attempts = state.missions.map(mission => mission.attempt);
  const flights = state.missions.filter(mission => mission.flight !== undefined).map(mission => mission.flight);
  if (!attempts.every(id => positive(id) && id < state.nextAttempt) || new Set(attempts).size !== attempts.length ||
      !flights.every(id => positive(id) && id < state.nextFlight) || new Set(flights).size !== flights.length) return false;

  const locked = new Map(), stands = new Set(), busy = new Set();
  const parts = new Map(state.prototypes.map(part => [part.id, part]));
  for (const test of state.groundTests) {
    const tech = Object.hasOwn(technologies, test.technology) && technologies[test.technology];
    const part = parts.get(test.partId);
    const project = state.development.find(item => item.id === test.developmentId);
    if (!tech || (test.developmentId !== undefined ? !project || project.technology !== test.technology || validationType(project) !== test.type ||
        !test.odds || !['success', 'partial', 'failure'].every(key => finite(test.odds[key]) && test.odds[key] <= 100) :
        !tech.testPlan?.includes(test.type) || !state.research[test.technology]) || testStandFor(test.technology) !== test.stand ||
        !part || part.technology !== test.technology || !standPositions(state, test.stand).includes(test.position) ||
        !Array.isArray(test.engineIds) || test.engineIds.length !== (test.type === 'stageFire' ? tech.engines.count : 0) ||
        new Set(test.engineIds).size !== test.engineIds.length ||
        !test.engineIds.every(id => parts.get(id)?.technology === tech.engines.technology) ||
        !finite(test.startedAt) || test.startedAt > state.minutes || !count(test.cost) ||
        !['preparing', 'running', 'service', 'complete'].includes(test.phase) ||
        !finite(test.elapsed) || test.elapsed > testSeconds(test)) return false;
    if (['preparing', 'service'].includes(test.phase) ? !finite(test.until) || test.until < state.minutes && !(test.phase === 'preparing' && state.transports.some(move => move.testId === test.id)) : test.until !== undefined) return false;
    if (test.phase === 'preparing' ? test.result !== undefined || test.elapsed !== 0 :
        !['success', 'partial', 'failure'].includes(test.result)) return false;
    if (test.phase === 'complete' || test.phase === 'service') {
      if (test.elapsed !== testSeconds(test) || !count(test.data) || !count(test.repair) ||
          ![0, 1].includes(test.qualificationGain) || typeof test.explanation !== 'string') return false;
    }
    if (test.phase === 'complete' && (!finite(test.completedAt) || test.completedAt > state.minutes)) return false;
    if (testPending(test)) {
      if (stands.has(test.position) || busy.has(test.technology)) return false;
      stands.add(test.position);
      busy.add(test.technology);
      for (const id of [test.partId, ...test.engineIds]) {
        if (locked.has(id) || parts.get(id).status === 'transport') return false;
        locked.set(id, test.id);
      }
    }
  }
  if (!state.prototypes.every(part => part.reservedFor === locked.get(part.id))) return false;
  return state.missions.every(mission =>
    validProfile(mission.profile) && (mission.legacyAttempt === undefined || mission.legacyAttempt === true &&
      mission.outcome === 'success' && mission.profile === undefined) &&
    (mission.flight !== undefined) === (mission.outcome !== 'abort' && mission.elapsed >= cues.liftoff) &&
    (!mission.testFlight || mission.contractId === undefined) &&
    (missionPending(mission) || mission.completedAt !== undefined));
}
 
export function validTestTransfer(state, move) {
  const test = state.groundTests.find(item => item.id === move.testId);
  if (!test || test.phase !== 'preparing' || move.to !== test.stand || move.from === move.to ||
      !['merlin_test', 'stage_test', 'engine', 'structures', 'assembly'].includes(move.from) || !Array.isArray(move.partIds) || !move.partIds.length ||
      new Set(move.partIds).size !== move.partIds.length || !Array.isArray(move.items)) return false;
  const counts = new Map();
  for (const id of move.partIds) {
    const part = state.prototypes.find(item => item.id === id);
    if (!part || part.reservedFor !== test.id || part.location !== move.from ||
        state.transports.filter(item => item.partIds?.includes(id)).length !== 1) return false;
    counts.set(part.component, (counts.get(part.component) ?? 0) + 1);
  }
  return move.items.length === counts.size && new Set(move.items.map(item => item?.type)).size === counts.size &&
    move.items.every(item => record(item) && positive(item.count) && counts.get(item.type) === item.count);
}

export function migrateDevelopmentHardware(state) {
  const hardware = new Map();
  for (const part of Array.isArray(state.prototypes) ? state.prototypes.filter(record) : []) {
    const component = technologies[part.technology]?.prototype?.component;
    if (component) {
      part.component = component;
      hardware.set(part.id, component);
    }
  }
  for (const order of Array.isArray(state.orders) ? state.orders.filter(record) : []) {
    const component = order.kind === 'prototype' && technologies[order.technology]?.prototype?.component;
    if (!component || !Array.isArray(order.lines)) continue;
    order.type = component;
    for (const line of order.lines.filter(record)) line.type = component;
  }
  for (const move of Array.isArray(state.transports) ? state.transports.filter(record) : []) {
    const ids = move.prototypeId === undefined ? move.partIds : [move.prototypeId];
    if (!Array.isArray(ids) || !Array.isArray(move.items) || !ids.length || ids.some(id => !hardware.has(id))) continue;
    const counts = new Map();
    for (const id of ids) {
      const component = hardware.get(id);
      counts.set(component, (counts.get(component) ?? 0) + 1);
    }
    move.items = [...counts].map(([type, count]) => ({ type, count }));
  }
}

export function migrateQualification(state) {
  if (!record(state.research) || !Array.isArray(state.groundTests)) return;
  for (const [id, project] of Object.entries(state.research)) {
    if (!record(project) || !technologies[id]?.prototype) continue;
    const tests = state.groundTests.filter(test => test?.technology === id && ['service', 'complete'].includes(test.phase));
    const pending = project.phase === 'analysis' || tests.at(-1)?.phase === 'service';
    for (const test of tests) {
      const range = groundTests[test.type]?.developmentGain;
      if (range) test.developmentGain = Math.round((range[0] + range[1]) / 2);
    }
    let progress = 0;
    for (const test of pending ? tests.slice(0, -1) : tests) {
      test.developmentApplied = Math.min(100 - progress, test.developmentGain ?? 0);
      progress += test.developmentApplied;
    }
    project.qualification = state.revisions[id]?.some(revision => revision.maturity === 'qualified') ? 100 : progress;
  }
}
