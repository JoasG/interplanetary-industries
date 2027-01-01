import { sequenceSeconds } from '../data/flight.js';
import { missionFailures } from '../systems/reliability.js';
import { migrateQualification, migrateDevelopmentHardware, migrateTesting, validTesting, validTestTransfer } from './testing.js';
import { scenario } from '../data/scenario.js';
import { efficiencyUpgrades } from '../data/upgrades.js';
import { components, vehicles } from '../data/vehicles.js';
import { migrateResearch, validPrototypeMove, validResearch, validVehicleSerials } from './research.js';
import { migrateDevelopment, validDevelopment } from './development.js';
import { migrateLegacy } from './legacy.js';
import { capacity } from '../systems/facilities.js';
import { inventory } from '../systems/inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied } from '../systems/logistics.js';
import { fuelCapacity, launchPads, missionDuration, missionPending } from '../systems/missions.js';
import { priorities } from '../systems/production.js';
import { expansionRecord, restoreExpansions } from '../worlds/expansion.js';

export const saveKey = 'interplanetary-industries.save';
export const testSaveKey = saveKey + '.developer';
const version = 10;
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
      !record(state.stock) || !['expansions', 'offers', 'contracts', 'fleet',
        'orders', 'transports', 'missions', 'ledger', 'prototypes', 'groundTests', 'development', 'retrofits'].every(key => Array.isArray(state[key]))) return false;
  if (!record(state.efficiencies) || !Object.entries(state.efficiencies).every(([id, n]) =>
      Object.hasOwn(efficiencyUpgrades, id) && count(n) && n <= efficiencyUpgrades[id].length) ||
      !record(state.padReady) || !Object.entries(state.padReady).every(([id, time]) => launchPads(state).includes(id) && number(time)) ||
      !Array.isArray(state.fuelReady) || state.fuelReady.length > fuelCapacity(state) || !state.fuelReady.every(number)) return false;
  const { offers, contracts, fleet, orders, transports, missions, ledger, minutes } = state;
  const historicalIds = new Set(state.prototypes.map(part => part?.id));
  const standalone = fleet.flatMap(vehicle => Array.isArray(vehicle?.parts) ? vehicle.parts.filter(part => !historicalIds.has(part?.id)) : []);
  const objects = [...standalone, ...offers, ...contracts, ...fleet, ...orders, ...transports, ...missions, ...state.prototypes, ...state.groundTests, ...state.development, ...state.retrofits];
  if (!objects.every(item => record(item) && count(item.id) && item.id > 0 && item.id < state.nextId) ||
      new Set(objects.map(item => item.id)).size !== objects.length) return false;
  if (!Object.entries(state.stock).every(([type, locations]) => component(type) && record(locations) &&
      Object.entries(locations).every(([location, quantity]) => place(location) && count(quantity)))) return false;
  if (offers.length !== scenario.offerCount || ![...offers, ...contracts].every(item =>
    [item.client, item.name, item.orbit].every(label) && count(item.year) && count(item.massKg) && count(item.award))) return false;
  if (!offers.every(item => number(item.expires) && number(item.window)) ||
      !contracts.every(item => ['accepted', 'assigned', 'expired', 'delivered', 'failed'].includes(item.status) &&
        number(item.deadline) && count(item.deposit) && item.deposit <= item.award)) return false;
  const optionalContract = item => item.contractId === undefined || contracts.some(contract => contract.id === item.contractId);
  const reservations = fleet.map(item => item.contractId).filter(id => id !== undefined);
  if (new Set(reservations).size !== reservations.length) return false;
  if (!fleet.every(item => vehicle(item.type) && optionalContract(item) && (item.readyAt === undefined || number(item.readyAt)) && ['assembled', 'transport', 'ready', 'assigned', 'retrofit'].includes(item.status))) return false;
  if (!orders.every(item => ['component', 'rocket', 'prototype'].includes(item.kind) &&
      Object.hasOwn(priorities, item.priority) && optionalContract(item) &&
      (item.kind === 'rocket' ? vehicle(item.type) : component(item.type)) &&
      ['queued', 'producing', 'assembling', 'legacy', 'cancelled'].includes(item.status) &&
      (['assembling', 'legacy'].includes(item.status) ? number(item.endsAt) && item.endsAt >= minutes : item.endsAt === undefined) &&
      Array.isArray(item.lines) && item.lines.every(line => record(line) && component(line.type) &&
        [line.queued, line.delivered, line.done, line.total].every(count) && Array.isArray(line.work) &&
        line.work.every(number) &&
        line.queued + line.work.length + line.done <= line.total && line.delivered <= line.total))) return false;
  if (!validResearch(state) || !validVehicleSerials(state) || !validDevelopment(state)) return false;
  if (!transports.every(move => number(move.elapsed) && number(move.duration) && move.elapsed < move.duration &&
    (move.prototypeId !== undefined ? validPrototypeMove(state, move) : move.testId !== undefined ? validTestTransfer(state, move) : move.retrofitId ? move.from === 'hif' && move.to === 'assembly' && fleet.some(vehicle => vehicle.id === move.vehicleId && vehicle.status === 'retrofit') &&
      state.retrofits.some(job => job.id === move.retrofitId && job.kind === 'vehicle' && job.target === move.vehicleId && job.endsAt === undefined) :
      move.vehicleId ? move.from === 'assembly' && move.to === 'hif' &&
      fleet.some(item => item.id === move.vehicleId && item.status === 'transport') :
      ['engine', 'structures', 'merlin_test', 'stage_test'].includes(move.from) && move.to === 'assembly' &&
      orders.some(order => order.kind === 'rocket' && order.id === move.orderId &&
        Array.isArray(move.items) && move.items.length && move.items.every(item => record(item) && component(item.type) &&
          count(item.count) && item.count > 0 && order.lines.some(line => line.type === item.type)))))) return false;
  const contractById = new Map(contracts.map(contract => [contract.id, contract]));
  if (!missions.every(mission => vehicle(mission.type) && count(mission.vehicleId) && number(mission.startedAt) &&
      ['success', 'abort', 'failure'].includes(mission.outcome) &&
      (mission.outcome === 'failure' ? Object.hasOwn(missionFailures, mission.cause) : mission.cause === undefined) &&
      launchPads(state).includes(mission.padId) && mission.startedAt <= minutes && number(mission.elapsed) && mission.elapsed <= sequenceSeconds &&
      optionalContract(mission) && (mission.testFlight === true ? mission.contractId === undefined : contractById.has(mission.contractId)) &&
      (missionPending(mission) ? mission.elapsed < missionDuration(mission) &&
        (mission.status === 'preparing' ? mission.elapsed === 0 && number(mission.prepareUntil) && mission.prepareUntil >= minutes :
          mission.prepareUntil === undefined || number(mission.prepareUntil) && mission.prepareUntil <= minutes) &&
        fleet.some(item => item.id === mission.vehicleId && item.status === 'assigned') &&
        (mission.testFlight || contractById.get(mission.contractId).status === 'assigned') :
        mission.status === 'complete' && mission.elapsed === missionDuration(mission) &&
        number(mission.completedAt) && mission.completedAt <= minutes &&
        (mission.testFlight || mission.outcome === 'abort' ||
          contractById.get(mission.contractId).status === (mission.outcome === 'success' ? 'delivered' : 'failed'))))) return false;
  if (!validTesting(state)) return false;
  const active = missions.filter(missionPending);
  if (new Set(active.map(item => item.padId)).size !== active.length ||
      new Set(active.map(item => item.vehicleId)).size !== active.length ||
      new Set(active.filter(item => !item.testFlight).map(item => item.contractId)).size !== active.filter(item => !item.testFlight).length ||
      integrationOccupied(state) > capacity(state, 'hif') ||
      fleet.filter(item => item.status === 'assigned').length !== active.length ||
      contracts.filter(item => item.status === 'assigned').length !== active.filter(item => !item.testFlight).length ||
      !fleet.filter(item => item.status === 'transport').every(item =>
        transports.filter(move => move.vehicleId === item.id).length === 1)) return false;
  const storage = inventory(state);
  return storage.used + storage.booked <= storage.limit &&
    fleetOccupied(state) <= fleetCapacity(state) &&
    ledger.every(item => record(item) && number(item.minutes) && item.minutes <= minutes &&
      label(item.label) && Number.isSafeInteger(item.amount));
}

export function encodeSave(state, world = 'normal') {
  if (!validState(state)) throw new Error('Current game state cannot be saved.');
  return JSON.stringify({ version, world, state: { ...state, expansions: state.expansions.map(expansionRecord) } });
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

export function decodeSave(text, expectedWorld) {
  if (typeof text !== 'string' || text.length > maxFileSize) throw new Error('Save file is too large.');
  let snapshot;
  try {
    snapshot = JSON.parse(text);
  } catch {
    throw new Error('Save file is not valid JSON.');
  }
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, version].includes(snapshot?.version)) throw new Error('This save version is unsupported.');
  if (snapshot.version >= 6) {
    if (!['normal', 'developer'].includes(snapshot.world)) throw new Error('Save world is invalid.');
    if (expectedWorld && snapshot.world !== expectedWorld) throw new Error('This save belongs to a different game mode.');
  }
  const state = snapshot.version >= 4 ? snapshot.state : migrateLegacy(snapshot.state, snapshot.version);
  if (!record(state)) throw new Error('Save data is incomplete or invalid.');
  state.expansions = snapshot.version >= 3 ? restoreExpansions(state.expansions) : [];
  if (snapshot.version < 5) migrateOperations(state);
  if (snapshot.version < 6) migrateResearch(state);
  if (snapshot.version < 7) migrateTesting(state);
  if (snapshot.version < 8) migrateDevelopmentHardware(state);
  if (snapshot.version < 9) migrateQualification(state);
  if (snapshot.version < 10) migrateDevelopment(state);
  if (!state.expansions || !validState(state)) throw new Error('Save data is incomplete or invalid.');
  return state;
}

export function localSaves(storage, key = saveKey) {
  const checkpointKey = key + '.checkpoint';
  const world = key === testSaveKey ? 'developer' : 'normal';
  return {
    async load() {
      const current = storage.getItem(key) ?? storage.getItem(checkpointKey);
      return current === null ? null : decodeSave(current, world);
    },
    async save(state) {
      storage.setItem(key, encodeSave(state, world));
    },
    async reset(state) {
      storage.setItem(key, encodeSave(state, world));
      storage.removeItem(checkpointKey);
    },
  };
}

export function saveFiles(world = 'normal') {
  return {
    export: state => encodeSave(state, world),
    async import(file) {
      if (file.size > maxFileSize) throw new Error('Save file is too large.');
      return decodeSave(await file.text(), world);
    },
  };
}
