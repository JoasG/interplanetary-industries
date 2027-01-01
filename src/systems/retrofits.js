import { generations } from '../data/research.js';
import { day, scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';
import { installedParts, storedPart } from './hardware.js';
import { vehicleProfile, vehicleReliability } from './reliability.js';
import { componentTerms, latestQualified, payloadCapacity, standardSystems } from './revisions.js';

function retrofitSize(before, after, startingReliability, performanceLimit = .10) {
  const size = Math.max(0, Math.min(1, (after.reliability - before.reliability) / Math.max(.001, 1 - startingReliability)),
    Math.min(1, (after.performance - before.performance) / performanceLimit));
  return { cost: .06 + .30 * size, work: .12 + .45 * size };
}

export function retrofitQuote(state, kind, id) {
  const vehicle = kind === 'vehicle' ? state.fleet.find(item => item.id === id) : undefined;
  const part = kind === 'part' ? state.prototypes.find(item => item.id === id) : undefined;
  if (kind === 'vehicle' ? !vehicle || !['assembled', 'ready'].includes(vehicle.status) || vehicle.contractId ||
      (vehicle.readyAt ?? 0) > state.minutes : !part || !storedPart(part)) return { reason: 'Hardware is committed or unavailable.' };
  const parts = vehicle ? installedParts(state, vehicle) : [part];
  const changes = [];
  let cost = 0, workload = 0;
  for (const hardware of parts) {
    const { component } = hardware;
    const before = componentTerms(state, component, hardware.revision);
    const after = componentTerms(state, component);
    if (!after.revision || after.revision <= before.revision ||
        after.reliability <= before.reliability && after.performance <= before.performance) continue;
    const size = retrofitSize(before, after, componentTerms(state, component, 1).reliability);
    cost += after.unitCost * size.cost;
    workload += after.bayDays * size.work;
    changes.push({ id: hardware.id, revision: after.revision });
  }
  let integration;
  if (vehicle) {
    const latest = latestQualified(state, generations[vehicle.type].integration)?.number;
    const before = standardSystems(state, vehicle.type, vehicle.revision);
    const after = standardSystems(state, vehicle.type, latest);
    if (latest > vehicle.revision && Object.keys(before).some(key => after[key] > before[key])) {
      integration = latest;
      cost += vehicles[vehicle.type].assembly.cost * .12;
      workload += vehicles[vehicle.type].assembly.days * .15;
    }
  }
  if (!changes.length && !integration) return { reason: 'No applicable reliability or performance upgrade.' };

  cost = Math.round(cost);
  const updated = parts.map(item => ({ ...item, revision: changes.find(change => change.id === item.id)?.revision ?? item.revision }));
  const facility = vehicle ? 'assembly' : components[part.component].facility;
  const active = state.retrofits.filter(job => job.facility === facility);
  const assemblyEnds = state.orders.filter(order => order.endsAt !== undefined).map(order => order.endsAt)
    .concat(active.filter(job => job.endsAt !== undefined).map(job => job.endsAt));
  const delay = vehicle && assemblyEnds.length >= capacity(state, facility) ? (Math.min(...assemblyEnds) - state.minutes) / day : 0;
  const days = delay + workload * efficiency(state, facility) * (vehicle ? 1 : (1 + active.length +
    state.orders.filter(order => order.lines.some(line => components[line.type].facility === facility && line.work.length)).length) /
    capacity(state, facility));
  return { changes, integration, cost, workload, facility, days, reason: canAfford(state, cost) ? '' : 'Insufficient capital.',
    beforeReliability: vehicle ? vehicleReliability(vehicleProfile(state, vehicle, parts)) : componentTerms(state, part.component, part.revision).reliability,
    afterReliability: vehicle ? vehicleReliability(vehicleProfile(state, { ...vehicle, legacyProfile: false, revision: integration ?? vehicle.revision }, updated)) :
      componentTerms(state, part.component, updated[0].revision).reliability,
    beforePerformance: vehicle ? payloadCapacity(state, vehicle.type, parts) : componentTerms(state, part.component, part.revision).performance,
    afterPerformance: vehicle ? payloadCapacity(state, vehicle.type, updated) : componentTerms(state, part.component, updated[0].revision).performance,
  };
}

export function startRetrofit(state, kind, id) {
  const quote = retrofitQuote(state, kind, id);
  if (quote.reason) return quote.reason;
  const { changes, integration, cost, workload, facility } = quote;
  const job = { id: state.nextId++, target: id, kind, facility, priority: 'normal', changes, workload,
    ...(integration ? { integration } : {}), lines: [] };
  if (kind === 'part') {
    const part = state.prototypes.find(item => item.id === id);
    part.retrofitId = job.id;
    job.lines.push({ type: part.component, work: [workload * day] });
  } else {
    const vehicle = state.fleet.find(item => item.id === id);
    if (vehicle.status === 'ready') state.transports.push({ id: state.nextId++, vehicleId: vehicle.id, vehicleType: vehicle.type,
      retrofitId: job.id, from: 'hif', to: 'assembly', elapsed: 0, duration: scenario.transportSeconds.vehicle });
    vehicle.status = 'retrofit';
  }
  state.retrofits.push(job);
  post(state, 'Retrofit #' + job.id + ' · latest revisions', -cost);
  return '';
}

export function completeRetrofits(state) {
  state.retrofits = state.retrofits.filter(job => {
    const ready = job.kind === 'part' ? job.lines[0].work[0] <= .00001 : job.endsAt <= state.minutes;
    if (!ready) return true;
    for (const change of job.changes) {
      const vehicle = job.kind === 'vehicle' ? state.fleet.find(item => item.id === job.target) : undefined;
      const actual = vehicle?.parts.find(item => item.id === change.id);
      const stored = state.prototypes.find(item => item.id === change.id);
      for (const part of [actual, stored].filter(Boolean)) {
        part.manufacturedRevision ??= part.revision;
        part.revision = change.revision;
        delete part.retrofitId;
      }
    }
    if (job.kind === 'vehicle') {
      const vehicle = state.fleet.find(item => item.id === job.target);
      vehicle.revision = job.integration ?? vehicle.revision;
      vehicle.status = 'assembled';
      delete vehicle.profile;
      delete vehicle.legacyProfile;
    }
    return false;
  });
}

export function startAssemblyRetrofits(state, assemblyOrders) {
  const running = state.retrofits.filter(job => job.endsAt !== undefined).length;
  let free = capacity(state, 'assembly') - assemblyOrders - running;
  for (const job of state.retrofits) {
    if (free <= 0) break;
    if (job.kind !== 'vehicle' || job.endsAt !== undefined || state.transports.some(move => move.retrofitId === job.id)) continue;
    job.endsAt = state.minutes + day * job.workload * efficiency(state, 'assembly');
    free--;
  }
  return capacity(state, 'assembly') - assemblyOrders - free;
}
