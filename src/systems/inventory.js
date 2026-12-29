import { scenario } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { capacity } from './facilities.js';

export const storageUnits = (type, count) => components[type].units * count;

export function inventory(state) {
  const available = {}, reserved = {};
  let roomBooked = 0;
  for (const [type, locations] of Object.entries(state.stock)) available[type] = Object.values(locations).reduce((sum, count) => sum + count, 0);
  for (const move of state.transports) for (const { type, count } of move.items ?? []) {
    reserved[type] = (reserved[type] ?? 0) + count;
  }
  for (const order of state.orders) for (const line of order.lines) {
    const unfinished = line.work.length + (order.kind === 'rocket' && order.kit ? line.queued : 0);
    roomBooked += storageUnits(line.type, unfinished);
    reserved[line.type] = (reserved[line.type] ?? 0) + line.delivered;
  }
  const stored = Object.keys(components).reduce((sum, type) =>
    sum + storageUnits(type, (available[type] ?? 0) + (reserved[type] ?? 0)), 0);
  return { available, reserved, used: stored, booked: roomBooked, limit: capacity(state, 'warehouse') * scenario.storagePerBay };
}

export function stockAdd(state, type, location, count) {
  const locations = state.stock[type] ??= {};
  locations[location] = (locations[location] ?? 0) + count;
}
