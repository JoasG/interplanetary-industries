import { contract, scenario, vehicles } from '../data/scenario.js';

export const saveKey = 'interplanetary-industries.save';
const checkpointKey = saveKey + '.checkpoint';
const version = 1;
const maxFileSize = 128 * 1024;
const phases = ['preparing', 'ready', 'flight', 'success', 'failed'];
const kinds = ['site-open', 'contract', 'liftoff', 'order', 'ready', 'success', 'failed'];
const number = value => Number.isFinite(value) && value >= 0;
const id = value => Number.isSafeInteger(value) && value > 0;

function validState(state) {
  if (!state || !number(state.minutes) || state.minutes > 10_000_000_000 ||
      !Number.isSafeInteger(state.cash) || state.cash < 0 ||
      !scenario.timeSpeeds.includes(state.speed) || !id(state.nextFlight) || !id(state.nextVehicle) ||
      !Number.isInteger(state.rng) || state.rng < 0 || state.rng > 0xffffffff ||
      !Array.isArray(state.activities) || state.activities.length > scenario.activityLimit) return false;

  if (!state.activities.every(entry => entry && number(entry.minutes) && entry.minutes <= state.minutes &&
    kinds.includes(entry.kind) && typeof entry.message === 'string' && entry.message.length <= 160 &&
    Number.isSafeInteger(entry.amount))) return false;

  const vehicle = state.vehicle;
  if (vehicle !== null && (!vehicle || !id(vehicle.id) || vehicle.id >= state.nextVehicle ||
    !Object.hasOwn(vehicles, vehicle.type) || !['ready', 'assembly', 'assigned'].includes(vehicle.status) ||
    (vehicle.status === 'assembly' && (!number(vehicle.readyAt) || vehicle.readyAt <= state.minutes)))) return false;

  const mission = state.mission;
  if (mission === null) return vehicle?.status !== 'assigned';
  if (!mission || !id(mission.id) || mission.id !== state.nextFlight - 1 ||
      !id(mission.vehicleId) || mission.vehicleId >= state.nextVehicle || mission.contractId !== contract.id ||
      !phases.includes(mission.phase) || !Object.hasOwn(contract.checks, mission.checks) ||
      !number(mission.readyAt) || !number(mission.deadlineAt) || mission.readyAt >= mission.deadlineAt ||
      !number(mission.flightSeconds) || mission.flightSeconds > scenario.flightSeconds) return false;

  if (mission.phase === 'success' || mission.phase === 'failed') {
    return vehicle?.status !== 'assigned' && typeof mission.result === 'string' && mission.result.length <= 160;
  }
  if (vehicle?.status !== 'assigned' || vehicle.id !== mission.vehicleId) return false;
  if (mission.phase === 'flight') return mission.flightSeconds < scenario.flightSeconds && state.speed <= 1;
  if (mission.flightSeconds !== 0 || state.minutes >= mission.deadlineAt) return false;
  return mission.phase === 'preparing' ? state.minutes < mission.readyAt : state.minutes >= mission.readyAt;
}

export function encodeSave(state) {
  if (!validState(state)) throw new Error('Current game state cannot be saved.');
  return JSON.stringify({ version, state }, null, 2);
}

export function decodeSave(text) {
  if (typeof text !== 'string' || text.length > maxFileSize) throw new Error('Save file is too large.');
  let snapshot;
  try {
    snapshot = JSON.parse(text);
  } catch {
    throw new Error('Save file is not valid JSON.');
  }
  if (snapshot?.version !== version) throw new Error('This save version is unsupported.');
  if (!validState(snapshot.state)) throw new Error('Save data is incomplete or invalid.');
  return snapshot.state;
}

export function localSaves(storage) {
  return {
    async load(slot = 'auto') {
      const current = storage.getItem(slot === 'manual' ? checkpointKey : saveKey);
      return current === null ? null : decodeSave(current);
    },
    async save(state, slot = 'auto') {
      storage.setItem(slot === 'manual' ? checkpointKey : saveKey, encodeSave(state));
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
