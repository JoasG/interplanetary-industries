import { falcon, scenario, vehicles } from '../data/scenario.js';
import { sequenceSeconds } from '../data/flight.js';
import { facilities } from '../data/facilities.js';
import { expansionQuote } from '../worlds/expansion.js';
import { deliverContract, expireContracts, fits, refreshOffers } from './contracts.js';
import { chargeFixedCosts, nextMonth, post } from './economy.js';
import { productionTime, settleProduction, settleTransport } from './production.js';

export { falcon };
export { acceptContract } from './contracts.js';

export function createGame() {
  const state = {
    minutes: 0, speed: 1, cash: scenario.startingCash, rng: 82117, nextId: 2,
    technologies: [falcon.technology], expansions: [], stock: {}, orders: [], transports: [],
    fleet: [{ id: 1, type: falcon.id, status: 'ready' }],
    offers: [], contracts: [], missions: [], ledger: [],
  };
  refreshOffers(state);
  return state;
}

export function expandFacility(state, id) {
  if (!Object.hasOwn(facilities, id) || !facilities[id].upgrade) return 'This facility has no available upgrade.';
  const quote = expansionQuote(state, id);
  if (quote.reason) return quote.reason;
  state.expansions = [...state.expansions, quote.site];
  post(state, `${facilities[id].name} · ${quote.name}`, -quote.cost);
  return '';
}

export const flightCode = id => `II-${String(id).padStart(3, '0')}`;
export const activeMission = state => state.missions.find(mission => mission.status === 'active');
export const launchCost = scenario.launchPreparation + scenario.missionCost;

export function launchReason(state, contract, vehicleId) {
  if (contract?.status !== 'accepted' || contract.deadline <= state.minutes) return 'No active launch contract.';
  if (activeMission(state)) return 'The launch pad is occupied.';
  if (!state.fleet.some(vehicle => vehicle.status === 'ready' && (!vehicleId || vehicle.id === vehicleId) &&
      fits(vehicles[vehicle.type], contract))) return 'A compatible rocket must be ready at integration.';
  if (state.cash < launchCost) return 'Insufficient capital for launch operations.';
  return '';
}

export function launch(state, contractId, vehicleId) {
  const contract = state.contracts.find(item => item.id === contractId);
  const reason = launchReason(state, contract, vehicleId);
  if (reason) return reason;
  const vehicle = state.fleet.find(item => item.status === 'ready' && (!vehicleId || item.id === vehicleId) &&
    fits(vehicles[item.type], contract));
  vehicle.status = 'assigned';
  contract.status = 'assigned';
  const mission = {
    id: state.nextId++, contractId, vehicleId: vehicle.id, type: vehicle.type,
    startedAt: state.minutes, elapsed: 0, status: 'active',
  };
  state.missions.push(mission);
  post(state, `${flightCode(mission.id)} · launch preparation`, -scenario.launchPreparation);
  post(state, `${flightCode(mission.id)} · mission operations`, -scenario.missionCost);
  return '';
}

function completeMission(state, mission) {
  const contract = state.contracts.find(item => item.id === mission.contractId);
  mission.status = 'complete';
  mission.completedAt = state.minutes;
  state.fleet = state.fleet.filter(vehicle => vehicle.id !== mission.vehicleId);
  deliverContract(state, contract);
}

export function setSpeed(state, speed) {
  if (scenario.timeSpeeds.includes(speed)) state.speed = speed;
}

export function settle(state) {
  settleTransport(state);
  const mission = activeMission(state);
  if (mission?.elapsed >= sequenceSeconds) completeMission(state, mission);
  expireContracts(state);
  refreshOffers(state);
  settleProduction(state);
}

function advanceVisual(elapsed, duration, step) {
  return step >= duration - elapsed ? duration : elapsed + step;
}

export function advance(state, seconds) {
  if (!(seconds > 0) || !Number.isFinite(seconds) || !state.speed) return;
  const rate = state.speed * scenario.minutesPerSecond;
  settle(state);
  // Business and visual events share the frame but use independent rates.
  while (seconds > 1e-9) {
    const mission = activeMission(state);
    const month = nextMonth(state.minutes);
    let next = Math.min(month, productionTime(state));
    for (const offer of state.offers) next = Math.min(next, offer.expires);
    for (const contract of state.contracts) if (contract.status === 'accepted') next = Math.min(next, contract.deadline);
    let visual = mission ? sequenceSeconds - mission.elapsed : Infinity;
    for (const move of state.transports) visual = Math.min(visual, move.duration - move.elapsed);
    const business = (next - state.minutes) / rate;
    const step = Math.min(seconds, business, visual);
    state.minutes = step === business ? next : Math.min(next, state.minutes + step * rate);
    if (mission) mission.elapsed = advanceVisual(mission.elapsed, sequenceSeconds, step);
    for (const move of state.transports) move.elapsed = advanceVisual(move.elapsed, move.duration, step);
    seconds -= step;
    if (state.minutes === month) chargeFixedCosts(state);
    if (step === business || step === visual || state.minutes === next) settle(state);
  }
}
