import { availableHardware, makePart, testStandFor } from './hardware.js';
import { componentTerms } from './revisions.js';
import { facilities } from '../data/facilities.js';
import { scenario } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { capacity } from './facilities.js';
import { stockAdd } from './inventory.js';

export function fleetOccupied(state) {
  return state.fleet.filter(vehicle => vehicle.status !== 'assigned').length +
    state.missions.filter(mission => mission.status !== 'complete' && !mission.flight && !mission.legacyAttempt).length +
    state.orders.filter(order => order.endsAt !== undefined).length;
}

export function fleetCapacity(state) {
  return scenario.fleetSlots + capacity(state, 'hif') - facilities.hif.capacity;
}

export function integrationOccupied(state, exceptMission) {
  return state.fleet.filter(vehicle => ['ready', 'transport'].includes(vehicle.status)).length +
    state.missions.filter(mission => mission !== exceptMission && mission.status !== 'complete' && !mission.flight &&
      (!mission.legacyAttempt || mission.status === 'preparing')).length;
}

export function dispatchParts(state, order, from, items) {
  if (from === 'assembly') {
    for (const { type, count } of items) order.lines.find(line => line.type === type).delivered += count;
    return;
  }
  state.transports.push({
    id: state.nextId++, orderId: order.id, from, to: 'assembly', items,
    elapsed: 0, duration: scenario.transportSeconds[from] ?? scenario.transportSeconds.prototype,
  });
}

export function claimStock(state, order, initial = false) {
  const byOrigin = new Map();
  let credit = 0;
  for (const line of order.lines) {
    if (!line.queued) continue;
    const minPerformance = initial ? 0 : componentTerms(state, line.type, line.revision).performance;
    for (const part of availableHardware(state, line.type)) {
      if (componentTerms(state, line.type, part.revision).performance < minPerformance) continue;
      if (!line.queued) break;
      allocatePart(order, part);
      if (!byOrigin.has(part.location)) byOrigin.set(part.location, []);
      byOrigin.get(part.location).push({ type: line.type, count: 1, partIds: [part.id] });
      line.queued--;
      credit += line.unitCost ?? components[line.type].cost;
    }
    for (const [location, count] of Object.entries(minPerformance ? {} : state.stock[line.type] ?? {})) {
      const taken = Math.min(line.queued, count);
      if (!taken) continue;
      stockAdd(state, line.type, location, -taken);
      if (!byOrigin.has(location)) byOrigin.set(location, []);
      const partIds = Array.from({ length: taken }, () => {
        const part = makePart(state, line.type, componentTerms(state, line.type, 1), location);
        allocatePart(order, part);
        return part.id;
      });
      byOrigin.get(location).push({ type: line.type, count: taken, partIds });
      line.queued -= taken;
      credit += taken * (line.unitCost ?? components[line.type].cost);
    }
  }
  for (const [from, items] of byOrigin) dispatchParts(state, order, from, items);
  return credit;
}

export function allocatePart(order, part) {
  part.status = 'allocated';
  part.assemblyOrder = order.id;
  (order.parts ??= []).push(part.id);
}

export function releasePart(order, part, location) {
  part.status = 'delivered';
  part.location = location;
  delete part.assemblyOrder;
  order.parts = order.parts.filter(id => id !== part.id);
}

export function dispatchPrototype(state, order, from) {
  const { technology, revision, type } = order;
  const prototype = {
    id: state.nextId++, technology, revision, component: type, orderId: order.id,
    condition: 1, unitCost: order.unitCost, location: null, status: 'transport', ...(order.validation ? { validation: true } : {}),
  };
  state.prototypes.push(prototype);
  state.transports.push({
    id: state.nextId++, prototypeId: prototype.id, from, to: testStandFor(technology),
    items: [{ type, count: 1 }], elapsed: 0, duration: scenario.transportSeconds.prototype,
  });
}

export function dispatchTestHardware(state, test) {
  const groups = new Map();
  for (const id of [test.partId, ...test.engineIds]) {
    const part = state.prototypes.find(item => item.id === id);
    if (part.location === test.stand) continue;
    if (!groups.has(part.location)) groups.set(part.location, []);
    groups.get(part.location).push(part);
  }
  for (const [from, parts] of groups) {
    const counts = new Map();
    for (const part of parts) counts.set(part.component, (counts.get(part.component) ?? 0) + 1);
    state.transports.push({
      id: state.nextId++, testId: test.id, partIds: parts.map(part => part.id), from, to: test.stand,
      items: [...counts].map(([type, count]) => ({ type, count })), elapsed: 0, duration: scenario.transportSeconds.prototype,
    });
  }
}

export function settleTransport(state) {
  if (!state.transports.some(move => move.elapsed >= move.duration)) return;
  state.transports = state.transports.filter(move => {
    if (move.elapsed < move.duration) return true;
    if (move.prototypeId) {
      const prototype = state.prototypes.find(item => item.id === move.prototypeId);
      prototype.location = move.to;
      prototype.status = 'delivered';
      prototype.deliveredAt = state.minutes;
    } else if (move.testId) {
      for (const id of move.partIds) state.prototypes.find(part => part.id === id).location = move.to;
    } else if (move.retrofitId) {
      // The retrofit can now use an assembly bay.
    } else if (move.vehicleId) {
      state.fleet.find(vehicle => vehicle.id === move.vehicleId).status = 'ready';
    } else {
      const order = state.orders.find(item => item.id === move.orderId);
      for (const { type, count, partIds } of move.items) {
        for (const id of partIds ?? []) {
          const part = state.prototypes.find(item => item.id === id);
          if (order.status === 'cancelled') releasePart(order, part, 'assembly');
          else part.location = 'assembly';
        }
        if (order.status === 'cancelled') { if (!partIds) stockAdd(state, type, 'assembly', count); }
        else order.lines.find(line => line.type === type).delivered += count;
      }
    }
    return false;
  });
}

export function dispatchReadyVehicles(state) {
  let free = capacity(state, 'hif') - integrationOccupied(state);
  for (const vehicle of state.fleet) {
    if (free <= 0) break;
    if (vehicle.status !== 'assembled') continue;
    free--;
    vehicle.status = 'transport';
    state.transports.push({
      id: state.nextId++, vehicleId: vehicle.id, vehicleType: vehicle.type, from: 'assembly', to: 'hif',
      elapsed: 0, duration: scenario.transportSeconds.vehicle,
    });
  }
}
