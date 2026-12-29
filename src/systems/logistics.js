import { facilities } from '../data/facilities.js';
import { scenario } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { capacity } from './facilities.js';
import { stockAdd } from './inventory.js';

export function fleetOccupied(state) {
  return state.fleet.filter(vehicle => vehicle.status !== 'assigned').length +
    state.orders.filter(order => order.endsAt !== undefined).length;
}

export function fleetCapacity(state) {
  return scenario.fleetSlots + capacity(state, 'hif') - facilities.hif.capacity;
}

export function integrationOccupied(state, exceptMission) {
  return state.fleet.filter(vehicle => ['ready', 'transport'].includes(vehicle.status)).length +
    state.missions.filter(mission => mission !== exceptMission && mission.status === 'preparing').length;
}

export function dispatchParts(state, order, from, items) {
  if (from === 'assembly') {
    for (const { type, count } of items) order.lines.find(line => line.type === type).delivered += count;
    return;
  }
  state.transports.push({
    id: state.nextId++, orderId: order.id, from, to: 'assembly', items,
    elapsed: 0, duration: scenario.transportSeconds[from],
  });
}

export function claimStock(state, order) {
  const byOrigin = new Map();
  let credit = 0;
  for (const line of order.lines) {
    if (!line.queued) continue;
    for (const [location, count] of Object.entries(state.stock[line.type] ?? {})) {
      const taken = Math.min(line.queued, count);
      if (!taken) continue;
      stockAdd(state, line.type, location, -taken);
      if (!byOrigin.has(location)) byOrigin.set(location, []);
      byOrigin.get(location).push({ type: line.type, count: taken });
      line.queued -= taken;
      credit += taken * components[line.type].cost;
    }
  }
  for (const [from, items] of byOrigin) dispatchParts(state, order, from, items);
  return credit;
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

export function dispatchReadyVehicles(state) {
  let free = capacity(state, 'hif') - integrationOccupied(state);
  for (const vehicle of state.fleet) {
    if (free <= 0) break;
    if (vehicle.status !== 'assembled') continue;
    free--;
    vehicle.status = 'transport';
    state.transports.push({
      id: state.nextId++, vehicleId: vehicle.id, from: 'assembly', to: 'hif',
      elapsed: 0, duration: scenario.transportSeconds.vehicle,
    });
  }
}
