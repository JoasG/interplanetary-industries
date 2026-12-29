import { facilities } from '../data/facilities.js';
import { sequenceSeconds } from '../data/flight.js';
import { day, scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { vehicles } from '../data/vehicles.js';
import { deliverContract, fits } from './contracts.js';
import { developerEnabled } from './developer-options.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';

export const flightCode = id => `II-${String(id).padStart(3, '0')}`;
export const activeMission = state => state.missions.find(mission => mission.status === 'active');
export const launchCost = scenario.launchPreparation + scenario.missionCost;
export const operationDays = { hif: 6, pad1: 12, launch_tanks: 16 };
export const launchPads = state => ['pad1', ...state.expansions.filter(site => site.parentId === 'pad1').map(site => site.id)];
export const fuelCapacity = state => 1 + Math.floor((capacity(state, 'launch_tanks') - facilities.launch_tanks.capacity) / 2);
const bypassCooldown = state => developerEnabled(state, 'ignoreLaunchCooldown');
export const missionPending = mission => ['active', 'preparing'].includes(mission.status);
export function padAvailability(state) {
  return launchPads(state).map((id, index) => {
    const mission = state.missions.find(item => item.padId === id && missionPending(item));
    return { id, index, mission, readyAt: bypassCooldown(state) ? state.minutes : state.padReady[id] ?? 0 };
  });
}
export function fuelAvailability(state) {
  return Array.from({ length: fuelCapacity(state) }, (_, index) => ({
    index, readyAt: bypassCooldown(state) ? state.minutes : state.fuelReady[index] ?? 0,
  }));
}
const waitTime = (state, readyAt) => `${Math.ceil((readyAt - state.minutes) / day)} game days`;

export function selectVehicles(state, contract) {
  if (!contract) return [];
  return state.fleet.filter(vehicle => vehicle.status === 'ready' &&
    (!vehicle.contractId || vehicle.contractId === contract.id) && fits(vehicles[vehicle.type], contract))
    .sort((a, b) => Number(b.contractId === contract.id) - Number(a.contractId === contract.id));
}

export function reserveVehicle(state, vehicleId, contractId) {
  const vehicle = state.fleet.find(item => item.id === vehicleId);
  if (!vehicle || vehicle.status === 'assigned') return 'This rocket is already in mission operations.';
  if (contractId !== undefined) {
    const contract = state.contracts.find(item => item.id === contractId && item.status === 'accepted');
    if (!contract || !fits(vehicles[vehicle.type], contract)) return 'Choose a compatible active contract.';
    if (state.fleet.some(item => item !== vehicle && item.contractId === contractId)) return 'This contract already has a reserved rocket.';
  }
  if (contractId === undefined) delete vehicle.contractId;
  else vehicle.contractId = contractId;
  return '';
}

export function launchCooldownReason(state) {
  if (bypassCooldown(state)) return '';
  const idle = padAvailability(state).filter(pad => !pad.mission);
  const padReadyAt = Math.min(...idle.map(pad => pad.readyAt));
  if (idle.length && padReadyAt > state.minutes) {
    return `The launch pad is cooling down · ${waitTime(state, padReadyAt)} remaining.`;
  }
  const fuelReadyAt = Math.min(...fuelAvailability(state).map(slot => slot.readyAt));
  return fuelReadyAt > state.minutes ? `Propellant resupply · ${waitTime(state, fuelReadyAt)} remaining.` : '';
}

export function launchReason(state, contract, vehicleId) {
  if (contract?.status !== 'accepted' || contract.deadline <= state.minutes) return 'No active launch contract.';
  if (contract.deadline < state.minutes + day * operationDays.hif * efficiency(state, 'hif')) {
    return 'The contract deadline falls before integration can finish.';
  }
  if (!selectVehicles(state, contract).some(vehicle => !vehicleId || vehicle.id === vehicleId)) {
    return 'A compatible uncommitted rocket must be ready at integration.';
  }
  const pads = padAvailability(state);
  if (pads.every(pad => pad.mission)) {
    const active = pads.filter(pad => pad.mission.status === 'active');
    if (active.length) {
      const remaining = Math.min(...active.map(pad => sequenceSeconds - pad.mission.elapsed));
      return `All launch pads are committed. Next mission completes in about ${Math.ceil(remaining)}s, before turnaround.`;
    }
    const next = Math.min(...pads.map(pad => pad.mission.prepareUntil));
    return `All launch pads are committed. Next rollout in ${waitTime(state, next)}.`;
  }
  const cooldown = launchCooldownReason(state);
  if (cooldown) return cooldown;
  if (!canAfford(state, launchCost)) return 'Insufficient capital for launch operations.';
  return '';
}

export function launch(state, contractId, vehicleId) {
  const contract = state.contracts.find(item => item.id === contractId);
  const reason = launchReason(state, contract, vehicleId);
  if (reason) return reason;
  const vehicle = selectVehicles(state, contract).find(item => !vehicleId || item.id === vehicleId);
  const pad = padAvailability(state).find(item => !item.mission && item.readyAt <= state.minutes);
  const fuel = fuelAvailability(state).find(item => item.readyAt <= state.minutes);
  for (const reserved of state.fleet) if (reserved !== vehicle && reserved.contractId === contractId) delete reserved.contractId;
  vehicle.contractId = contractId;
  vehicle.status = 'assigned';
  contract.status = 'assigned';
  const mission = {
    id: state.nextId++, contractId, vehicleId: vehicle.id, type: vehicle.type, padId: pad.id,
    startedAt: state.minutes, prepareUntil: state.minutes + day * operationDays.hif * efficiency(state, 'hif'),
    elapsed: 0, status: 'preparing',
  };
  if (!bypassCooldown(state)) state.fuelReady[fuel.index] = mission.prepareUntil + day * operationDays.launch_tanks * efficiency(state, 'launch_tanks');
  state.missions.push(mission);
  post(state, `${flightCode(mission.id)} · launch preparation`, -scenario.launchPreparation);
  post(state, `${flightCode(mission.id)} · mission operations`, -scenario.missionCost);
  return '';
}

function completeMission(state, mission) {
  const contract = state.contracts.find(item => item.id === mission.contractId);
  mission.status = 'complete';
  mission.completedAt = state.minutes;
  state.padReady[mission.padId] = state.minutes + day * operationDays.pad1 * efficiency(state, 'pad1');
  state.fleet = state.fleet.filter(vehicle => vehicle.id !== mission.vehicleId);
  deliverContract(state, contract);
}


export function settleMissions(state) {
  for (const mission of state.missions) {
    if (mission.status === 'preparing' && mission.prepareUntil <= state.minutes) mission.status = 'active';
    if (mission.status === 'active' && mission.elapsed >= sequenceSeconds) completeMission(state, mission);
  }
}
