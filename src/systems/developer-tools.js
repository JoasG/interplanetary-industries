import { createGame } from '../core/game-state.js';
import { settle } from '../core/simulation.js';
import { facilities } from '../data/facilities.js';
import { scenario } from '../data/scenario.js';
import { components, falcon } from '../data/vehicles.js';
import { refreshOffers } from './contracts.js';
import { requireDeveloperWorld, setDeveloperOptions } from './developer-options.js';
import { post } from './economy.js';
import { capacity, expandFacility, improveFacility } from './facilities.js';
import { stockAdd } from './inventory.js';
import { fleetCapacity, fleetOccupied, integrationOccupied } from './logistics.js';
import { activeMission, flightCode, launchCost, missionPending } from './missions.js';
import { orderRocket } from './orders.js';

const scenarios = {
  normal: { label: 'Normal Gameplay' },
  launch: { label: 'Launch Testing', options: {
    unlimitedFunds: true, refillRockets: true, renewContracts: true, ignoreLaunchCooldown: true,
  } },
  production: { label: 'Production Testing', options: { unlimitedFunds: true } },
  logistics: { label: 'Logistics Testing' },
  facility: { label: 'Facility Testing', options: { unlimitedFunds: true } },
  economy: { label: 'Economy Testing' },
  stress: { label: 'Stress Testing' },
};
export const developerScenarios = Object.fromEntries(
  Object.entries(scenarios).map(([id, value]) => [id, value.label]),
);

export const testCapitalLimit = 1_000_000_000_000;

export function setTestCapital(state, amount) {
  requireDeveloperWorld(state);
  if (!Number.isSafeInteger(amount) || Math.abs(amount) > testCapitalLimit || !Number.isSafeInteger(amount - state.cash)) {
    return 'Enter a whole dollar amount between −$1 trillion and $1 trillion.';
  }
  post(state, 'Developer · capital adjustment', amount - state.cash);
  return '';
}

export function generateTestOffers(state) {
  requireDeveloperWorld(state);
  state.offers = [];
  refreshOffers(state);
  return '';
}

export function maximizeTestFacilities(state) {
  requireDeveloperWorld(state);
  let count = 0;
  for (const id of Object.keys(facilities)) {
    while (!expandFacility(state, id)) count++;
    while (!improveFacility(state, id)) count++;
  }
  return count;
}

export function resetTestMission(state) {
  requireDeveloperWorld(state);
  const mission = activeMission(state) ?? state.missions.find(missionPending);
  if (!mission) return 'No active test mission to reset.';
  if (mission.flight && fleetOccupied(state) >= fleetCapacity(state)) return 'Free a fleet position before resetting this mission.';
  const vehicle = state.fleet.find(vehicle => vehicle.id === mission.vehicleId);
  const contract = state.contracts.find(contract => contract.id === mission.contractId);
  if (integrationOccupied(state, mission) >= capacity(state, 'hif')) {
    const standby = state.fleet.find(item => ['ready', 'transport'].includes(item.status) && !item.contractId && item.id !== vehicle.id);
    if (standby) {
      standby.status = 'assembled';
      state.transports = state.transports.filter(move => move.vehicleId !== standby.id);
    }
  }
  vehicle.status = integrationOccupied(state, mission) < capacity(state, 'hif') ? 'ready' : 'assembled';
  if (contract) {
    contract.status = 'accepted';
    contract.deadline = state.minutes + Math.max(1, contract.deadline - mission.startedAt);
  }
  state.missions = state.missions.filter(item => item !== mission);
  post(state, `${flightCode(mission)} · developer launch refund`, launchCost);
  return '';
}

export function createTestWorld(id = 'normal') {
  if (!Object.hasOwn(scenarios, id)) throw new Error('Unknown test scenario.');
  const state = createGame();
  state.speed = 0;
  setDeveloperOptions(state, scenarios[id].options);
  if (id === 'logistics' || id === 'stress') {
    for (const [type, count] of Object.entries(falcon.recipe)) {
      const facility = components[type].facility;
      stockAdd(state, type, facility, count);
    }
  }
  if (id === 'stress') {
    // Fixture capital pays for upgrades and work through the normal economy.
    setTestCapital(state, 30 * scenario.startingCash);
    maximizeTestFacilities(state);
    for (let i = 0; i < fleetCapacity(state); i++) orderRocket(state, falcon.id);
  }
  settle(state);
  return state;
}
