import { components, day, scenario, vehicles } from '../data/scenario.js';
import { facilities } from '../data/facilities.js';
import { availableVehicles } from './contracts.js';
import { post } from './economy.js';

const total = (items, value) => items.reduce((sum, item) => sum + value(item), 0);
const amount = (type, count) => components[type].units * count;
const content = items => total(items, item => amount(item.type, item.count));

export function capacity(state, facility) {
  return facilities[facility].capacity + total(state.expansions, site =>
    site.parentId === facility ? facilities[facility].upgrade.gain : 0);
}

export function inventory(state) {
  const available = {}, reserved = {};
  let roomBooked = 0;
  for (const [type, locations] of Object.entries(state.stock)) available[type] = total(Object.values(locations), n => n);
  for (const move of state.transports) for (const { type, count } of move.items ?? []) {
    reserved[type] = (reserved[type] ?? 0) + count;
  }
  for (const order of state.orders) for (const line of order.lines) {
    const unfinished = line.ends.length + (order.kind === 'rocket' && order.kit ? line.queued : 0);
    roomBooked += amount(line.type, unfinished);
    reserved[line.type] = (reserved[line.type] ?? 0) + line.delivered + unfinished;
  }
  const stored = total(Object.keys(components), type => amount(type, (available[type] ?? 0) + (reserved[type] ?? 0)));
  return { available, reserved, used: stored - roomBooked, booked: roomBooked, limit: capacity(state, 'warehouse') * scenario.storagePerBay };
}

export function stockAdd(state, type, location, count) {
  const locations = state.stock[type] ??= {};
  locations[location] = (locations[location] ?? 0) + count;
}

function dispatch(state, order, from, items) {
  if (from === 'assembly') {
    for (const { type, count } of items) order.lines.find(line => line.type === type).delivered += count;
    return;
  }
  state.transports.push({
    id: state.nextId++, orderId: order.id, from, to: 'assembly', items,
    elapsed: 0, duration: scenario.transportSeconds[from],
  });
}

export function rocketQuote(state, type) {
  const vehicle = Object.hasOwn(vehicles, type) ? vehicles[type] : null;
  if (!vehicle || !availableVehicles(state).includes(vehicle)) return { reason: 'Vehicle technology is unavailable.' };
  const { available } = inventory(state);
  const lines = Object.entries(vehicle.recipe).map(([component, count]) => {
    const stock = Math.min(count, available[component] ?? 0);
    return { type: component, count, stock, cost: components[component].cost * (count - stock) };
  });
  const cost = vehicle.assembly.cost + total(lines, line => line.cost);
  return { cost, lines, reason: cost > state.cash ? 'Insufficient capital.' : '' };
}

function newLine(type, total, queued) {
  return { type, total, queued, ends: [], delivered: 0, done: 0 };
}

export function orderRocket(state, type) {
  const quote = rocketQuote(state, type);
  if (quote.reason) return quote.reason;
  const order = {
    id: state.nextId++, kind: 'rocket', type, status: 'queued', kit: false,
    lines: quote.lines.map(line => newLine(line.type, line.count, line.count - line.stock)),
  };
  state.orders.push(order);
  const byOrigin = new Map();
  for (const line of quote.lines) {
    let claim = line.stock;
    for (const [location, count] of Object.entries(state.stock[line.type] ?? {})) {
      const taken = Math.min(claim, count);
      if (!taken) continue;
      stockAdd(state, line.type, location, -taken);
      if (!byOrigin.has(location)) byOrigin.set(location, []);
      byOrigin.get(location).push({ type: line.type, count: taken });
      claim -= taken;
    }
  }
  for (const [from, items] of byOrigin) dispatch(state, order, from, items);
  post(state, `Order #${order.id} · ${vehicles[type].name}`, -quote.cost);
  return '';
}

export function orderComponent(state, type, count) {
  if (!Object.hasOwn(components, type) || !Number.isInteger(count) || count < 1 || count > scenario.maxComponentQuantity) {
    return `Enter a quantity from 1 to ${scenario.maxComponentQuantity}.`;
  }
  const component = components[type];
  const cost = component.cost * count;
  if (cost > state.cash) return 'Insufficient capital.';
  const id = state.nextId++;
  state.orders.push({ id, kind: 'component', type, status: 'queued', lines: [newLine(type, count, count)] });
  post(state, `Order #${id} · ${count} × ${component.name}`, -cost);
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

export function productionTime(state) {
  let next = Infinity;
  for (const order of state.orders) {
    if (order.endsAt !== undefined) next = Math.min(next, order.endsAt);
    for (const line of order.lines) for (const end of line.ends) next = Math.min(next, end);
  }
  return next;
}

function finishFabrication(state) {
  for (const order of state.orders) {
    const batches = new Map();
    for (const line of order.lines) {
      const finished = line.ends.filter(end => end <= state.minutes).length;
      if (!finished) continue;
      line.ends = line.ends.filter(end => end > state.minutes);
      line.done += finished;
      const { facility } = components[line.type];
      if (order.kind === 'rocket' && order.status !== 'cancelled') {
        if (!batches.has(facility)) batches.set(facility, []);
        batches.get(facility).push({ type: line.type, count: finished });
      } else {
        stockAdd(state, line.type, facility, finished);
      }
    }
    for (const [from, items] of batches) dispatch(state, order, from, items);
    if (order.kind === 'component' && order.lines[0].done === order.lines[0].total) order.status = 'complete';
    if (order.endsAt <= state.minutes) {
      state.fleet.push({ id: state.nextId++, type: order.type, status: 'assembled' });
      delete order.endsAt;
      order.status = 'complete';
    }
  }
}

export function settleTransport(state) {
  if (!state.transports.some(move => move.elapsed >= move.duration)) return;
  state.transports = state.transports.filter(move => {
    if (move.elapsed < move.duration) return true;
    if (move.vehicleId) {
      state.fleet.find(vehicle => vehicle.id === move.vehicleId).status = 'ready';
    } else {
      const order = state.orders.find(item => item.id === move.orderId);
      for (const { type, count } of move.items) {
        if (order.status === 'cancelled') stockAdd(state, type, 'assembly', count);
        else order.lines.find(line => line.type === type).delivered += count;
      }
    }
    return false;
  });
}

export function productionBottleneck(state, vehicle) {
  const load = { [vehicle.assembly.facility]: vehicle.assembly.days };
  for (const [type, count] of Object.entries(vehicle.recipe)) {
    const { facility, days } = components[type];
    load[facility] = (load[facility] ?? 0) + count * days;
  }
  return Object.entries(load).map(([facility, days]) => ({
    facility, days: days / capacity(state, facility),
  })).reduce((slowest, stage) => stage.days > slowest.days ? stage : slowest);
}

export function fleetCapacity(state) {
  return scenario.fleetSlots + capacity(state, 'hif') - facilities.hif.capacity;
}

export function settleProduction(state) {
  finishFabrication(state);
  const orders = state.orders.filter(order => order.status === 'queued' || order.status === 'producing');
  const rockets = orders.filter(order => order.kind === 'rocket');
  const active = state.orders.filter(order => order.endsAt !== undefined);
  const occupied = state.fleet.filter(vehicle => vehicle.status !== 'assigned').length + active.length;
  let slots = fleetCapacity(state) - occupied;
  const blockedAssembly = new Set();
  for (const order of rockets) {
    const { assembly } = vehicles[order.type];
    if (slots <= 0) break;
    if (blockedAssembly.has(assembly.facility)) continue;
    if (active.filter(item => vehicles[item.type].assembly.facility === assembly.facility).length >=
        capacity(state, assembly.facility) || !order.lines.every(line => line.delivered === line.total)) {
      blockedAssembly.add(assembly.facility);
      continue;
    }
    order.status = 'assembling';
    order.endsAt = state.minutes + day * assembly.days;
    for (const line of order.lines) line.delivered = 0;
    active.push(order);
    slots--;
  }

  const storage = inventory(state);
  let free = storage.limit - storage.used - storage.booked;
  for (const order of rockets) {
    if (order.kit || order.status !== 'queued') continue;
    const required = total(order.lines, line => amount(line.type, line.queued));
    if (required > free) break;
    free -= required;
    order.kit = true;
  }
  const bays = {}, storageBlocked = new Set();
  for (const component of Object.values(components)) bays[component.facility] ??= capacity(state, component.facility);
  for (const order of state.orders) for (const line of order.lines) bays[components[line.type].facility] -= line.ends.length;
  for (const order of orders) {
    if (order.kind === 'rocket' && !order.kit) continue;
    for (const line of order.lines) {
      const { facility, days, units } = components[line.type];
      while (line.queued && bays[facility] > 0) {
        if (order.kind === 'component') {
          if (units > free || storageBlocked.has(facility)) {
            storageBlocked.add(facility);
            break;
          }
          free -= units;
          order.status = 'producing';
        }
        bays[facility]--;
        line.queued--;
        line.ends.push(state.minutes + day * days);
      }
    }
  }

  let hif = capacity(state, 'hif') - state.fleet.filter(vehicle => ['ready', 'transport'].includes(vehicle.status)).length;
  for (const vehicle of state.fleet) {
    if (hif <= 0) break;
    if (vehicle.status !== 'assembled') continue;
    hif--;
    vehicle.status = 'transport';
    state.transports.push({
      id: state.nextId++, vehicleId: vehicle.id, from: 'assembly', to: 'hif',
      elapsed: 0, duration: scenario.transportSeconds.vehicle,
    });
  }
  state.orders = state.orders.filter(order => order.status !== 'complete' && (order.status !== 'cancelled' ||
    order.lines.some(line => line.ends.length) || state.transports.some(move => move.orderId === order.id)));
}

export function orderStatus(state, order) {
  if (order.status === 'legacy') return 'Legacy fabrication';
  if (order.status === 'cancelled') return 'Cancelled · retaining started work';
  if (order.status === 'assembling') return 'Final assembly';
  if (order.kind === 'rocket') {
    if (!order.kit) return 'Waiting for component storage';
    if (order.lines.every(line => line.delivered === line.total)) return 'Waiting for assembly bay or fleet storage';
    if (order.lines.every(line => !line.queued && !line.ends.length)) return 'Parts in transit';
  } else {
    const storage = inventory(state);
    if (order.lines[0].queued && components[order.type].units > storage.limit - storage.used - storage.booked) {
      return 'Waiting for component storage';
    }
  }
  return order.lines.some(line => line.ends.length) ? 'Fabricating' : 'In queue';
}
