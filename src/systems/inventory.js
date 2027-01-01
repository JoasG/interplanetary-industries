import { scenario } from '../data/scenario.js';
import { components } from '../data/vehicles.js';
import { availableHardware } from './hardware.js';
import { capacity } from './facilities.js';

export const storageUnits = (type, count) => components[type].units * count;

export function inventory(state) {
  const available = {}, reserved = {};
  let roomBooked = 0;
  for (const [type, locations] of Object.entries(state.stock)) available[type] = Object.values(locations).reduce((sum, count) => sum + count, 0);
  for (const move of state.transports) {
    if (move.prototypeId || move.testId) continue;
    for (const { type, count } of move.items ?? []) reserved[type] = (reserved[type] ?? 0) + count;
  }
  for (const order of state.orders) for (const line of order.lines) {
    const unfinished = line.work.length + (order.kind === 'rocket' && order.kit ? line.queued : 0);
    roomBooked += storageUnits(line.type, unfinished);
    reserved[line.type] = (reserved[line.type] ?? 0) + line.delivered;
  }
  const stored = Object.keys(components).reduce((sum, type) =>
    sum + storageUnits(type, (available[type] ?? 0) + (reserved[type] ?? 0)), 0);
  let prototypeUnits = 0;
  let hardwareUnits = 0;
  for (const part of state.prototypes) {
    if (!['delivered', 'transport'].includes(part.status)) continue;
    if (part.orderId) prototypeUnits += storageUnits(part.component, 1);
    else hardwareUnits += storageUnits(part.component, 1);
  }
  for (const type of Object.keys(components)) {
    const count = availableHardware(state, type).length;
    if (count) available[type] = (available[type] ?? 0) + count;
  }
  return { available, reserved, prototypeUnits, used: stored + prototypeUnits + hardwareUnits, booked: roomBooked,
    limit: capacity(state, 'warehouse') * scenario.storagePerBay };
}

export function stockAdd(state, type, location, count) {
  const locations = state.stock[type] ??= {};
  locations[location] = (locations[location] ?? 0) + count;
}
