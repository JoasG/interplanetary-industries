import { makeVehicle } from './vehicle-identity.js';
import { components, falcon } from '../data/vehicles.js';
import { requireDeveloperWorld } from './developer-options.js';
import { capacity } from './facilities.js';
import { inventory, stockAdd } from './inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied, settleTransport } from './logistics.js';
import { productionTime, settleProduction } from './production.js';

export function completeTestWork(state, production, transport) {
  requireDeveloperWorld(state);
  while ((production && productionTime(state) !== Infinity) || (transport && state.transports.length)) {
    if (production) for (const order of [...state.orders, ...state.retrofits]) {
      if (order.endsAt !== undefined) order.endsAt = state.minutes;
      for (const line of order.lines) line.work.fill(0);
    }
    if (transport) for (const move of state.transports) move.elapsed = move.duration;
    settleTransport(state);
    settleProduction(state);
  }
}

export function completeTestPrototypes(state) {
  requireDeveloperWorld(state);
  while (state.orders.some(order => order.kind === 'prototype' && order.lines.some(line => line.work.length))) {
    for (const order of state.orders.filter(item => item.kind === 'prototype')) {
      for (const line of order.lines) line.work.fill(0);
    }
    settleProduction(state);
  }
}

export function refillTestComponents(state) {
  requireDeveloperWorld(state);
  const { limit, used, booked } = inventory(state);
  let free = limit - used - booked;
  // Add a mix of parts in recipe proportions, including one-unit engines for any remainder.
  while (free > 0) {
    for (const [type, count] of Object.entries(falcon.recipe)) {
      const { facility, units } = components[type];
      const added = Math.min(count, Math.floor(free / units));
      if (!added) continue;
      stockAdd(state, type, facility, added);
      free -= added * units;
    }
  }
}

export function refillTestRockets(state, assignedSlots) {
  requireDeveloperWorld(state);
  let hif = capacity(state, 'hif') - integrationOccupied(state);
  const slots = fleetCapacity(state) - fleetOccupied(state) - assignedSlots;
  for (let slot = 0; slot < slots; slot++) {
    state.fleet.push(makeVehicle(state, falcon.id, hif-- > 0 ? 'ready' : 'assembled'));
  }
}
