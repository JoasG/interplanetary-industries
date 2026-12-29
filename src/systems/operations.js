import {
  contracts, defaultContractId, preparationMilestones, preparationPlans, scenario, vehicles,
} from '../data/scenario.js';
import { facilities } from '../data/facilities.js';
import { expansionQuote } from '../worlds/expansion.js';

export const falcon = vehicles['falcon-9-v1'];

export function createGame() {
  const state = {
    minutes: 0,
    speed: 1,
    cash: scenario.startingCash,
    expansions: [],
    nextFlight: 1,
    nextVehicle: 2,
    vehicle: { id: 1, type: falcon.id, status: 'ready' },
    mission: null,
    activities: [],
  };
  log(state, 'site-open', 'Gulf Range is operational');
  return state;
}

function log(state, kind, message, amount = 0) {
  if (amount) state.cash += amount;
  state.activities.unshift({ minutes: state.minutes, kind, message, amount });
  state.activities.length = Math.min(state.activities.length, scenario.activityLimit);
}

export function expandFacility(state, id) {
  if (!Object.hasOwn(facilities, id) || !facilities[id].upgrade) return 'This facility has no physical upgrade in v0.3a.';
  const quote = expansionQuote(state, id);
  if (quote.reason) return quote.reason;
  state.expansions = [...state.expansions, quote.site];
  log(state, 'construction', `${facilities[id].name} · ${quote.name} opened`, -quote.cost);
  return '';
}

export function flightCode(id) {
  return `II-${String(id).padStart(3, '0')}`;
}

export function missionPlan(contractId, checks) {
  if (!Object.hasOwn(contracts, contractId) || !Object.hasOwn(preparationPlans, checks)) return null;
  const offer = contracts[contractId];
  if (!offer.plans.includes(checks)) return null;
  const plan = preparationPlans[checks];
  return { ...plan, minutes: plan.minutes + offer.handlingMinutes, cost: plan.cost + offer.handlingCost };
}

export function canAccept(state, checks, contractId = defaultContractId) {
  const plan = missionPlan(contractId, checks);
  if (!plan) return 'This contract requires a compatible preparation plan.';
  if (state.mission && !isFinished(state.mission)) return 'Launch operations are already in progress.';
  if (state.vehicle?.status !== 'ready') return 'A flight-ready Falcon 9 is required.';
  const offer = contracts[contractId];
  if (offer.massKg > vehicles[state.vehicle.type].maxPayloadKg) return 'Payload exceeds vehicle capacity.';
  if (plan.minutes + scenario.countdownMinutes > offer.deadlineMinutes) return 'The preparation plan exceeds the launch window.';
  if (state.cash < plan.cost) return 'Insufficient capital for launch preparation.';
  return '';
}

export function acceptContract(state, checks, contractId = defaultContractId) {
  const error = canAccept(state, checks, contractId);
  if (error) return error;
  const plan = missionPlan(contractId, checks);
  state.mission = {
    id: state.nextFlight++,
    contractId,
    vehicleId: state.vehicle.id,
    phase: 'preparing',
    checks,
    prepStartedAt: state.minutes,
    readyAt: state.minutes + plan.minutes,
    deadlineAt: state.minutes + contracts[contractId].deadlineMinutes,
    countdownSeconds: 0,
    flightSeconds: 0,
  };
  state.vehicle.status = 'assigned';
  log(state, 'contract', `${flightCode(state.mission.id)} contracted · ${contracts[contractId].name}`, -plan.cost);
  return '';
}

export function preparationProgress(state) {
  const mission = state.mission;
  if (mission?.phase !== 'preparing') return 0;
  return Math.min(1, Math.max(0, (state.minutes - mission.prepStartedAt) / (mission.readyAt - mission.prepStartedAt)));
}

export function preparationStage(state) {
  const progress = preparationProgress(state);
  if (progress < preparationMilestones.rollout) return 'Rollout to the pad';
  if (progress < preparationMilestones.erection) return 'Vehicle erection';
  return 'Propellant loading';
}

export function launch(state) {
  const mission = state.mission;
  if (mission?.phase !== 'ready' || state.minutes + scenario.countdownMinutes > mission.deadlineAt) {
    return 'The remaining window is too short to launch.';
  }
  mission.phase = 'countdown';
  state.speed = 1;
  log(state, 'countdown', `${flightCode(mission.id)} · terminal countdown`);
  return '';
}

export function canManufacture(state) {
  if (state.vehicle) return 'The manufacturing line is limited to one vehicle in the fleet.';
  if (state.cash < falcon.manufacturingCost) return 'Insufficient capital to manufacture a vehicle.';
  return '';
}

export function manufactureVehicle(state) {
  const error = canManufacture(state);
  if (error) return error;
  state.vehicle = {
    id: state.nextVehicle++,
    type: falcon.id,
    status: 'manufacturing',
    readyAt: state.minutes + falcon.manufacturingMinutes,
  };
  log(state, 'manufacture', 'Falcon 9 production started at Bayline', -falcon.manufacturingCost);
  return '';
}

export function isFinished(mission) {
  return mission.phase === 'success' || mission.phase === 'failed';
}

export function isLaunchSequence(mission) {
  return mission?.phase === 'countdown' || mission?.phase === 'flight';
}

export function setSpeed(state, speed) {
  if (scenario.timeSpeeds.includes(speed) && (!isLaunchSequence(state.mission) || speed <= 1)) state.speed = speed;
}

function advanceLaunch(state, mission, seconds) {
  if (mission.phase === 'countdown') {
    const elapsed = Math.min(seconds, scenario.countdownSeconds - mission.countdownSeconds);
    mission.countdownSeconds += elapsed;
    state.minutes += elapsed * scenario.countdownMinutes / scenario.countdownSeconds;
    if (mission.countdownSeconds < scenario.countdownSeconds) return;
    mission.phase = 'flight';
    log(state, 'liftoff', `${flightCode(mission.id)} launched from LC-01`);
    seconds -= elapsed;
  }

  const elapsed = Math.min(seconds, scenario.flightSeconds - mission.flightSeconds);
  mission.flightSeconds += elapsed;
  state.minutes += elapsed * scenario.flightMinutes / scenario.flightSeconds;
  if (mission.flightSeconds < scenario.flightSeconds) return;

  mission.phase = 'success';
  mission.result = 'Payload delivered to orbit';
  state.vehicle = null;
  state.speed = 0;
  log(state, mission.phase, `${flightCode(mission.id)} · ${mission.result}`, contracts[mission.contractId].award);
}

export function advance(state, seconds) {
  if (!(seconds > 0) || !Number.isFinite(seconds) || state.speed === 0) return;
  const mission = state.mission;
  if (isLaunchSequence(mission)) {
    advanceLaunch(state, mission, seconds);
    return;
  }

  const rate = mission?.phase === 'preparing' ? scenario.preparationMinutesPerSecond : state.speed * scenario.minutesPerSecond;
  const next = state.minutes + seconds * rate;
  if (mission?.phase === 'preparing' && next >= mission.readyAt) {
    state.minutes = mission.readyAt;
    mission.phase = 'ready';
    state.speed = 0;
    log(state, 'ready', `${flightCode(mission.id)} is cleared for countdown`);
    return;
  }

  if (mission?.phase === 'ready' && next >= mission.deadlineAt) {
    state.minutes = mission.deadlineAt;
    mission.phase = 'failed';
    mission.result = 'Launch window expired';
    state.vehicle.status = 'ready';
    state.speed = 0;
    log(state, 'failed', `${flightCode(mission.id)} · ${mission.result}`);
    return;
  }

  state.minutes = next;
  if (state.vehicle?.status === 'manufacturing' && next >= state.vehicle.readyAt) {
    state.minutes = state.vehicle.readyAt;
    state.vehicle.status = 'ready';
    delete state.vehicle.readyAt;
    state.speed = 0;
    log(state, 'ready', 'Falcon 9 completed and delivered to integration');
  }
}
