import { contracts, defaultContractId, scenario, vehicles } from '../data/scenario.js';
import { missionPlan } from '../systems/operations.js';
import { restoreExpansions } from '../worlds/expansion.js';

export const saveKey = 'interplanetary-industries.save';
const checkpointKey = saveKey + '.checkpoint';
const version = 3;
const maxFileSize = 128 * 1024;
const phases = ['preparing', 'ready', 'countdown', 'flight', 'success', 'failed'];
const kinds = ['site-open', 'contract', 'countdown', 'liftoff', 'order', 'manufacture', 'ready', 'success', 'failed', 'construction'];
const number = value => Number.isFinite(value) && value >= 0;
const id = value => Number.isSafeInteger(value) && value > 0;

function validState(state) {
  if (!state || !number(state.minutes) || state.minutes > 10_000_000_000 ||
      !Number.isSafeInteger(state.cash) || state.cash < 0 ||
      !scenario.timeSpeeds.includes(state.speed) || !id(state.nextFlight) || !id(state.nextVehicle) ||
      !Array.isArray(state.expansions) ||
      !Array.isArray(state.activities) || state.activities.length > scenario.activityLimit) return false;

  if (!state.activities.every(entry => entry && number(entry.minutes) && entry.minutes <= state.minutes &&
    kinds.includes(entry.kind) && typeof entry.message === 'string' && entry.message.length <= 160 &&
    Number.isSafeInteger(entry.amount))) return false;

  const vehicle = state.vehicle;
  if (vehicle !== null && (!vehicle || !id(vehicle.id) || vehicle.id >= state.nextVehicle ||
    !Object.hasOwn(vehicles, vehicle.type) || !['ready', 'manufacturing', 'assigned'].includes(vehicle.status) ||
    (vehicle.status === 'manufacturing' && (!number(vehicle.readyAt) || vehicle.readyAt <= state.minutes)))) return false;

  const mission = state.mission;
  if (mission === null) return vehicle?.status !== 'assigned';
  if (!mission || !id(mission.id) || mission.id !== state.nextFlight - 1 ||
      !id(mission.vehicleId) || mission.vehicleId >= state.nextVehicle || !Object.hasOwn(contracts, mission.contractId) ||
      !phases.includes(mission.phase) || !missionPlan(mission.contractId, mission.checks) ||
      !number(mission.prepStartedAt) || mission.prepStartedAt >= mission.readyAt || mission.prepStartedAt > state.minutes ||
      !number(mission.countdownSeconds) || mission.countdownSeconds > scenario.countdownSeconds ||
      !number(mission.readyAt) || !number(mission.deadlineAt) || mission.readyAt >= mission.deadlineAt ||
      !number(mission.flightSeconds) || mission.flightSeconds > scenario.flightSeconds) return false;

  if (mission.phase === 'success' || mission.phase === 'failed') {
    return vehicle?.status !== 'assigned' && typeof mission.result === 'string' && mission.result.length <= 160;
  }
  if (vehicle?.status !== 'assigned' || vehicle.id !== mission.vehicleId) return false;
  if (mission.phase === 'flight') return mission.flightSeconds < scenario.flightSeconds &&
    mission.countdownSeconds === scenario.countdownSeconds && state.speed <= 1 && state.minutes >= mission.readyAt;
  if (mission.phase === 'countdown') return mission.countdownSeconds < scenario.countdownSeconds &&
    mission.flightSeconds === 0 && state.speed <= 1 && state.minutes >= mission.readyAt && state.minutes <= mission.deadlineAt;
  if (mission.flightSeconds !== 0 || mission.countdownSeconds !== 0 || state.minutes >= mission.deadlineAt) return false;
  return mission.phase === 'preparing' ? state.minutes < mission.readyAt : state.minutes >= mission.readyAt;
}

function migrateV1(state) {
  if (!state || typeof state !== 'object') return state;
  if (state.vehicle?.status === 'assembly') state.vehicle.status = 'manufacturing';
  const mission = state.mission;
  if (mission && typeof mission === 'object' && mission.contractId === defaultContractId) {
    // v0.1 stored the deadline and ascent progress but no preparation start or countdown.
    mission.prepStartedAt = Math.max(0, mission.deadlineAt - 1_440);
    mission.countdownSeconds = mission.phase === 'flight' || mission.flightSeconds > 0 ? scenario.countdownSeconds : 0;
    mission.flightSeconds = mission.flightSeconds * scenario.flightSeconds / 13;
  }
  return state;
}

export function encodeSave(state) {
  if (!validState(state)) throw new Error('Current game state cannot be saved.');
  return JSON.stringify({ version, state: { ...state, expansions: state.expansions.map(site => site.parentId) } }, null, 2);
}

export function decodeSave(text) {
  if (typeof text !== 'string' || text.length > maxFileSize) throw new Error('Save file is too large.');
  let snapshot;
  try {
    snapshot = JSON.parse(text);
  } catch {
    throw new Error('Save file is not valid JSON.');
  }
  if (![1, 2, version].includes(snapshot?.version)) throw new Error('This save version is unsupported.');
  const state = snapshot.version === 1 ? migrateV1(snapshot.state) : snapshot.state;
  if (state && typeof state === 'object') {
    state.expansions = snapshot.version === version ? restoreExpansions(state.expansions) : [];
    delete state.rng;
  }
  if (!validState(state)) throw new Error('Save data is incomplete or invalid.');
  return state;
}

export function localSaves(storage) {
  return {
    async load() {
      const current = storage.getItem(saveKey) ?? storage.getItem(checkpointKey);
      return current === null ? null : decodeSave(current);
    },
    async save(state) {
      storage.setItem(saveKey, encodeSave(state));
    },
    async reset(state) {
      storage.setItem(saveKey, encodeSave(state));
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
