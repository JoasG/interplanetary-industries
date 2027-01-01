import { monthStart } from '../core/clock.js';
import { generations, prototypeMaturity, researchDepartments, startingRevisions, technologies } from '../data/research.js';
import { day, scenario } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { testStandFor } from '../systems/hardware.js';
import { productionRevision } from '../systems/vehicle-identity.js';
import { priorities } from '../systems/production.js';
import { validProfile } from './testing.js';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const positive = value => Number.isSafeInteger(value) && value > 0;
const finite = value => Number.isFinite(value) && value >= 0;

export function migrateResearch(state) {
  delete state.technologies;
  state.research = {};
  state.revisions = startingRevisions();
  state.prototypes = [];
  state.researchBilling = {};
  if (!Array.isArray(state.fleet) || !Array.isArray(state.missions)) return;
  for (const vehicle of state.fleet) if (record(vehicle)) {
    vehicle.serial = vehicle.id;
    vehicle.revision = productionRevision(state, vehicle.type);
  }
  for (const mission of state.missions) if (record(mission)) {
    mission.vehicleSerial = mission.vehicleId;
    mission.vehicleRevision = productionRevision(state, mission.type);
  }
  if (Array.isArray(state.orders)) for (const order of state.orders) {
    if (record(order) && order.kind === 'rocket') order.revision = productionRevision(state, order.type);
  }
  state.nextVehicleSerial = state.nextId;
}

export function validResearch(state) {
  if (!record(state.research) || !record(state.revisions) || !record(state.researchBilling) ||
      !Array.isArray(state.prototypes)) return false;
  const maxBilled = state.minutes - Math.max(0, monthStart(state.minutes));
  if (!Object.entries(state.researchBilling).every(([id, minutes]) =>
      Object.hasOwn(researchDepartments, id) && finite(minutes) && minutes <= maxBilled + .00001)) return false;
  if (!Object.entries(state.revisions).every(([id, revisions]) => Object.hasOwn(technologies, id) &&
      Array.isArray(revisions) && revisions.length && revisions.every((revision, i) =>
        record(revision) && revision.number === i + 1 && Object.hasOwn(prototypeMaturity, revision.maturity) &&
        (revision.reliability === undefined || finite(revision.reliability) && revision.reliability <= 1) &&
        (revision.unitCost === undefined || positive(revision.unitCost)) &&
        (revision.bayDays === undefined || finite(revision.bayDays) && revision.bayDays > 0) &&
        (revision.performance === undefined || finite(revision.performance) && revision.performance <= 1) &&
        (revision.systems === undefined || record(revision.systems) && ['abort', 'common', 'separation', 'insertion']
          .every(key => finite(revision.systems[key]) && revision.systems[key] <= 1)) &&
        validProfile(revision.profile) && (revision.integrationData === undefined || finite(revision.integrationData))))) return false;
  if (!Object.entries(technologies).every(([id, tech]) =>
      !tech.initialRevision || state.revisions[id]?.[tech.initialRevision - 1]?.maturity === 'qualified')) return false;
  const hasRevision = (id, number) => positive(number) && Boolean(state.revisions[id]?.[number - 1]);
  if (!Object.entries(state.research).every(([id, project]) => Object.hasOwn(technologies, id) &&
      technologies[id].department && record(project) && hasRevision(id, project.revision) &&
      finite(project.remaining) && project.remaining <= technologies[id].engineeringDays * day &&
      typeof project.paused === 'boolean' && Object.hasOwn(priorities, project.priority) &&
      ['design', 'analysis', 'ready'].includes(project.phase) &&
      (project.passed === undefined || finite(project.passed) && project.passed <= (technologies[id].testPlan?.length ?? 0)) &&
      (project.qualification === undefined || finite(project.qualification) && project.qualification <= 100) &&
      (project.data === undefined || finite(project.data)) &&
      (project.qualifiedParts === undefined || Array.isArray(project.qualifiedParts) && project.qualifiedParts.every(partId =>
        state.prototypes.some(part => part.id === partId && part.technology === id))))) return false;

  const production = state.orders.filter(order => order.kind === 'prototype');
  if (new Set(production.map(order => order.technology)).size !== production.length) return false;
  if (!production.every(order => {
    const project = state.research[order.technology];
    const recipe = order.developmentId && Object.hasOwn(components, order.technology) ? { component: order.technology } :
      Object.hasOwn(technologies, order.technology) && technologies[order.technology].prototype;
    return recipe && hasRevision(order.technology, order.revision) && Number.isSafeInteger(order.unitCost) && order.unitCost > 0 &&
      order.type === recipe.component && (!project || order.developmentId || order.priority === project.priority) && order.contractId === undefined &&
      ['queued', 'producing', 'cancelled'].includes(order.status) && Number.isFinite(order.bayDays) && order.bayDays > 0 &&
      order.lines.length === 1 && order.lines.every(line => line.type === recipe.component && positive(line.total) && line.total <= scenario.maxComponentQuantity &&
        !line.delivered && line.queued + line.work.length + line.done === line.total &&
        line.work.every(work => work <= order.bayDays * day));
  })) return false;

  for (const part of state.prototypes) {
    if (!Object.hasOwn(components, part.technology) || !hasRevision(part.technology, part.revision) ||
        part.component !== part.technology || part.orderId !== undefined && (!positive(part.orderId) || part.orderId >= part.id) ||
        !finite(part.condition) || part.condition > 1 || !positive(part.unitCost) ||
        part.manufacturedRevision !== undefined && !hasRevision(part.technology, part.manufacturedRevision)) return false;
    const moves = state.transports.filter(move => move.prototypeId === part.id);
    if (part.status === 'transport') {
      if (part.location !== null || part.deliveredAt !== undefined || moves.length !== 1) return false;
    } else if (!['delivered', 'unusable', 'allocated', 'installed', 'expended'].includes(part.status) ||
        moves.length || !['engine', 'structures', 'assembly', 'merlin_test', 'stage_test'].includes(part.location) ||
        !finite(part.deliveredAt) || part.deliveredAt > state.minutes) return false;
  }

  return production.every(order => {
    const parts = state.prototypes.filter(part => part.orderId === order.id);
    return parts.length === order.lines[0].done && parts.every(part => (part.manufacturedRevision ?? part.revision) === order.revision);
  });
}

export function validPrototypeMove(state, move) {
  const part = state.prototypes.find(item => item.id === move.prototypeId);
  return part && move.orderId === undefined && move.vehicleId === undefined &&
    move.to === testStandFor(part.technology) && move.from === components[part.component].facility &&
    Array.isArray(move.items) && move.items.length === 1 && move.items[0]?.type === part.component && move.items[0]?.count === 1;
}

export function validVehicleSerials(state) {
  if (!positive(state.nextVehicleSerial) || !state.fleet.every(vehicle => validProfile(vehicle.profile))) return false;
  const serials = new Map(), owners = new Map(), builds = new Map();
  const identities = [
    ...state.fleet.map(vehicle => [vehicle.id, vehicle.serial, vehicle.type, vehicle.revision]),
    ...state.missions.map(mission => [mission.vehicleId, mission.vehicleSerial, mission.type, mission.vehicleRevision]),
  ];
  const validRevision = (type, revision) => positive(revision) &&
    state.revisions[generations[type]?.integration]?.[revision - 1]?.maturity === 'qualified';
  for (const [id, serial, type, revision] of identities) {
    const build = type;
    if (!validRevision(type, revision) || (builds.has(id) && builds.get(id) !== build)) return false;
    builds.set(id, build);
    if (!positive(id) || id >= state.nextId || !positive(serial) || serial >= state.nextVehicleSerial ||
        (owners.has(serial) && owners.get(serial) !== id) || (serials.has(id) && serials.get(id) !== serial)) return false;
    owners.set(serial, id);
    serials.set(id, serial);
  }
  return state.orders.every(order => order.kind !== 'rocket' || validRevision(order.type, order.revision));
}
