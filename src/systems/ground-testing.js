import { groundService, groundTests, technologies } from '../data/research.js';
import { day } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { developmentOdds, finishTestDevelopment, projectChargeReason, proposedChanges, validationCost, validationHardware } from './development.js';
import { testStandFor, storedPart } from './hardware.js';
import { random } from './contracts.js';
import { consumeOutcome, developerEnabled } from './developer-options.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';
import { dispatchTestHardware } from './logistics.js';
import { partEligible, partReliability, qualified, researchRequirements } from './research.js';

export const testPending = test => test.phase !== 'complete';
export const partReady = storedPart;
export const testName = { success: 'Success', partial: 'Partial success', failure: 'Failure' };

export function testProgress(state, id) {
  const definition = technologies[id];
  const plan = definition.testPlan ?? [];
  const project = state.research[id];
  const completed = state.groundTests.filter(test => !test.developmentId && test.technology === id && !testPending(test));
  const requirements = [...new Set(plan)].map(type => ({ type,
    required: plan.filter(item => item === type).length,
    passed: completed.filter(test => test.type === type && test.result === 'success' && test.qualificationGain).length,
  }));
  return {
    done: requirements.reduce((total, item) => total + item.passed, 0), required: plan.length,
    completed: completed.length, percent: project?.qualification ?? 0, requirements,
    next: requirements.find(item => item.passed < item.required)?.type,
  };
}

export function groundTestProbabilities(type, progress) {
  const { partialOdds, failureOdds } = groundTests[type];
  const fraction = Math.min(100, Math.max(0, progress)) / 100;
  const interpolate = ([start, end]) => start + (end - start) * fraction;
  const partial = interpolate(partialOdds), failure = interpolate(failureOdds);
  return { success: 100 - partial - failure, partial, failure };
}

export function standPositions(state, stand) {
  return [stand, ...state.expansions.filter(site => site.parentId === stand).map(site => site.id)];
}

export function standSchedule(state, stand) {
  return standPositions(state, stand).map(id => ({
    id, test: state.groundTests.find(test => test.position === id && testPending(test)),
  }));
}

export function engineKit(state, id) {
  const engines = technologies[id].engines;
  if (!engines) return { count: 0, ready: [], total: 0 };
  const definition = technologies[engines.technology];
  const parts = state.prototypes.filter(part => part.technology === engines.technology &&
    ['delivered', 'transport'].includes(part.status) && partEligible(state, part));
  const building = state.orders.filter(item => item.type === engines.technology && item.status !== 'cancelled').reduce((total, order) =>
    total + order.lines[0].total - order.lines[0].done, 0);
  const ready = parts.filter(partReady).sort((a, b) => partReliability(state, b) - partReliability(state, a) || a.id - b.id);
  return { ...engines, ready, total: parts.length + building, name: definition.name };
}

export function testQuote(state, id, selected) {
  const definition = technologies[id];
  const project = state.research[id];
  if (!definition?.prototype || !project) return { reason: 'Start engineering first.' };
  const { stand } = definition.prototype;
  const progress = testProgress(state, id);
  const types = [...new Set(definition.testPlan)];
  const type = selected ?? progress.next ?? types.at(-1);
  if (!types.includes(type)) return { reason: 'Choose a compatible ground test.' };
  const parameters = groundTests[type];
  const cost = Math.round(parameters.cost * (definition.testCostFactor ?? 1));
  const days = parameters.days * efficiency(state, stand) * (parameters.fire ? efficiency(state, 'test_tanks') : 1);
  const parts = state.prototypes.filter(part => part.technology === id);
  const part = parts.filter(partReady).sort((a, b) => partReliability(state, b) - partReliability(state, a) || a.id - b.id)[0];
  const position = standSchedule(state, stand).find(slot => !slot.test)?.id;
  const kit = type === 'stageFire' ? engineKit(state, id) : { count: 0, ready: [] };
  let reason = '';
  if (state.groundTests.some(test => test.technology === id && testPending(test))) reason = 'A test or inspection is in progress.';
  else if (project.remaining) reason = project.phase === 'analysis' ? 'Engineering is analyzing the last result.' : 'Finish design and engineering first.';
  else if (!part) {
    if (state.orders.some(order => order.kind === 'prototype' && order.technology === id)) reason = 'Component is in production.';
    else if (parts.some(part => part.status === 'transport')) reason = 'Component is in transit.';
    else reason = parts.some(part => part.status === 'delivered') ? 'The component is reserved for another test.' : 'Order a component first.';
  } else if (kit.count && !qualified(state, kit.technology)) reason = `Qualify ${kit.name} before integrated firing.`;
  else if (kit.ready.length < kit.count) reason = `Requires ${kit.count} compatible engines. ${kit.ready.length} available.`;
  else if (!position) reason = 'All compatible test stands are occupied.';
  else if (!canAfford(state, cost)) reason = 'Insufficient funds for the test.';
  return { type, cost, days, seconds: parameters.seconds, part, stand, position, kit, reason, types,
    gain: parameters.developmentGain, odds: groundTestProbabilities(type, progress.percent) };
}

export function validationQuote(state, project) {
  if (!project || project.direction === 'manufacturing') return { reason: 'Choose a physical validation project.' };
  const id = project.technology;
  const stand = testStandFor(id);
  const hardware = validationHardware(state, project);
  const [part] = hardware;
  const position = standSchedule(state, stand).find(slot => !slot.test)?.id;
  const funding = part ? validationCost(state, project, part) : {};
  const parameters = groundTests[funding.type];
  const reason = project.paused || (project.phase !== 'validation' ? 'Engineering or hardware preparation is in progress.' :
    !part ? 'Waiting for compatible hardware.' :
    state.groundTests.some(test => test.technology === id && testPending(test)) ? 'Another test for this technology is in progress.' :
    !position ? 'All compatible test stands are occupied.' : projectChargeReason(state, project, funding.cost));
  return { ...funding, cost: funding.testCost, totalReserved: funding.cost, part, stand, position, hardware,
    kit: { ready: [], count: 0 }, reason, odds: developmentOdds(state, project), changes: proposedChanges(state, project),
    days: parameters ? parameters.days * efficiency(state, stand) * (parameters.fire ? efficiency(state, 'test_tanks') : 1) : 0,
    seconds: parameters?.seconds };
}

export function startValidation(state, project) {
  const quote = validationQuote(state, project);
  if (quote.reason) return quote.reason;
  project.phase = 'testing';
  project.spent += quote.cost;
  return scheduleTest(state, project.technology, quote, project);
}

export function startGroundTest(state, id, selected) {
  const quote = testQuote(state, id, selected);
  if (quote.reason) return quote.reason;
  return scheduleTest(state, id, quote);
}

function scheduleTest(state, id, quote, project) {
  const { type, part, stand, position, kit, days, cost } = quote;
  const test = {
    id: state.nextId++, technology: id, type, partId: part.id, articleRevision: part.revision, engineIds: kit.ready.slice(0, kit.count).map(engine => engine.id),
    ...(project ? { developmentId: project.id, cycle: project.cycle, odds: quote.odds, serviceReserve: quote.reserve, candidate: quote.changes } : {}),
    stand, position, phase: 'preparing', startedAt: state.minutes, until: state.minutes + days * day, elapsed: 0, cost,
  };
  for (const component of [part, ...kit.ready.slice(0, kit.count)]) component.reservedFor = test.id;
  state.groundTests.push(test);
  dispatchTestHardware(state, test);
  post(state, `R&D · test #${test.id} · ${groundTests[type].name}`, -cost);
  return '';
}

function beginExecution(state, test) {
  const progress = testProgress(state, test.technology).percent;
  const { failure, partial } = test.odds ?? groundTestProbabilities(test.type, progress);
  // Only the article mounted for this test receives the prepared test setup.
  const part = state.prototypes.find(item => item.id === test.partId);
  if (!test.developmentId) part.testDevelopment = progress;
  const roll = random(state) * 100;
  test.result = consumeOutcome(state, 'ground') ?? (roll < failure ? 'failure' : roll < failure + partial ? 'partial' : 'success');
  if (!test.developmentId) test.developmentGain = rollDevelopmentGain(state, test.type);
  test.phase = 'running';
  delete test.until;
}

function rollDevelopmentGain(state, type) {
  const [min, max] = groundTests[type].developmentGain;
  return min + Math.floor(random(state) * (max - min + 1));
}

export function testSeconds(test) {
  const duration = groundTests[test.type].seconds;
  return test.result === 'failure' ? duration * .7 : duration;
}

function finishExecution(state, test) {
  const service = groundService[test.result];
  const parameters = groundTests[test.type];
  const project = state.research[test.technology];
  const part = state.prototypes.find(item => item.id === test.partId);
  const requirement = testProgress(state, test.technology).requirements.find(item => item.type === test.type);
  const advanced = !test.developmentId && test.result === 'success' && requirement.passed < requirement.required;
  test.qualificationGain = advanced ? 1 : 0;
  if (test.developmentId) {
    test.data = 0;
  } else {
    project.passed = (project.passed ?? 0) + test.qualificationGain;
    test.developmentGain ??= rollDevelopmentGain(state, test.type);
    test.data = test.developmentGain;
    project.analysisDays = service.analysisDays;
  }
  test.explanation = parameters[test.result] ?? 'The article met the test objectives.';
  test.serviceCost = Math.round(part.unitCost * service.serviceRate);
  test.repair = test.result === 'partial' ? test.serviceCost : 0;
  test.phase = 'service';
  test.serviceStartedAt = state.minutes;
  const serviceFactor = efficiency(state, 'test_control') * efficiency(state, 'test_workshop') / capacity(state, 'test_control');
  test.until = state.minutes + service.days * day * serviceFactor;
  if (test.developmentId) {
    state.development.find(item => item.id === test.developmentId).spent += test.serviceCost;
    delete test.serviceReserve;
  }
  if (test.serviceCost) post(state, `R&D · ${test.repair ? 'repair' : 'inspection'} #${test.id}`, -test.serviceCost);
  if (test.result === 'failure') {
    if (!test.engineIds.length) {
      part.condition = 0;
      part.status = 'unusable';
    }
    if (test.engineIds.length) {
      // The engine nearest the failed feed connection is lost. Preserve the others.
      const damaged = state.prototypes.find(item => item.id === test.engineIds[0]);
      damaged.condition = 0;
      damaged.status = 'unusable';
      test.lostEngineId = damaged.id;
    }
  } else if (test.result === 'partial') {
    part.condition = .85;
  } else if (test.engineIds.length) {
    part.testedWith = [...test.engineIds];
  }
}

function finishService(state, test) {
  for (const id of [test.partId, ...test.engineIds]) {
    const part = state.prototypes.find(item => item.id === id);
    if (part.status !== 'unusable') part.condition = 1;
    delete part.reservedFor;
  }
  const project = state.research[test.technology];
  if (test.developmentId) {
    finishTestDevelopment(state, state.development.find(item => item.id === test.developmentId), test);
  } else {
    project.phase = 'analysis';
    project.analysisTotal = project.analysisDays;
    project.remaining = project.analysisDays * day;
    delete project.analysisDays;
  }
  test.phase = 'complete';
  test.completedAt = state.minutes;
  delete test.until;
}

export function settleGroundTests(state) {
  for (const test of state.groundTests) {
    if (test.phase === 'preparing' && (test.until <= state.minutes || developerEnabled(state, 'instantPreparation')) &&
        !state.transports.some(move => move.testId === test.id)) beginExecution(state, test);
    if (test.phase === 'running' && test.elapsed >= testSeconds(test)) finishExecution(state, test);
    if (test.phase === 'service' && test.until <= state.minutes) finishService(state, test);
  }
}

export function canQualify(state, id) {
  const progress = testProgress(state, id);
  const definition = technologies[id];
  const plan = definition.testPlan ?? [];
  const verified = definition.evidence ? Object.entries(definition.evidence).every(([technology, type]) =>
    state.groundTests.some(test => !test.developmentId && test.technology === technology && test.type === type &&
      test.result === 'success' && test.phase === 'complete')) :
    [...new Set(plan)].every(type => state.groundTests.filter(test => !test.developmentId && test.technology === id && test.type === type &&
      test.result === 'success' && test.phase === 'complete' && test.qualificationGain).length ===
      plan.filter(required => required === type).length);
  return verified && researchRequirements(state, id).every(item => item.met) &&
    (!plan.length || progress.percent === 100 && progress.completed >= progress.required);
}

export function applyTestDevelopment(state, id) {
  const test = state.groundTests.findLast(item => !item.developmentId && item.technology === id && item.phase === 'complete');
  if (!test || test.developmentApplied !== undefined) return;
  const project = state.research[id];
  const before = project.qualification ?? 0;
  const gain = test.developmentGain ?? 0;
  if (test.data === gain) project.data = (project.data ?? 0) + gain * technologies[id].dataTarget / 100;
  project.qualification = Math.min(100, before + gain);
  test.developmentApplied = project.qualification - before;
  const part = state.prototypes.find(item => item.id === test.partId);
  if (partReady(part)) part.testDevelopment = project.qualification;
}
