import { technologies } from '../data/research.js';
import { day, scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { availableVehicles, fits } from './contracts.js';
import { projectChargeReason } from './development.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';
import { engineKit } from './ground-testing.js';
import { qualified } from './research.js';
import { inventory, stockAdd, storageUnits } from './inventory.js';
import { claimStock, fleetCapacity, fleetOccupied, releasePart } from './logistics.js';
import { componentTerms, payloadCapacity, technologyVisible } from './revisions.js';
import { availableHardware } from './hardware.js';
import { productionRevision } from './vehicle-identity.js';
import { factoryAllocations, priorities } from './production.js';

export function rocketQuote(state, type) {
  const vehicle = Object.hasOwn(vehicles, type) ? vehicles[type] : null;
  if (!vehicle || !availableVehicles(state).includes(vehicle)) return { reason: 'Vehicle technology is unavailable.' };
  const { available } = inventory(state);
  const lines = Object.entries(vehicle.recipe).map(([component, count]) => {
    const stock = Math.min(count, available[component] ?? 0);
    const terms = componentTerms(state, component);
    return { type: component, count, stock, ...terms, cost: terms.unitCost * (count - stock) };
  });
  const cost = vehicle.assembly.cost + lines.reduce((sum, line) => sum + line.cost, 0);
  const configuration = lines.flatMap(line => {
    const stored = availableHardware(state, line.type).slice(0, line.stock);
    return [...stored, ...Array.from({ length: line.count - stored.length }, (_, i) =>
      ({ component: line.type, revision: i < line.stock - stored.length ? 1 : line.revision }))];
  });
  return { cost, lines, payloadKg: payloadCapacity(state, type, configuration), reason: !canAfford(state, cost) ? 'Insufficient capital.' : '' };
}

function newLine(type, total, queued) {
  return { type, total, queued, work: [], delivered: 0, done: 0 };
}

export function orderRocket(state, type, contractId) {
  const quote = rocketQuote(state, type);
  if (quote.reason) return quote.reason;
  if (contractId !== undefined && !state.contracts.some(contract => contract.id === contractId &&
      contract.status === 'accepted' && fits({ ...vehicles[type], maxPayloadKg: quote.payloadKg }, contract))) return 'This rocket does not fit an active contract.';
  if (contractId !== undefined && (state.orders.some(order => order.contractId === contractId && order.status !== 'cancelled') ||
      state.fleet.some(vehicle => vehicle.contractId === contractId))) return 'This contract already has a rocket or order.';
  const order = {
    priority: 'normal', ...(contractId === undefined ? {} : { contractId }),
    id: state.nextId++, kind: 'rocket', type, revision: productionRevision(state, type), payloadKg: quote.payloadKg, status: 'queued', kit: false,
    lines: quote.lines.map(({ type, count, revision, bayDays, unitCost }) => ({ ...newLine(type, count, count), revision, bayDays, unitCost })),
  };
  state.orders.push(order);
  claimStock(state, order, true);
  post(state, `Order #${order.id} · ${vehicles[type].name}`, -quote.cost);
  return '';
}

export function manufacturingAvailable(state, type) {
  const component = components[type];
  if (!component || !technologyVisible(state, type)) return false;
  const project = state.research[type];
  return !component.development || qualified(state, type) || Boolean(project && project.phase !== 'design');
}

export function componentQuote(state, type, count) {
  if (!Object.hasOwn(components, type) || !Number.isInteger(count) || count < 1 || count > scenario.maxComponentQuantity) {
    return { reason: `Enter a quantity from 1 to ${scenario.maxComponentQuantity}.` };
  }
  const component = components[type];
  if (!manufacturingAvailable(state, type)) return { reason: 'Finish initial engineering or reactivate the generation first.' };
  if (component.development && !qualified(state, type)) {
    const quote = prototypeQuote(state, type, undefined, count);
    return { ...quote, days: quote.bayDays };
  }
  const terms = componentTerms(state, type);
  const cost = terms.unitCost * count;
  return { ...terms, cost, days: terms.bayDays, reason: canAfford(state, cost) ? '' : 'Insufficient capital.' };
}

export function orderComponent(state, type, count) {
  const { cost, reason, revision, bayDays, unitCost } = componentQuote(state, type, count);
  if (reason) return reason;
  if (components[type].development && !qualified(state, type)) return orderPrototype(state, type, undefined, count);
  const id = state.nextId++;
  state.orders.push({ id, priority: 'normal', kind: 'component', type, status: 'queued', lines: [{ ...newLine(type, count, count), revision, bayDays, unitCost }] });
  post(state, `Order #${id} · ${count} × ${components[type].name}`, -cost);
  return '';
}

export function prototypeQuote(state, id, stageId, quantity) {
  const project = state.research[id];
  const recipe = technologies[id]?.prototype;
  const kit = stageId && technologies[stageId]?.engines?.technology === id ? engineKit(state, stageId) : null;
  if (!recipe || (!project && !qualified(state, id)) || project?.phase === 'design' || (kit && !qualified(state, id))) {
    return { reason: 'Finish initial engineering first.' };
  }
  if (project?.remaining) return { reason: 'Engineering is analyzing the last result.' };
  if (state.orders.some(order => order.kind === 'prototype' && order.technology === id)) {
    return { reason: 'A manufacturing order for this component is already in progress.' };
  }
  const count = quantity ?? (kit ? kit.count - kit.total : recipe.count);
  if (!Number.isInteger(count) || count < 1 || count > scenario.maxComponentQuantity || (quantity === undefined && !kit && state.prototypes.some(part => part.technology === id && part.status !== 'unusable'))) {
    return { reason: 'The required hardware has already been ordered.' };
  }
  const revision = state.revisions[id].at(-1);
  const { unitCost, bayDays } = componentTerms(state, recipe.component, revision.number);
  const cost = unitCost * count;
  return { count, revision: revision.number, unitCost, cost, bayDays,
    reason: canAfford(state, cost) ? '' : 'Insufficient capital.' };
}

export function orderPrototype(state, id, stageId, quantity) {
  const { reason, cost, unitCost, bayDays, count, revision } = prototypeQuote(state, id, stageId, quantity);
  if (reason) return reason;
  const { component } = technologies[id].prototype;
  const priority = state.research[id]?.priority ?? 'normal';
  const replacement = state.prototypes.some(part => part.technology === id && part.status === 'unusable') &&
    !(stageId && state.prototypes.filter(part => part.technology === id).length < technologies[stageId].engines.count);
  const order = { id: state.nextId++, kind: 'prototype', type: component, technology: id, revision, bayDays, unitCost, priority,
    status: 'queued', lines: [newLine(component, count, count)] };
  state.orders.push(order);
  post(state, `Order #${order.id} · R&D · ${technologies[id].name} ${replacement ? 'replacement' : 'manufacturing'}`, -cost);
  return '';
}

export function orderValidationHardware(state, project) {
  const type = project.technology;
  const { unitCost, bayDays, revision } = componentTerms(state, type);
  const storage = inventory(state);
  if (storageUnits(type, 1) > storage.limit - storage.used - storage.booked) return 'Waiting for component storage.';
  const reason = projectChargeReason(state, project, unitCost);
  if (reason) { project.paused = reason; return reason; }
  const id = state.nextId++;
  state.orders.push({ id, kind: 'prototype', type, technology: type, revision, bayDays, unitCost,
    developmentId: project.id, priority: project.priority, status: 'queued', lines: [newLine(type, 1, 1)] });
  project.spent += unitCost;
  post(state, 'R&D · validation hardware · ' + components[type].name, -unitCost);
  return '';
}

export function cancellationReason(order) {
  return order && !order.developmentId && (order.status === 'queued' ||
    (order.kind !== 'rocket' && order.status === 'producing')) ?
    '' : 'This order can no longer be cancelled.';
}

export function cancelOrder(state, id) {
  const order = state.orders.find(item => item.id === id);
  const reason = cancellationReason(order);
  if (reason) return reason;
  let refund = order.kind === 'rocket' ? vehicles[order.type].assembly.cost : 0;
  for (const line of order.lines) {
    refund += line.queued * (line.unitCost ?? order.unitCost ?? components[line.type].cost);
    if (order.kind === 'prototype') line.total -= line.queued;
    const parts = state.prototypes.filter(part => part.assemblyOrder === order.id && part.component === line.type && part.location === 'assembly');
    for (const part of parts) releasePart(order, part, 'assembly');
    if (line.delivered > parts.length) stockAdd(state, line.type, 'assembly', line.delivered - parts.length);
    line.queued = line.delivered = 0;
  }
  order.status = 'cancelled';
  post(state, `Order #${id} · cancellation refund`, refund);
  return '';
}

export function setOrderPriority(state, id, priority) {
  const order = state.orders.find(item => item.id === id && item.status !== 'cancelled');
  if (!order || !Object.hasOwn(priorities, priority)) return 'Choose a valid order and priority.';
  order.priority = priority;
  if (order.kind === 'prototype' && !order.developmentId && state.research[order.technology]) state.research[order.technology].priority = priority;
  return '';
}

export function productionBottleneck(state, vehicle) {
  const load = {};
  for (const [type, count] of Object.entries(vehicle.recipe)) {
    const { facility } = components[type];
    const { bayDays: days } = componentTerms(state, type);
    load[facility] = (load[facility] ?? 0) + count * days;
  }
  return [{ facility: vehicle.assembly.facility, days: vehicle.assembly.days * efficiency(state, vehicle.assembly.facility) },
    ...Object.entries(load).map(([facility, days]) => ({
    facility, days: days * efficiency(state, facility) / capacity(state, facility),
  }))].reduce((slowest, stage) => stage.days > slowest.days ? stage : slowest);
}

export function orderStatus(state, order) {
  if (order.status === 'legacy') return 'Legacy fabrication';
  if (order.status === 'cancelled') return 'Cancelled · retaining started work';
  if (order.status === 'assembling') return 'Final assembly';
  if (order.kind === 'rocket') {
    if (!order.kit) return 'Waiting for component storage';
    if (order.lines.every(line => line.delivered === line.total)) return 'Waiting for assembly bay or fleet storage';
    if (order.lines.every(line => !line.queued && !line.work.length)) return 'Parts in transit';
  } else {
    const storage = inventory(state);
    if (!order.lines[0].work.length && order.lines[0].queued && components[order.type].units > storage.limit - storage.used - storage.booked) {
      return 'Waiting for component storage';
    }
  }
  return order.lines.some(line => line.work.length) ? 'Fabricating' : 'In queue';
}

export function orderForecast(state, order, allocations = factoryAllocations(state)) {
  const status = orderStatus(state, order);
  const assembly = vehicles[order.type]?.assembly;
  if (order.endsAt !== undefined) return { status, days: (order.endsAt - state.minutes) / day, facility: assembly.facility };
  if (order.status === 'cancelled') return { status };
  if (status === 'Waiting for component storage') return { status, facility: 'warehouse' };
  const assemblyDays = assembly ? assembly.days * efficiency(state, assembly.facility) : 0;
  if (status === 'Waiting for assembly bay or fleet storage') {
    return fleetOccupied(state) >= fleetCapacity(state)
      ? { status: 'Waiting for a fleet position', facility: 'hif' }
      : { status: 'Waiting for an assembly bay', facility: assembly.facility };
  }
  if (status === 'Parts in transit') {
    const seconds = Math.max(...state.transports.filter(move => move.orderId === order.id).map(move => move.duration - move.elapsed));
    return { status, panel: 'inventory', seconds, assemblyDays };
  }
  const workloads = new Map();
  for (const line of order.lines) {
    const { facility, days } = components[line.type];
    const remaining = line.work.reduce((sum, work) => sum + work / day, 0);
    workloads.set(facility, (workloads.get(facility) ?? 0) + line.queued * (line.bayDays ?? order.bayDays ?? days) + remaining);
  }
  const estimates = allocations.filter(job => job.order === order).map(job => ({
    facility: job.facility, days: workloads.get(job.facility) / job.rate + assemblyDays,
  }));
  const estimate = estimates.sort((a, b) => b.days - a.days)[0];
  if (order.kind !== 'rocket' && estimate) {
    const storage = inventory(state);
    if (storageUnits(order.type, order.lines[0].queued) > storage.limit - storage.used - storage.booked) {
      return { status, facility: estimate.facility, note: 'More storage will be needed to finish this order.' };
    }
  }
  return { status, fabrication: Boolean(estimate), ...estimate };
}

export function orderProgress(state, order) {
  if (order.endsAt !== undefined) {
    const length = order.endsAt - (order.assemblyStartedAt ?? order.endsAt - vehicles[order.type].assembly.days * day);
    return Math.max(0, 1 - (order.endsAt - state.minutes) / length);
  }
  const rocket = order.kind === 'rocket';
  const total = order.lines.reduce((sum, line) => sum + line.total, 0);
  const done = order.lines.reduce((sum, line) => sum + (rocket ? line.delivered : line.done), 0);
  const working = order.lines.reduce((sum, line) => sum + line.work.reduce((progress, work) =>
    progress + Math.max(0, 1 - work / ((line.bayDays ?? order.bayDays ?? components[line.type].days) * day)), 0), 0);
  const moving = state.transports.filter(move => move.orderId === order.id).reduce((sum, move) =>
    sum + move.items.reduce((quantity, item) => quantity + item.count, 0), 0);
  return total ? Math.min(1, (done + working + moving) / total) : 0;
}
