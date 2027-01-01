import { componentReliability, systemReliability } from '../data/development.js';
import { components } from '../data/vehicles.js';
import { technologyVisible } from './revisions.js';
import { testStandFor } from './hardware.js';
import { researchDepartments, technologies } from '../data/research.js';
import { day } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { accrueDevelopment, developmentDepartment, developmentFundingTime, settleDevelopment, workPhases } from './development.js';
import { developerEnabled, requireDeveloperWorld } from './developer-options.js';
import { applyTestDevelopment, canQualify, testPending } from './ground-testing.js';
import { capacity } from './facilities.js';
import { setOrderPriority } from './orders.js';
import { priorities, weightedJobs } from './production.js';

export function qualified(state, id) {
  return state.revisions[id]?.some(revision => revision.maturity === 'qualified') ?? false;
}

export function researchRequirements(state, id, includeTestRequirements = true) {
  const definition = technologies[id];
  return [
    ...(definition.designRequires ?? []).map(({ technology, fraction }) => ({
      technology, requirement: `${Math.round(fraction * 100)}% engineering`,
      met: qualified(state, technology) || (state.research[technology]?.remaining ?? Infinity) <=
        day * technologies[technology].engineeringDays * (1 - fraction),
    })),
    ...(definition.requires ?? []).map(technology => ({
      technology, requirement: 'Qualified', met: qualified(state, technology),
    })),
    ...(includeTestRequirements && definition.engines ? [{ technology: definition.engines.technology,
      requirement: 'Qualified for stage fire', met: qualified(state, definition.engines.technology) }] : []),
  ];
}

export function partReliability(state, part) {
  return state.revisions[part.technology][part.revision - 1].reliability ?? technologies[part.technology].reliability?.[0] ?? .99;
}

export function partEligible(state, part) {
  return state.revisions[part.technology][part.revision - 1].maturity === 'qualified' ||
    Boolean(state.research[part.technology]?.qualifiedParts?.includes(part.id));
}

export function reliabilityRange(probability, knowledge = 0, article = 0) {
  const spread = .047 / (1 + knowledge / 18) + .002;
  const bias = article ? (((article * 97) % 31) / 30 - .5) * spread : 0;
  const midpoint = Math.min(1 - spread * .3, probability + bias);
  return [Math.max(0, midpoint - spread), Math.min(.9999, midpoint + spread)]
    .map(value => (value * 100).toFixed(1) + '%').join('–');
}

export function partStatus(part) {
  if (part.status === 'unusable') return 'Unusable';
  if (part.status === 'transport') return 'In transit';
  if (part.condition < 1) return 'Under repair';
  return part.reservedFor === undefined ? 'Available' : 'Reserved for test';
}

export function researchStatus(state, id) {
  const project = state.research[id];
  if (project) {
    if (project.remaining > 0) return project.paused ? 'Paused' : project.phase === 'analysis' ? 'Engineering analysis' : 'In development';
    const test = state.groundTests.find(item => item.technology === id && testPending(item));
    if (test) return { preparing: 'Test preparation', running: 'In testing', service: 'Inspection and service' }[test.phase];
  }
  if (qualified(state, id)) return 'Qualified';
  if (!project) return researchRequirements(state, id, false).every(item => item.met) ? 'Available' : 'Locked';
  const definition = technologies[id];
  if (!definition.prototype) return 'Awaiting qualification evidence';
  if (state.orders.some(order => order.kind === 'prototype' && order.technology === id)) return 'Manufacturing hardware';
  const parts = state.prototypes.filter(part => part.technology === id);
  if (parts.some(part => part.status === 'delivered')) return 'Ready for testing';
  return parts.some(part => part.status === 'transport') ? 'Hardware in transit' : 'Hardware available to order';
}

export function startResearch(state, id) {
  if (!Object.hasOwn(technologies, id) || !technologyVisible(state, id) || researchStatus(state, id) !== 'Available') return 'This technology is unavailable for new research.';
  const definition = technologies[id];
  const revisions = state.revisions[id] ??= [];
  const revision = (revisions.at(-1)?.number ?? 0) + 1;
  revisions.push({ number: revision, maturity: 'experimental', reliability: definition.reliability?.[0] ?? .97 });
  state.research[id] = { revision, phase: 'design', remaining: day * definition.engineeringDays, priority: 'normal', paused: false };
  return '';
}

export function setResearchPriority(state, id, priority) {
  if (!Object.hasOwn(state.research, id) || !Object.hasOwn(priorities, priority)) return 'Choose a valid project and priority.';
  const order = state.orders.find(item => item.kind === 'prototype' && item.technology === id);
  if (order) return setOrderPriority(state, order.id, priority);
  state.research[id].priority = priority;
  return '';
}

export function toggleResearch(state, id) {
  const project = state.research[id];
  if (!project?.remaining) return 'This project has no engineering work to pause or resume.';
  project.paused = !project.paused;
  return '';
}

export function researchAllocations(state) {
  if (state.cash <= 0 && !developerEnabled(state, 'unlimitedFunds')) return [];
  const departments = new Map();
  for (const [id, project] of Object.entries(state.research)) {
    if (!project.remaining || project.paused) continue;
    const { department } = technologies[id];
    if (!departments.has(department)) departments.set(department, []);
    departments.get(department).push({ id, priority: project.priority, project });
  }
  for (const project of state.development) {
    if (!workPhases.includes(project.phase) || !project.remaining || project.paused) continue;
    const department = developmentDepartment(project.technology);
    if (!departments.has(department)) departments.set(department, []);
    departments.get(department).push({ id: project.id, priority: project.priority, project, continuous: true });
  }
  return [...departments].flatMap(([department, jobs]) => {
    const throughput = capacity(state, department) / efficiency(state, department);
    return weightedJobs(jobs).map(([job, share]) => ({ ...job, department, share, rate: throughput * share }));
  });
}

export function settleResearch(state) {
  if (developerEnabled(state, 'instantResearch')) fastForwardResearch(state, 1, true);
  for (const [id, project] of Object.entries(state.research)) {
    if (project.remaining) continue;
    if (!technologies[id].prototype && !qualified(state, id) && canQualify(state, id)) {
      issueRevision(state, id, 'qualified');
      project.phase = 'ready';
    } else if (project.phase === 'design') {
      project.phase = 'ready';
    } else if (project.phase === 'analysis') {
      project.phase = 'ready';
      delete project.analysisTotal;
      applyTestDevelopment(state, id);
      const passed = canQualify(state, id) || qualified(state, id);
      issueRevision(state, id, passed ? 'qualified' : 'refined');
      if (technologies[id].engines && qualified(state, 'falcon_11_integration')) issueRevision(state, 'falcon_11_integration', 'qualified');
      if (passed) {
        const parts = new Set([...(project.qualifiedParts ?? []), ...state.groundTests
          .filter(test => !test.developmentId && test.technology === id && test.result === 'success').map(test => test.partId)]);
        project.qualifiedParts = [...parts].filter(partId => state.prototypes.some(part => part.id === partId && part.status !== 'unusable'));
      }
    }
  }
  if (developerEnabled(state, 'instantResearch')) for (const project of state.development) {
    if (!project.paused && workPhases.includes(project.phase)) project.remaining = 0;
  }
  settleDevelopment(state);
}

export function advanceResearch(state, allocations, minutes) {
  accrueDevelopment(state, allocations, state.minutes - minutes, minutes);
  for (const { project, rate } of allocations) {
    const remaining = project.remaining - minutes * rate;
    project.remaining = remaining > .00001 ? remaining : 0;
  }
  for (const department of new Set(allocations.map(job => job.department))) {
    state.researchBilling[department] = (state.researchBilling[department] ?? 0) + minutes;
  }
}

export function researchTime(state, allocations) {
  return Math.min(developmentFundingTime(state, allocations), ...allocations.map(({ project, rate }) => state.minutes + project.remaining / rate));
}

export function fastForwardResearch(state, fraction, runningOnly = false) {
  requireDeveloperWorld(state);
  for (const [id, project] of Object.entries(state.research)) {
    if (!runningOnly || !project.paused) {
      project.remaining = Math.max(0, project.remaining - day * technologies[id].engineeringDays * fraction);
    }
  }
}

export function issueRevision(state, id, maturity) {
  const revisions = state.revisions[id] ??= [];
  const previous = revisions.at(-1);
  const project = state.research[id];
  if (previous?.maturity === 'qualified') return;
  const [base, limit] = technologies[id].reliability ?? [.97, .9995];
  const knowledge = project?.data ?? 0;
  const reliability = limit - (limit - base) * Math.exp(-knowledge / 18);
  if (maturity === 'qualified' && components[id]) {
    const { cost, days } = components[id];
    revisions.push({ number: (previous?.number ?? 0) + 1, maturity, reliability: componentReliability[id][0],
      unitCost: cost, bayDays: days, performance: 0 });
  } else if (maturity === 'qualified' && id === 'falcon_11_integration') {
    revisions.push({ number: (previous?.number ?? 0) + 1, maturity, systems: { ...systemReliability['falcon-9-v1-1'] } });
  } else if (previous?.maturity !== maturity || reliability - (previous.reliability ?? base) > .0004) {
    revisions.push({ number: (previous?.number ?? 0) + 1, maturity, reliability });
  }
  if (project) project.revision = revisions.at(-1).number;
}

export function qualifyTestTechnology(state, id) {
  requireDeveloperWorld(state);
  if (!Object.hasOwn(technologies, id) || qualified(state, id)) return 'Select an experimental technology.';
  issueRevision(state, id, 'qualified');
  const project = state.research[id];
  if (project) {
    project.qualifiedParts = state.prototypes.filter(part => part.technology === id && part.status !== 'unusable').map(part => part.id);
    project.remaining = 0;
    project.phase = 'ready';
    project.paused = false;
  }
  return '';
}

export function testQueue(state, stand) {
  const ids = new Set(state.prototypes.filter(part => part.orderId && testStandFor(part.technology) === stand).map(part => part.id));
  const delivered = state.prototypes.filter(part => ids.has(part.id) && part.status === 'delivered')
    .sort((a, b) => a.deliveredAt - b.deliveredAt || a.id - b.id);
  const slots = capacity(state, stand);
  return {
    slots, assigned: delivered.slice(0, slots), waiting: delivered.slice(slots),
    inbound: state.transports.filter(move => ids.has(move.prototypeId)),
  };
}
