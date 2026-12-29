import { day, scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { availableVehicles, fits } from './contracts.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';
import { inventory, stockAdd, storageUnits } from './inventory.js';
import { claimStock, fleetCapacity, fleetOccupied } from './logistics.js';
import { factoryAllocations, priorities } from './production.js';

export function rocketQuote(state, type) {
  const vehicle = Object.hasOwn(vehicles, type) ? vehicles[type] : null;
  if (!vehicle || !availableVehicles(state).includes(vehicle)) return { reason: 'Vehicle technology is unavailable.' };
  const { available } = inventory(state);
  const lines = Object.entries(vehicle.recipe).map(([component, count]) => {
    const stock = Math.min(count, available[component] ?? 0);
    return { type: component, count, stock, cost: components[component].cost * (count - stock) };
  });
  const cost = vehicle.assembly.cost + lines.reduce((sum, line) => sum + line.cost, 0);
  return { cost, lines, reason: !canAfford(state, cost) ? 'Insufficient capital.' : '' };
}

function newLine(type, total, queued) {
  return { type, total, queued, work: [], delivered: 0, done: 0 };
}

export function orderRocket(state, type, contractId) {
  const quote = rocketQuote(state, type);
  if (quote.reason) return quote.reason;
  if (contractId !== undefined && !state.contracts.some(contract => contract.id === contractId &&
      contract.status === 'accepted' && fits(vehicles[type], contract))) return 'This rocket does not fit an active contract.';
  if (contractId !== undefined && (state.orders.some(order => order.contractId === contractId && order.status !== 'cancelled') ||
      state.fleet.some(vehicle => vehicle.contractId === contractId))) return 'This contract already has a rocket or order.';
  const order = {
    priority: 'normal', ...(contractId === undefined ? {} : { contractId }),
    id: state.nextId++, kind: 'rocket', type, status: 'queued', kit: false,
    lines: quote.lines.map(line => newLine(line.type, line.count, line.count)),
  };
  state.orders.push(order);
  claimStock(state, order);
  post(state, `Order #${order.id} · ${vehicles[type].name}`, -quote.cost);
  return '';
}

export function componentQuote(state, type, count) {
  if (!Object.hasOwn(components, type) || !Number.isInteger(count) || count < 1 || count > scenario.maxComponentQuantity) {
    return { reason: `Enter a quantity from 1 to ${scenario.maxComponentQuantity}.` };
  }
  const component = components[type];
  const cost = component.cost * count;
  return { cost, days: component.days, reason: canAfford(state, cost) ? '' : 'Insufficient capital.' };
}

export function orderComponent(state, type, count) {
  const { cost, reason } = componentQuote(state, type, count);
  if (reason) return reason;
  const id = state.nextId++;
  state.orders.push({ id, priority: 'normal', kind: 'component', type, status: 'queued', lines: [newLine(type, count, count)] });
  post(state, `Order #${id} · ${count} × ${components[type].name}`, -cost);
  return '';
}

export function cancellationReason(order) {
  return order?.status === 'queued' || (order?.kind === 'component' && order?.status === 'producing') ?
    '' : 'This order can no longer be cancelled.';
}

export function cancelOrder(state, id) {
  const order = state.orders.find(item => item.id === id);
  const reason = cancellationReason(order);
  if (reason) return reason;
  let refund = order.kind === 'rocket' ? vehicles[order.type].assembly.cost : 0;
  for (const line of order.lines) {
    refund += line.queued * components[line.type].cost;
    if (line.delivered) stockAdd(state, line.type, 'assembly', line.delivered);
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
  return '';
}

export function productionBottleneck(state, vehicle) {
  const load = {};
  for (const [type, count] of Object.entries(vehicle.recipe)) {
    const { facility, days } = components[type];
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
    workloads.set(facility, (workloads.get(facility) ?? 0) + line.queued * days + remaining);
  }
  const estimates = allocations.filter(job => job.order === order).map(job => ({
    facility: job.facility, days: workloads.get(job.facility) / job.rate + assemblyDays,
  }));
  const estimate = estimates.sort((a, b) => b.days - a.days)[0];
  if (order.kind === 'component' && estimate) {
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
    progress + Math.max(0, 1 - work / (components[line.type].days * day)), 0), 0);
  const moving = state.transports.filter(move => move.orderId === order.id).reduce((sum, move) =>
    sum + move.items.reduce((quantity, item) => quantity + item.count, 0), 0);
  return total ? Math.min(1, (done + working + moving) / total) : 0;
}
