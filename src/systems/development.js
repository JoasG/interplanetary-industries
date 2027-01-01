import { monthStart, nextMonth } from '../core/clock.js';
import { componentReliability, directions, validation } from '../data/development.js';
import { groundService, groundTests, researchDepartments, technologies } from '../data/research.js';
import { day } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { random } from './contracts.js';
import { requireDeveloperWorld } from './developer-options.js';
import { canAfford, spendableCash } from './economy.js';
import { storedPart, testStandFor } from './hardware.js';
import { orderValidationHardware } from './orders.js';
import { priorities } from './production.js';
import { advanceReliability } from './reliability.js';
import { componentTerms, latestQualified, performanceLimit, releaseRevision, technologyVisible } from './revisions.js';

export const developmentName = project => directions[project.direction].name;
export const developmentDepartment = type => technologies[type].department ??
  (components[type].facility === 'engine' ? 'engine_research' : 'structures_research');
export const workPhases = ['engineering', 'analysis', 'refinement'];
const currencyTolerance = .01;

export function developmentOptions(state, type) {
  if (!Object.hasOwn(components, type) || !latestQualified(state, type) || !technologyVisible(state, type)) return [];
  return Object.keys(directions).filter(direction => potential(state, type, direction) > 0 &&
    !state.development.some(project => project.technology === type && project.direction === direction));
}

export function remainingBudget(project) {
  return project.budget === null ? Infinity : Math.max(0, project.budget - project.spent);
}

export function projectChargeReason(state, project, amount) {
  if (remainingBudget(project) + currencyTolerance < amount) return 'Budget limit reached';
  if (!canAfford(state, amount)) return 'Insufficient company funds';
  return '';
}

export function startDevelopment(state, type, direction, budget = null) {
  if (!developmentOptions(state, type).includes(direction)) return 'Choose an available development direction.';
  if (budget !== null && (!Number.isSafeInteger(budget) || budget < 0)) return 'Enter a valid budget in millions.';
  const project = { id: state.nextId++, technology: type, direction, budget, spent: 0, priority: 'normal',
    startedAt: state.minutes, cycles: 0, cycle: 0, phase: 'next', remaining: 0 };
  state.development.push(project);
  return '';
}

export function addDevelopmentBudget(project, amount) {
  if (project && amount === null) {
    project.budget = null;
    return '';
  }
  if (!project || !Number.isSafeInteger(amount) || amount <= 0 ||
      !Number.isSafeInteger((project.budget ?? Math.ceil(project.spent)) + amount)) return 'Enter an additional amount in millions.';
  project.budget = (project.budget ?? Math.ceil(project.spent)) + amount;
  return '';
}

export function setDevelopmentPriority(project, priority) {
  if (!project || !Object.hasOwn(priorities, priority)) return 'Choose a valid project and priority.';
  project.priority = priority;
  return '';
}

export function toggleDevelopment(project) {
  if (!project || project.phase === 'complete') return 'This project has reached its technical limit.';
  if (project.paused) delete project.paused;
  else project.paused = 'Paused manually';
  return '';
}

function ceiling(type, direction) {
  if (direction === 'reliability') return componentReliability[type][1];
  if (direction === 'performance') return performanceLimit(type);
  return { ...directions.manufacturing, ...components[type].developmentLimits?.manufacturing };
}

export function potential(state, type, direction) {
  const { reliability, unitCost, bayDays, performance } = componentTerms(state, type);
  const limit = ceiling(type, direction);
  const { minimum } = directions[direction];
  if (direction === 'reliability') return limit - reliability <= minimum ? 0 :
    Math.min(1, (limit - reliability) / (limit - componentReliability[type][0]));
  if (direction === 'performance') return limit - performance <= minimum ? 0 : (limit - performance) / limit;
  const { cost, days } = components[type];
  const costRoom = Math.max(0, unitCost / cost - (1 - limit.costLimit));
  const workRoom = Math.max(0, bayDays / days - (1 - limit.workloadLimit));
  if (Math.max(costRoom, workRoom) <= minimum) return 0;
  return Math.min(1, Math.max(costRoom / limit.costLimit, workRoom / limit.workloadLimit));
}

export function potentialLabel(value) {
  if (!value) return 'Exhausted';
  return value >= .68 ? 'High' : value >= .35 ? 'Moderate' : value >= .12 ? 'Low' : 'Nearly exhausted';
}

const interpolate = ([low, high], roll) => low + (high - low) * roll;

export function proposedChanges(state, project) {
  const { technology: type, direction, roll = .5, secondaryRoll = .5 } = project;
  const left = potential(state, type, direction);
  if (!left) return {};
  const definition = directions[direction];
  const limit = ceiling(type, direction);
  const { reliability, unitCost, bayDays, performance } = componentTerms(state, type);
  const scale = direction === 'reliability' ?
    Math.min(1, 1.25 * (limit - reliability) / (1 - reliability)) : Math.min(1, .30 + 1.4 * left);
  const gain = interpolate(definition.gain, roll) * scale;
  if (direction === 'reliability') return { reliability: advanceReliability(reliability, limit, gain) };
  if (direction === 'performance') return { performance: Math.min(limit, performance + gain) };
  const { cost, days } = components[type];
  return {
    unitCost: Math.max(Math.round(cost * (1 - limit.costLimit)), Math.round(unitCost * (1 - gain))),
    bayDays: Math.max(days * (1 - limit.workloadLimit), bayDays * (1 - interpolate(definition.workloadGain, secondaryRoll) * scale)),
  };
}

export function developmentOdds(state, project) {
  const definition = directions[project.direction];
  if (!definition.nearLimit) return definition.odds;
  const pressure = 1 - potential(state, project.technology, project.direction);
  return Object.fromEntries(Object.entries(definition.odds).map(([outcome, start]) =>
    [outcome, start + (definition.nearLimit[outcome] - start) * pressure]));
}

export function validationHardware(state, project) {
  return state.prototypes.filter(part => part.component === project.technology && storedPart(part))
    .sort((a, b) => Number(b.location === testStandFor(project.technology)) - Number(a.location === testStandFor(project.technology)) ||
      Number(Boolean(b.orderId)) - Number(Boolean(a.orderId)) || b.revision - a.revision || a.id - b.id);
}

export const validationType = project => validation[technologies[project.technology].art]?.[project.direction];

function finishCycle(state, project) {
  const changes = proposedChanges(state, project);
  if (!Object.keys(changes).length) {
    project.phase = 'complete';
    delete project.paused;
    return;
  }
  const revision = releaseRevision(state, project.technology, changes);
  project.lastRevision = revision.number;
  project.cycles++;
  project.phase = potential(state, project.technology, project.direction) ? 'next' : 'complete';
}

function checkEngineeringFunding(state, project) {
  const reason = remainingBudget(project) <= currencyTolerance ? 'Budget limit reached' :
    spendableCash(state) <= currencyTolerance ? 'Insufficient company funds' : '';
  if (reason) project.paused = reason;
  return !reason;
}

function beginCycle(state, project) {
  if (!checkEngineeringFunding(state, project)) return;
  project.cycle++;
  project.roll = random(state);
  project.secondaryRoll = random(state);
  project.remaining = day * interpolate(directions[project.direction].days, random(state));
  project.totalWork = project.remaining;
  project.phase = 'engineering';
}

export function settleDevelopment(state) {
  for (const project of state.development) {
    if (project.phase === 'complete') continue;
    if (project.phase !== 'testing' && !potential(state, project.technology, project.direction)) {
      project.phase = 'complete';
      project.remaining = 0;
      delete project.paused;
      continue;
    }
    if (project.paused) continue;
    if (project.phase === 'next') beginCycle(state, project);
    if (project.remaining || project.paused) {
      if (!project.paused && workPhases.includes(project.phase)) checkEngineeringFunding(state, project);
      continue;
    }
    if (project.phase === 'engineering' && project.direction === 'manufacturing') finishCycle(state, project);
    else if (project.phase === 'engineering' || project.phase === 'refinement') project.phase = 'hardware';
    else if (project.phase === 'analysis') {
      if (project.lastResult === 'success') finishCycle(state, project);
      else {
        project.phase = 'refinement';
        project.remaining = (project.direction === 'performance' ? 8 : 5) * day;
        project.totalWork = project.remaining;
      }
    }
    if (project.phase === 'next') beginCycle(state, project);
    if (project.phase === 'hardware' || project.phase === 'validation') {
      const part = validationHardware(state, project)[0];
      project.phase = part ? 'validation' : 'hardware';
      delete project.blocked;
      if (!part) {
        const inbound = state.orders.some(order => order.type === project.technology && order.status !== 'cancelled') ||
          state.prototypes.some(item => item.component === project.technology &&
            (item.status === 'transport' || item.status === 'delivered' && !storedPart(item)));
        project.blocked = inbound ? 'Waiting for hardware delivery or release.' : orderValidationHardware(state, project) ||
          'Replacement hardware is in production.';
      }
      if (part) {
        const { type, cost } = validationCost(state, project, part);
        if (type) {
          const reason = projectChargeReason(state, project, cost);
          if (reason) project.paused = reason;
        }
      }
    }
  }
}

export function validationCost(state, project, part) {
  const type = validationType(project);
  // Reserve the largest possible service bill with the physical test.
  const reserve = Math.round(part.unitCost * Math.max(...Object.values(groundService).map(service => service.serviceRate)));
  return { type, testCost: groundTests[type].cost, reserve, cost: groundTests[type].cost + reserve };
}

export function developmentChargeRates(state, allocations) {
  const minutes = nextMonth(state.minutes) - monthStart(state.minutes);
  return allocations.filter(job => job.continuous).map(({ project, department, share }) => {
    const { activeMonthly, fixedMonthly } = researchDepartments[department];
    return { project, perMinute: (activeMonthly - fixedMonthly) * share / minutes };
  });
}

export function developmentFundingTime(state, allocations) {
  const rates = developmentChargeRates(state, allocations);
  if (!rates.length) return Infinity;
  const cash = spendableCash(state);
  return state.minutes + Math.max(0, Math.min(
    cash / rates.reduce((sum, item) => sum + item.perMinute, 0),
    ...rates.map(({ project, perMinute }) => remainingBudget(project) / perMinute)));
}

export function accrueDevelopment(state, allocations, start, minutes) {
  const rates = developmentChargeRates({ ...state, minutes: start }, allocations);
  for (const { project, perMinute } of rates) {
    const amount = minutes * perMinute;
    project.spent += amount;
    state.developmentAccrued += amount;
  }
}

export function finishTestDevelopment(state, project, test) {
  project.lastResult = test.result;
  project.phase = 'analysis';
  project.remaining = day * (test.result === 'success' && project.direction === 'performance' ? 15 :
    test.result === 'success' ? 8 : 10);
  project.totalWork = project.remaining;
}

export function fastForwardDevelopment(state, project, action) {
  requireDeveloperWorld(state);
  if (!project) return 'Choose a continuous development project.';
  if (action === 'budget') project.budget = Math.ceil(project.spent + state.groundTests.reduce((sum, test) =>
    sum + (test.developmentId === project.id ? test.serviceReserve ?? 0 : 0), 0));
  else if (action === 'limit') {
    const { technology, direction } = project;
    const limit = ceiling(technology, direction);
    const { cost, days } = components[technology];
    const changes = direction === 'reliability' ? { reliability: limit } :
      direction === 'performance' ? { performance: limit } :
        { unitCost: Math.round(cost * (1 - limit.costLimit)), bayDays: days * (1 - limit.workloadLimit) };
    if (potential(state, technology, direction)) releaseRevision(state, technology, changes);
  } else if (workPhases.includes(project.phase)) project.remaining = 0;
  return '';
}
