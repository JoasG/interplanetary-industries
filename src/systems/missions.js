import { facilities } from '../data/facilities.js';
import { cues, sequenceSeconds } from '../data/flight.js';
import { day, scenario } from '../data/scenario.js';
import { efficiency } from '../data/upgrades.js';
import { vehicles } from '../data/vehicles.js';
import { expendConfiguration, installedParts } from './hardware.js';
import { deliverContract, fits, installedPayload } from './contracts.js';
import { consumeOutcome, developerEnabled } from './developer-options.js';
import { canAfford, post } from './economy.js';
import { capacity } from './facilities.js';
import { integrationOccupied } from './logistics.js';
import { missionFailures, recordFlightKnowledge, sampleMission, vehicleProfile, vehicleReliability } from './reliability.js';
import { changeReputation } from './reputation.js';

export const attemptCode = number => `ATT-${String(number).padStart(3, '0')}`;
export const flightCode = mission => mission.flight ? `II-${String(mission.flight).padStart(3, '0')}` : attemptCode(mission.attempt);
export const missionDuration = mission => mission.outcome === 'abort' ? cues.liftoff - .35 :
  mission.outcome === 'failure' ? missionFailures[mission.cause].time + 2.4 :
    mission.testFlight ? cues.deployment : sequenceSeconds;
export const missionResult = mission => ({ success: mission.testFlight ? 'Flight Test Completed' : 'Success',
  abort: 'Launch Abort', failure: 'Mission Failure' })[mission.outcome];
export const vehicleReady = (state, vehicle) => vehicle.status === 'ready' && (vehicle.readyAt ?? 0) <= state.minutes;
export const testVehicles = state => state.fleet.filter(vehicle => vehicleReady(state, vehicle) && !vehicle.contractId);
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
  return state.fleet.filter(vehicle => vehicleReady(state, vehicle) &&
    (!vehicle.contractId || vehicle.contractId === contract.id) && fits({ ...vehicles[vehicle.type], maxPayloadKg: installedPayload(state, vehicle) }, contract))
    .sort((a, b) => Number(b.contractId === contract.id) - Number(a.contractId === contract.id));
}

export function commercialWarning(state, vehicle) {
  if (!vehicle || vehicle.type === 'falcon-9-v1' || state.flightTested[vehicle.type]) return '';
  const reliability = (100 * vehicleReliability(vehicleProfile(state, vehicle))).toFixed(1);
  return 'This generation has no successful test flight. This rocket’s estimated mission reliability is ' + reliability +
    '%. A failure consumes the rocket and launch costs, forfeits the contract balance and damages reputation. A successful test flight improves future revisions and can help you assess the risk. Launch commercially anyway?';
}

export function reserveVehicle(state, vehicleId, contractId) {
  const vehicle = state.fleet.find(item => item.id === vehicleId);
  if (!vehicle || ['assigned', 'retrofit'].includes(vehicle.status)) return 'This rocket is already in mission operations.';
  if (contractId !== undefined) {
    const contract = state.contracts.find(item => item.id === contractId && item.status === 'accepted');
    if (!contract || !fits({ ...vehicles[vehicle.type], maxPayloadKg: installedPayload(state, vehicle) }, contract)) return 'Choose a compatible active contract.';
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
  return launchInfrastructureReason(state);
}

export function testFlightReason(state, vehicleId) {
  if (!testVehicles(state).some(vehicle => vehicleId === undefined || vehicle.id === vehicleId)) {
    return 'An uncommitted assembled rocket must be ready at integration.';
  }
  return launchInfrastructureReason(state);
}

function launchInfrastructureReason(state) {
  const pads = padAvailability(state);
  if (pads.every(pad => pad.mission)) {
    const active = pads.filter(pad => pad.mission.status === 'active');
    if (active.length) {
      const remaining = Math.min(...active.map(pad => missionDuration(pad.mission) - pad.mission.elapsed));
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

export function launch(state, contractId, vehicleId, acknowledged = false) {
  const contract = state.contracts.find(item => item.id === contractId);
  const reason = launchReason(state, contract, vehicleId);
  if (reason) return reason;
  const vehicle = selectVehicles(state, contract).find(item => !vehicleId || item.id === vehicleId);
  const warning = commercialWarning(state, vehicle);
  if (warning && !acknowledged) return warning;
  for (const reserved of state.fleet) if (reserved !== vehicle && reserved.contractId === contractId) delete reserved.contractId;
  vehicle.contractId = contractId;
  contract.status = 'assigned';
  return scheduleMission(state, vehicle, contract);
}

export function launchTestFlight(state, vehicleId) {
  const reason = testFlightReason(state, vehicleId);
  if (reason) return reason;
  return scheduleMission(state, testVehicles(state).find(item => vehicleId === undefined || item.id === vehicleId));
}

function scheduleMission(state, vehicle, contract) {
  const pad = padAvailability(state).find(item => !item.mission && item.readyAt <= state.minutes);
  const fuel = fuelAvailability(state).find(item => item.readyAt <= state.minutes);
  vehicle.status = 'assigned';
  delete vehicle.readyAt;
  const profile = vehicleProfile(state, vehicle);
  const mission = {
    id: state.nextId++, attempt: state.nextAttempt++, ...(contract ? { contractId: contract.id } : { testFlight: true }),
    vehicleId: vehicle.id, vehicleSerial: vehicle.serial, vehicleRevision: vehicle.revision, profile,
    configuration: installedParts(state, vehicle).map(({ id, component, revision }) => ({ id, component, revision })),
    payloadKg: installedPayload(state, vehicle), type: vehicle.type, padId: pad.id, startedAt: state.minutes,
    prepareUntil: state.minutes + day * operationDays.hif * efficiency(state, 'hif'), elapsed: 0, status: 'preparing',
    ...sampleMission(state, profile, consumeOutcome(state, 'mission')),
  };
  if (!bypassCooldown(state)) state.fuelReady[fuel.index] = mission.prepareUntil + day * operationDays.launch_tanks * efficiency(state, 'launch_tanks');
  state.missions.push(mission);
  post(state, `${attemptCode(mission.attempt)} · launch preparation`, -scenario.launchPreparation);
  post(state, `${attemptCode(mission.attempt)} · mission operations`, -scenario.missionCost);
  return '';
}

function completeMission(state, mission) {
  const contract = state.contracts.find(item => item.id === mission.contractId);
  const aborted = mission.outcome === 'abort';
  mission.status = 'complete';
  mission.completedAt = state.minutes;
  state.padReady[mission.padId] = state.minutes + day * (aborted ? 4 : operationDays.pad1) * efficiency(state, 'pad1');
  if (aborted) {
    const vehicle = state.fleet.find(item => item.id === mission.vehicleId);
    vehicle.status = integrationOccupied(state) < capacity(state, 'hif') ? 'ready' : 'assembled';
    vehicle.readyAt = state.minutes + 4 * day * efficiency(state, 'hif');
    if (contract) contract.status = 'accepted';
  } else {
    expendConfiguration(state, state.fleet.find(vehicle => vehicle.id === mission.vehicleId));
    state.fleet = state.fleet.filter(vehicle => vehicle.id !== mission.vehicleId);
    if (contract && mission.outcome === 'success') deliverContract(state, contract);
    if (contract && mission.outcome === 'failure') contract.status = 'failed';
  }
  if (contract) changeReputation(state, mission.outcome);
  recordFlightKnowledge(state, mission);
}

export function settleMissions(state) {
  for (const mission of state.missions) {
    if (mission.status === 'preparing' && mission.prepareUntil <= state.minutes) mission.status = 'active';
    if (mission.status !== 'active') continue;
    if (!mission.flight && mission.outcome !== 'abort' && mission.elapsed >= cues.liftoff) {
      mission.flight = state.nextFlight++;
      mission.liftoffAt = state.minutes;
    }
    if (mission.elapsed >= missionDuration(mission)) completeMission(state, mission);
  }
}
