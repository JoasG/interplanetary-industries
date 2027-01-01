import { makeVehicle } from './vehicle-identity.js';
import { day } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { completeRetrofits, startAssemblyRetrofits } from './retrofits.js';
import { makePart } from './hardware.js';
import { componentTerms } from './revisions.js';
import { post } from './economy.js';
import { capacity } from './facilities.js';
import { inventory, stockAdd, storageUnits } from './inventory.js';
import { allocatePart, claimStock, dispatchParts, dispatchPrototype, dispatchReadyVehicles, fleetCapacity, fleetOccupied } from './logistics.js';

export const priorities = { low: 1, normal: 2, high: 4 };
const weight = order => priorities[order.priority];
export function weightedJobs(jobs) {
  const totalWeight = jobs.reduce((sum, job) => sum + weight(job), 0);
  return jobs.map(job => [job, weight(job) / totalWeight]);
}

const byPriority = (a, b) => weight(b) - weight(a) || a.id - b.id;

export function factoryAllocations(state) {
  const groups = new Map();
  for (const order of [...state.orders, ...state.retrofits]) for (const line of order.lines) {
    if (!line.work.length) continue;
    const { facility } = components[line.type];
    if (!groups.has(facility)) groups.set(facility, new Map());
    const jobs = groups.get(facility);
    if (!jobs.has(order)) jobs.set(order, []);
    jobs.get(order).push(line);
  }
  return [...groups].flatMap(([facility, jobs]) => {
    const throughput = capacity(state, facility) / efficiency(state, facility);
    return weightedJobs([...jobs.keys()]).map(([order, share]) => {
      const lines = jobs.get(order);
      return { order, lines, facility, share, rate: throughput * share,
        units: lines.reduce((sum, line) => sum + line.work.length, 0) };
    });
  });
}

export function advanceFabrication(allocations, minutes) {
  for (const { lines, rate, units } of allocations) {
    for (const line of lines) line.work = line.work.map(remaining => Math.max(0, remaining - minutes * rate / units));
  }
}

export function productionTime(state, allocations = factoryAllocations(state)) {
  let next = Infinity;
  for (const order of [...state.orders, ...state.retrofits]) next = Math.min(next, order.endsAt ?? Infinity);
  for (const { lines, rate, units } of allocations) {
    const remaining = Math.min(...lines.flatMap(line => line.work));
    next = Math.min(next, state.minutes + remaining * units / rate);
  }
  return next;
}

function finishFabrication(state) {
  for (const order of state.orders) {
    const batches = new Map();
    for (const line of order.lines) {
      const finished = line.work.filter(remaining => remaining <= .00001).length;
      if (!finished) continue;
      line.work = line.work.filter(remaining => remaining > .00001);
      line.done += finished;
      const { facility } = components[line.type];
      if (order.kind === 'rocket' && order.status !== 'cancelled') {
        if (!batches.has(facility)) batches.set(facility, []);
        const partIds = Array.from({ length: finished }, () => {
          const part = makePart(state, line.type, componentTerms(state, line.type, line.revision ?? 1), facility);
          allocatePart(order, part);
          return part.id;
        });
        batches.get(facility).push({ type: line.type, count: finished, partIds });
      } else if (order.kind === 'prototype') {
        for (let i = 0; i < finished; i++) dispatchPrototype(state, order, facility);
      } else {
        if (line.revision) {
          for (let i = 0; i < finished; i++) makePart(state, line.type, componentTerms(state, line.type, line.revision), facility);
        } else stockAdd(state, line.type, facility, finished);
      }
    }
    for (const [from, items] of batches) dispatchParts(state, order, from, items);
    if (order.kind !== 'rocket' && order.lines[0].done === order.lines[0].total) order.status = 'complete';
    if (order.endsAt <= state.minutes) {
      const contractId = order.contractId !== undefined &&
        state.contracts.some(item => item.id === order.contractId && item.status === 'accepted') &&
        !state.fleet.some(item => item.contractId === order.contractId) ? order.contractId : undefined;
      state.fleet.push({ ...makeVehicle(state, order.type, 'assembled', order.revision, order.parts, order.lines), orderId: order.id,
        ...(contractId === undefined ? {} : { contractId }) });
      delete order.endsAt;
      order.status = 'complete';
    }
  }
}

export function settleProduction(state) {
  finishFabrication(state);
  completeRetrofits(state);
  const orders = state.orders.filter(order => order.status === 'queued' || order.status === 'producing');
  orders.sort(byPriority);
  const rockets = orders.filter(order => order.kind === 'rocket');
  for (const order of rockets.filter(order => order.status !== 'assembling')) {
    const credit = claimStock(state, order);
    if (credit) post(state, `Order #${order.id} · stock reuse credit`, credit);
  }
  const active = state.orders.filter(order => order.endsAt !== undefined);
  const retrofitSlots = startAssemblyRetrofits(state, active.length);
  let slots = fleetCapacity(state) - fleetOccupied(state);
  for (const order of rockets) {
    const { assembly } = vehicles[order.type];
    if (slots <= 0) break;
    if (active.filter(item => vehicles[item.type].assembly.facility === assembly.facility).length >=
        capacity(state, assembly.facility) - retrofitSlots || !order.lines.every(line => line.delivered === line.total)) continue;
    order.status = 'assembling';
    order.assemblyStartedAt = state.minutes;
    order.endsAt = state.minutes + day * assembly.days * efficiency(state, assembly.facility);
    for (const line of order.lines) line.delivered = 0;
    active.push(order);
    slots--;
  }

  const storage = inventory(state);
  let free = storage.limit - storage.used - storage.booked;
  for (const order of rockets) {
    if (order.kit || order.status !== 'queued') continue;
    const required = order.lines.reduce((sum, line) => sum + storageUnits(line.type, line.queued), 0);
    if (required > free) continue;
    free -= required;
    order.kit = true;
  }
  for (const order of orders) {
    if (order.status === 'assembling' || (order.kind === 'rocket' && !order.kit)) continue;
    const running = new Set(order.lines.filter(line => line.work.length).map(line => components[line.type].facility));
    for (const line of order.lines) {
      const { facility, days, units } = components[line.type];
      if (!line.queued || running.has(facility)) continue;
      if (order.kind !== 'rocket') {
        if (units > free) continue;
        free -= units;
        order.status = 'producing';
      }
      running.add(facility);
      line.queued--;
      line.work.push(day * (line.bayDays ?? order.bayDays ?? days));
    }
  }

  dispatchReadyVehicles(state);
  state.orders = state.orders.filter(order => order.status !== 'complete' && (order.status !== 'cancelled' ||
    order.lines.some(line => line.work.length) || state.transports.some(move => move.orderId === order.id)));
}
