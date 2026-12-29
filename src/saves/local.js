import { sequenceSeconds } from '../data/flight.js';
import { scenario } from '../data/scenario.js';
import { efficiencyUpgrades } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { migrateLegacy } from './legacy.js';
import { capacity } from '../systems/facilities.js';
import { inventory } from '../systems/inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied } from '../systems/logistics.js';
import { fuelCapacity, launchPads, missionPending } from '../systems/missions.js';
import { priorities } from '../systems/production.js';
import { expansionRecord, restoreExpansions } from '../worlds/expansion.js';

export const saveKey = 'interplanetary-industries.save';
export const testSaveKey = saveKey + '.developer';
const version = 5;
const maxFileSize = 4 * 1024 * 1024;
const number = value => Number.isFinite(value) && value >= 0;
const count = value => Number.isSafeInteger(value) && value >= 0;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const label = value => typeof value === 'string' && value.length <= 160;
const component = type => Object.hasOwn(components, type);
const vehicle = type => Object.hasOwn(vehicles, type);
const place = type => ['engine', 'structures', 'assembly'].includes(type);

function validState(state) {
  if (!record(state) || !number(state.minutes) || state.minutes > 10_000_000_000 ||
      !Number.isSafeInteger(state.cash) || !count(state.rng) || state.rng > 0xffffffff ||
      !count(state.nextId) || !scenario.timeSpeeds.includes(state.speed) ||
      !record(state.stock) || !['technologies', 'expansions', 'offers', 'contracts', 'fleet',
        'orders', 'transports', 'missions', 'ledger'].every(key => Array.isArray(state[key]))) return false;
  if (!record(state.efficiencies) || !Object.entries(state.efficiencies).every(([id, n]) =>
      Object.hasOwn(efficiencyUpgrades, id) && count(n) && n <= efficiencyUpgrades[id].length) ||
      !record(state.padReady) || !Object.entries(state.padReady).every(([id, time]) => launchPads(state).includes(id) && number(time)) ||
      !Array.isArray(state.fuelReady) || state.fuelReady.length > fuelCapacity(state) || !state.fuelReady.every(number)) return false;
  const { offers, contracts, fleet, orders, transports, missions, ledger, minutes } = state;
  const objects = [...offers, ...contracts, ...fleet, ...orders, ...transports, ...missions];
  if (!objects.every(item => record(item) && count(item.id) && item.id > 0 && item.id < state.nextId) ||
      new Set(objects.map(item => item.id)).size !== objects.length) return false;
  if (!state.technologies.length || !state.technologies.every(label)) return false;
  if (!Object.entries(state.stock).every(([type, locations]) => component(type) && record(locations) &&
      Object.entries(locations).every(([location, quantity]) => place(location) && count(quantity)))) return false;
  if (offers.length !== scenario.offerCount || ![...offers, ...contracts].every(item =>
    [item.client, item.name, item.orbit].every(label) && count(item.year) && count(item.massKg) && count(item.award))) return false;
  if (!offers.every(item => number(item.expires) && number(item.window)) ||
      !contracts.every(item => ['accepted', 'assigned', 'expired', 'delivered'].includes(item.status) &&
        number(item.deadline) && count(item.deposit) && item.deposit <= item.award)) return false;
  const optionalContract = item => item.contractId === undefined || contracts.some(contract => contract.id === item.contractId);
  const reservations = fleet.map(item => item.contractId).filter(id => id !== undefined);
  if (new Set(reservations).size !== reservations.length) return false;
  if (!fleet.every(item => vehicle(item.type) && optionalContract(item) && ['assembled', 'transport', 'ready', 'assigned'].includes(item.status))) return false;
  if (!orders.every(item => ['component', 'rocket'].includes(item.kind) &&
      Object.hasOwn(priorities, item.priority) && optionalContract(item) &&
      (item.kind === 'component' ? component(item.type) : vehicle(item.type)) &&
      ['queued', 'producing', 'assembling', 'legacy', 'cancelled'].includes(item.status) &&
      (['assembling', 'legacy'].includes(item.status) ? number(item.endsAt) && item.endsAt >= minutes : item.endsAt === undefined) &&
      Array.isArray(item.lines) && item.lines.every(line => record(line) && component(line.type) &&
        [line.queued, line.delivered, line.done, line.total].every(count) && Array.isArray(line.work) &&
        line.work.every(number) &&
        line.queued + line.work.length + line.done <= line.total && line.delivered <= line.total))) return false;
  if (!transports.every(move => number(move.elapsed) && number(move.duration) && move.elapsed < move.duration &&
    (move.vehicleId ? move.from === 'assembly' && move.to === 'hif' &&
      fleet.some(item => item.id === move.vehicleId && item.status === 'transport') :
      ['engine', 'structures'].includes(move.from) && move.to === 'assembly' &&
      orders.some(order => order.kind === 'rocket' && order.id === move.orderId &&
        Array.isArray(move.items) && move.items.length && move.items.every(item => record(item) && component(item.type) &&
          count(item.count) && item.count > 0 && order.lines.some(line => line.type === item.type)))))) return false;
  if (!missions.every(mission => vehicle(mission.type) && count(mission.vehicleId) && number(mission.startedAt) &&
      launchPads(state).includes(mission.padId) && mission.startedAt <= minutes && number(mission.elapsed) && mission.elapsed <= sequenceSeconds &&
      (missionPending(mission) ? mission.elapsed < sequenceSeconds &&
        (mission.status === 'preparing' ? mission.elapsed === 0 && number(mission.prepareUntil) && mission.prepareUntil >= minutes :
          mission.prepareUntil === undefined || number(mission.prepareUntil) && mission.prepareUntil <= minutes) &&
        fleet.some(item => item.id === mission.vehicleId && item.status === 'assigned') &&
        contracts.some(item => item.id === mission.contractId && item.status === 'assigned') :
        mission.status === 'complete' && mission.elapsed === sequenceSeconds && number(mission.completedAt) &&
        mission.completedAt <= minutes && contracts.some(item => item.id === mission.contractId && item.status === 'delivered')))) return false;
  const active = missions.filter(missionPending);
  if (new Set(active.map(item => item.padId)).size !== active.length ||
      new Set(active.map(item => item.vehicleId)).size !== active.length ||
      new Set(active.map(item => item.contractId)).size !== active.length ||
      integrationOccupied(state) > capacity(state, 'hif') ||
      fleet.filter(item => item.status === 'assigned').length !== active.length ||
      contracts.filter(item => item.status === 'assigned').length !== active.length ||
      !fleet.filter(item => item.status === 'transport').every(item =>
        transports.filter(move => move.vehicleId === item.id).length === 1)) return false;
  const storage = inventory(state);
  return storage.used + storage.booked <= storage.limit &&
    fleetOccupied(state) <= fleetCapacity(state) &&
    ledger.every(item => record(item) && number(item.minutes) && item.minutes <= minutes &&
      label(item.label) && Number.isSafeInteger(item.amount));
}

export function encodeSave(state) {
  if (!validState(state)) throw new Error('Current game state cannot be saved.');
  return JSON.stringify({ version, state: { ...state, expansions: state.expansions.map(expansionRecord) } });
}

function migrateOperations(state) {
  state.efficiencies = {};
  state.padReady = {};
  state.fuelReady = [];
  if (!Array.isArray(state.orders) || !Array.isArray(state.missions)) return;
  for (const order of state.orders) {
    if (!record(order) || !Array.isArray(order.lines)) continue;
    order.priority = 'normal';
    for (const line of order.lines) {
      if (!record(line) || !Array.isArray(line.ends)) continue;
      line.work = line.ends.map(end => number(end) && end >= state.minutes ? end - state.minutes : null);
      delete line.ends;
    }
  }
  for (const mission of state.missions) if (record(mission)) mission.padId = 'pad1';
}

export function decodeSave(text) {
  if (typeof text !== 'string' || text.length > maxFileSize) throw new Error('Save file is too large.');
  let snapshot;
  try {
    snapshot = JSON.parse(text);
  } catch {
    throw new Error('Save file is not valid JSON.');
  }
  if (![1, 2, 3, 4, version].includes(snapshot?.version)) throw new Error('This save version is unsupported.');
  const state = snapshot.version >= 4 ? snapshot.state : migrateLegacy(snapshot.state, snapshot.version);
  if (!record(state)) throw new Error('Save data is incomplete or invalid.');
  state.expansions = snapshot.version >= 3 ? restoreExpansions(state.expansions) : [];
  if (snapshot.version < 5) migrateOperations(state);
  if (!state.expansions || !validState(state)) throw new Error('Save data is incomplete or invalid.');
  return state;
}

export function localSaves(storage, key = saveKey) {
  const checkpointKey = key + '.checkpoint';
  return {
    async load() {
      const current = storage.getItem(key) ?? storage.getItem(checkpointKey);
      return current === null ? null : decodeSave(current);
    },
    async save(state) {
      storage.setItem(key, encodeSave(state));
    },
    async reset(state) {
      storage.setItem(key, encodeSave(state));
      storage.removeItem(checkpointKey);
    },
  };
}

export function saveFiles() {
  return {
    export: encodeSave,
    async import(file) {
      if (file.size > maxFileSize) throw new Error('Save file is too large.');
      return decodeSave(await file.text());
    },
  };
}
