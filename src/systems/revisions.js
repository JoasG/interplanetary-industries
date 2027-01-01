import { componentReliability, directions, systemReliability } from '../data/development.js';
import { generations, prototypeMaturity } from '../data/research.js';
import { components, vehicles } from '../data/vehicles.js';

export const revisionAt = (state, type, number) => state.revisions[type]?.[number - 1];
export const latestQualified = (state, type) => state.revisions[type]?.findLast(revision => revision.maturity === 'qualified');
export const technologyVisible = (state, type) => Object.entries(generations).some(([id, generation]) =>
  !state.archived.includes(id) && generation.technologies.includes(type));

export function componentTerms(state, type, number = latestQualified(state, type)?.number) {
  const component = components[type];
  const revision = revisionAt(state, type, number);
  const maturity = prototypeMaturity[revision?.maturity ?? 'qualified'];
  return {
    revision: number, reliability: revision?.reliability ?? componentReliability[type][0],
    unitCost: revision?.unitCost ?? Math.round(component.cost * maturity.cost),
    bayDays: revision?.bayDays ?? component.days * maturity.workload,
    performance: revision?.performance ?? 0,
  };
}

export function releaseRevision(state, type, changes) {
  const revisions = state.revisions[type];
  const last = latestQualified(state, type);
  const revision = { ...last, ...changes, number: revisions.at(-1).number + 1, maturity: 'qualified' };
  revisions.push(revision);
  return revision;
}

export const standardSystems = (state, type, number) =>
  revisionAt(state, generations[type].integration, number)?.systems ?? systemReliability[type];

export function payloadCapacity(state, type, configuration) {
  const vehicle = vehicles[type];
  const bonus = Object.entries(vehicle.performanceWeights ?? {}).reduce((sum, [component, weight]) => {
    const installed = configuration?.filter(part => part.component === component);
    const performance = installed?.length
      ? installed.reduce((total, part) => total + componentTerms(state, component, part.revision).performance, 0) / installed.length
      : componentTerms(state, component).performance;
    return sum + weight * performance;
  }, 0);
  return Math.round(vehicle.maxPayloadKg * (1 + bonus));
}

export function setArchived(state, type, archive) {
  if (!Object.hasOwn(generations, type)) return 'Choose a rocket generation.';
  state.archived = state.archived.filter(id => id !== type);
  if (archive) state.archived.push(type);
  return '';
}

export const performanceLimit = type => Object.values(vehicles).filter(vehicle => vehicle.performanceWeights?.[type]).reduce((limit, vehicle) =>
  Math.max(limit, components[type].developmentLimits?.performance ?? vehicle.performanceLimit ?? directions.performance.limit), 0);
