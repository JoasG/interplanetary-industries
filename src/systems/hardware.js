import { components, vehicles } from '../data/vehicles.js';
import { technologies } from '../data/research.js';
import { componentTerms, latestQualified, revisionAt } from './revisions.js';

export const testStandFor = type => technologies[type].prototype?.stand ??
  (components[type].facility === 'engine' ? 'merlin_test' : 'stage_test');

export const storedPart = part => part.status === 'delivered' && part.reservedFor === undefined &&
  part.retrofitId === undefined && part.condition === 1;

export const installable = (state, part) => !part.validation &&
  (revisionAt(state, part.component, part.revision)?.maturity === 'qualified' ||
    Boolean(state.research[part.component]?.qualifiedParts?.includes(part.id)));

export function availableHardware(state, type) {
  return state.prototypes.filter(part => part.component === type && storedPart(part) && installable(state, part))
    .sort((a, b) => b.revision - a.revision || a.id - b.id);
}

function newHardware(state, component, terms, location, status) {
  return { id: state.nextId++, technology: component, component, revision: terms.revision,
    condition: 1, unitCost: terms.unitCost, location, status, deliveredAt: state.minutes };
}

export function makePart(state, component, terms, location, status = 'delivered') {
  const part = newHardware(state, component, terms, location, status);
  state.prototypes.push(part);
  return part;
}

export const installedParts = (state, vehicle) => vehicle?.parts ?? [];

export function buildConfiguration(state, vehicle, supplied = [], lines = []) {
  const kit = supplied.map(id => state.prototypes.find(part => part.id === id));
  const parts = [];
  for (const [component, count] of Object.entries(vehicles[vehicle.type].recipe)) {
    const fromKit = kit.filter(part => part.component === component);
    const line = lines.find(item => item.type === component);
    const terms = componentTerms(state, component, line?.revision ?? (lines.length ? 1 : latestQualified(state, component)?.number));
    while (fromKit.length < count) fromKit.push(newHardware(state, component, terms, 'assembly', 'installed'));
    for (const part of fromKit) {
      part.status = 'installed';
      part.location = 'assembly';
      delete part.assemblyOrder;
      parts.push({ ...part });
    }
  }
  const disposable = new Set(kit.filter(part => !part.orderId &&
    !state.groundTests.some(test => test.partId === part.id || test.engineIds.includes(part.id))).map(part => part.id));
  state.prototypes = state.prototypes.filter(part => !disposable.has(part.id));
  vehicle.parts = parts;
}

export function expendConfiguration(state, vehicle) {
  const ids = new Set(installedParts(state, vehicle).map(part => part.id));
  for (const part of state.prototypes) if (ids.has(part.id)) part.status = 'expended';
}
