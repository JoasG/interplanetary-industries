import { directions } from '../data/development.js';
import { generations, technologies } from '../data/research.js';
import { components, vehicles } from '../data/vehicles.js';
import { workPhases, validationType } from '../systems/development.js';
import { buildConfiguration, makePart } from '../systems/hardware.js';
import { engineOutReliability } from '../systems/reliability.js';
import { priorities } from '../systems/production.js';
import { componentTerms, latestQualified, releaseRevision, revisionAt } from '../systems/revisions.js';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => Number.isFinite(value) && value >= 0;
const positive = value => Number.isSafeInteger(value) && value > 0;
const component = type => Object.hasOwn(components, type);
const generation = type => Object.hasOwn(generations, type);

export function migrateDevelopment(state) {
  state.development = [];
  state.developmentAccrued = 0;
  state.retrofits = [];
  state.archived = [];
  state.flightTested = {};
  if (!Array.isArray(state.fleet) || !Array.isArray(state.missions) || !Array.isArray(state.prototypes) ||
      !record(state.revisions) || !Number.isSafeInteger(state.nextId)) return;
  const predecessor = state.revisions.falcon_10_integration?.findLast(revision => revision.profile)?.profile;
  if (predecessor) {
    const systems = {
      abort: predecessor.abort, common: Math.min(.99985, predecessor.firstPropulsion / engineOutReliability(Array(9).fill(.99))),
      separation: predecessor.separation, insertion: predecessor.insertion,
    };
    latestQualified(state, 'falcon_10_integration').systems = systems;
    for (const [type, key] of Object.entries({ merlin_1c_vac: 'secondPropulsion', first_stage_structure: 'firstStructure',
      second_stage_structure: 'secondStructure', fairing: 'fairing' })) {
      if (predecessor[key] > componentTerms(state, type).reliability) releaseRevision(state, type, { reliability: predecessor[key] });
    }
  }
  for (const mission of state.missions) if (record(mission) && generation(mission.type) && mission.status === 'complete' && mission.flight) {
    mission.experience = { reduction: 0, improved: [] };
    if (mission.testFlight && mission.outcome === 'success') state.flightTested[mission.type] = true;
  }
  for (const vehicle of state.fleet) if (record(vehicle) && generation(vehicle.type) && !vehicle.parts?.every(part => record(part) && part.status === 'installed')) {
    buildConfiguration(state, vehicle, [], Object.keys(vehicles[vehicle.type].recipe).map(type => ({ type, revision: 1 })));
    if (vehicle.profile) vehicle.legacyProfile = true;
  }
  if (record(state.stock)) for (const [type, locations] of Object.entries(state.stock)) {
    if (!component(type) || !record(locations) || !revisionAt(state, type, 1)) continue;
    for (const [location, count] of Object.entries(locations)) {
      if (!['engine', 'structures', 'assembly'].includes(location) || !positive(count) || count > 10_000) continue;
      for (let i = 0; i < count; i++) makePart(state, type, componentTerms(state, type, 1), location);
      delete locations[location];
    }
  }
}

export function validDevelopment(state) {
  if (!Array.isArray(state.development) || !Array.isArray(state.retrofits) || !Array.isArray(state.archived) ||
      !record(state.flightTested) || !finite(state.developmentAccrued) ||
      !state.archived.every(generation) || new Set(state.archived).size !== state.archived.length ||
      !Object.entries(state.flightTested).every(([type, value]) => generation(type) && value === true)) return false;
  const projects = new Map(state.development.map(project => [project.id, project]));
  const parts = new Map(state.prototypes.map(part => [part.id, part]));
  const retrofits = new Map(state.retrofits.map(job => [job.id, job]));
  const owners = new Set();
  const installed = new Map();
  for (const vehicle of state.fleet) {
    if (!Array.isArray(vehicle.parts)) return false;
    const counts = {};
    for (const part of vehicle.parts) {
      const id = part?.id;
      if (!positive(id) || id >= state.nextId || part.status !== 'installed' || owners.has(id) ||
          !component(part.component) || !revisionAt(state, part.component, part.revision) || !positive(part.unitCost) ||
          parts.has(id) && (parts.get(id).status !== 'installed' || parts.get(id).revision !== part.revision ||
            parts.get(id).component !== part.component)) return false;
      owners.add(id);
      installed.set(id, part);
      counts[part.component] = (counts[part.component] ?? 0) + 1;
    }
    const recipe = vehicles[vehicle.type].recipe;
    if (Object.keys(counts).length !== Object.keys(recipe).length ||
        !Object.entries(recipe).every(([type, count]) => counts[type] === count)) return false;
    if (vehicle.status === 'retrofit' && state.retrofits.filter(job => job.kind === 'vehicle' && job.target === vehicle.id).length !== 1) return false;
  }
  const moving = new Set();
  for (const move of state.transports) for (const item of move.items ?? []) if (item.partIds !== undefined) {
    if (!Array.isArray(item.partIds) || item.partIds.length !== item.count || !item.partIds.every(id => {
      const part = parts.get(id);
      if (!part || moving.has(id) || part.component !== item.type || part.status !== 'allocated' ||
          part.assemblyOrder !== move.orderId || part.location !== move.from) return false;
      moving.add(id);
      return true;
    })) return false;
  }
  for (const order of state.orders) {
    if (order.lines.some(line => line.revision !== undefined && (!revisionAt(state, line.type, line.revision) ||
        !positive(line.unitCost) || !finite(line.bayDays) || line.bayDays <= 0 ||
        line.work.some(work => work > line.bayDays * 1440)))) return false;
    if (order.developmentId !== undefined && (order.kind !== 'prototype' || projects.get(order.developmentId)?.technology !== order.type)) return false;
    if (order.parts !== undefined && (!Array.isArray(order.parts) || order.kind !== 'rocket' || !order.parts.every(id => {
      const part = parts.get(id);
      if (part?.status !== 'allocated' || part.assemblyOrder !== order.id || owners.has(id) ||
          !order.lines.some(line => line.type === part.component)) return false;
      owners.add(id);
      return true;
    }))) return false;
  }
  for (const part of state.prototypes) {
    if (['allocated', 'installed'].includes(part.status) && !owners.has(part.id)) return false;
    if (part.retrofitId !== undefined && (retrofits.get(part.retrofitId)?.kind !== 'part' ||
        retrofits.get(part.retrofitId)?.target !== part.id || part.status !== 'delivered' || part.reservedFor !== undefined)) return false;
  }
  for (const job of state.retrofits) {
    if (!Array.isArray(job.lines) || !finite(job.workload) || job.workload <= 0 ||
        job.priority !== 'normal' || !Array.isArray(job.changes) || new Set(job.changes.map(change => change.id)).size !== job.changes.length) return false;
    const target = job.kind === 'vehicle' ? state.fleet.find(vehicle => vehicle.id === job.target) : parts.get(job.target);
    if (!target || !job.changes.every(change => positive(change.revision) &&
        revisionAt(state, (installed.get(change.id) ?? parts.get(change.id))?.component, change.revision)?.maturity === 'qualified' &&
        (job.kind === 'vehicle' ? target.parts.some(part => part.id === change.id) : change.id === target.id))) return false;
    if (job.kind === 'vehicle') {
      if (job.facility !== 'assembly' || job.lines.length || target.status !== 'retrofit' || target.contractId ||
          job.endsAt !== undefined && (!finite(job.endsAt) || job.endsAt < state.minutes) ||
          job.integration !== undefined && revisionAt(state, generations[target.type].integration, job.integration)?.maturity !== 'qualified') return false;
    } else if (job.kind !== 'part' || job.facility !== components[target.component]?.facility ||
        job.changes.length !== 1 || job.lines.length !== 1 || job.lines[0].type !== target.component ||
        !Array.isArray(job.lines[0].work) || job.lines[0].work.length !== 1 || !job.lines[0].work.every(finite) ||
        job.endsAt !== undefined || target.retrofitId !== job.id) return false;
  }
  const pairs = new Set();
  for (const project of state.development) {
    const key = project.technology + ':' + project.direction;
    if (pairs.has(key) || !component(project.technology) || !Object.hasOwn(directions, project.direction) ||
        !Object.hasOwn(priorities, project.priority) || !finite(project.spent) ||
        project.budget !== null && (!Number.isSafeInteger(project.budget) || project.budget < 0 || project.spent > project.budget + .02) ||
        !finite(project.remaining) || !finite(project.startedAt) || project.startedAt > state.minutes ||
        !Number.isSafeInteger(project.cycle) || !Number.isSafeInteger(project.cycles) || project.cycles < 0 || project.cycle < project.cycles ||
        !['next', ...workPhases, 'hardware', 'validation', 'testing', 'complete'].includes(project.phase) ||
        project.remaining > 0 && (!workPhases.includes(project.phase) || !finite(project.totalWork) || project.totalWork < project.remaining) ||
        project.paused !== undefined && !['Paused manually', 'Budget limit reached', 'Insufficient company funds'].includes(project.paused)) return false;
    pairs.add(key);
    const pending = state.groundTests.filter(test => test.developmentId === project.id && test.phase !== 'complete');
    if (pending.length !== Number(project.phase === 'testing')) return false;
    if (pending.some(test => test.cycle !== project.cycle || test.technology !== project.technology || test.type !== validationType(project) ||
        test.serviceReserve !== undefined && (!finite(test.serviceReserve) || project.budget !== null && project.spent + test.serviceReserve > project.budget + .02))) return false;
  }
  return state.missions.every(mission =>
    (mission.experience === undefined || mission.status === 'complete' && mission.flight && record(mission.experience) &&
      [0, .09, .15, .45].includes(mission.experience.reduction) && Array.isArray(mission.experience.improved) &&
      mission.experience.improved.every(id => Object.hasOwn(technologies, id))) &&
    (mission.configuration === undefined || Array.isArray(mission.configuration) &&
      mission.configuration.every(part => positive(part.id) && component(part.component) && revisionAt(state, part.component, part.revision))));
}
