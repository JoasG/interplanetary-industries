import { contract, scenario, vehicles } from '../data/scenario.js';

export const falcon = vehicles['falcon-9-v1'];

export function createGame() {
  const state = {
    minutes: 0,
    speed: 1,
    cash: scenario.startingCash,
    rng: scenario.initialSeed,
    nextFlight: 1,
    nextVehicle: 2,
    vehicle: { id: 1, type: falcon.id, status: 'ready' },
    mission: null,
    activities: [],
  };
  log(state, 'site-open', 'Starbase is operational');
  return state;
}

function log(state, kind, message, amount = 0) {
  if (amount) state.cash += amount;
  state.activities.unshift({ minutes: state.minutes, kind, message, amount });
  state.activities.length = Math.min(state.activities.length, scenario.activityLimit);
}

export function flightCode(id) {
  return `II-${String(id).padStart(3, '0')}`;
}

export function canAccept(state, checks) {
  if (!Object.hasOwn(contract.checks, checks)) return 'Select a preparation plan.';
  if (state.mission && !isFinished(state.mission)) return 'Launch operations are already in progress.';
  if (state.vehicle?.status !== 'ready') return 'A flight-ready Falcon 9 is required.';
  if (contract.massKg > vehicles[state.vehicle.type].maxPayloadKg) return 'Payload exceeds vehicle capacity.';
  if (contract.checks[checks].minutes >= contract.deadlineMinutes) return 'This preparation plan exceeds the launch window.';
  if (state.cash < contract.checks[checks].cost) return 'Insufficient capital for launch preparation.';
  return '';
}

export function acceptContract(state, checks) {
  const error = canAccept(state, checks);
  if (error) return error;
  const plan = contract.checks[checks];
  state.mission = {
    id: state.nextFlight++,
    contractId: contract.id,
    vehicleId: state.vehicle.id,
    phase: 'preparing',
    checks,
    readyAt: state.minutes + plan.minutes,
    deadlineAt: state.minutes + contract.deadlineMinutes,
    flightSeconds: 0,
  };
  state.vehicle.status = 'assigned';
  log(state, 'contract', `${flightCode(state.mission.id)} contracted · ${plan.label}`, -plan.cost);
  return '';
}

export function launch(state) {
  const mission = state.mission;
  if (mission?.phase !== 'ready' || state.minutes >= mission.deadlineAt) return 'Mission is unavailable for launch.';
  mission.phase = 'flight';
  state.speed = 1;
  log(state, 'liftoff', `${flightCode(mission.id)} launched from LC-01`);
  return '';
}

export function canOrder(state) {
  if (state.vehicle) return 'The current vehicle or assembly order occupies fleet capacity.';
  if (state.cash < falcon.replacementCost) return 'Insufficient capital to order a vehicle.';
  return '';
}

export function orderVehicle(state) {
  const error = canOrder(state);
  if (error) return error;
  state.vehicle = {
    id: state.nextVehicle++,
    type: falcon.id,
    status: 'assembly',
    readyAt: state.minutes + falcon.assemblyMinutes,
  };
  log(state, 'order', 'Replacement Falcon 9 ordered', -falcon.replacementCost);
  return '';
}

export function isFinished(mission) {
  return mission.phase === 'success' || mission.phase === 'failed';
}

export function setSpeed(state, speed) {
  if (scenario.timeSpeeds.includes(speed) && (state.mission?.phase !== 'flight' || speed <= 1)) {
    state.speed = speed;
  }
}

function finishFlight(state, mission) {
  state.rng = (Math.imul(state.rng, 1_664_525) + 1_013_904_223) >>> 0;
  // The introductory flight is a guaranteed success when launched on time.
  const passed = mission.id === 1 || state.rng / 2 ** 32 < contract.checks[mission.checks].reliability;
  mission.phase = passed ? 'success' : 'failed';
  mission.result = passed ? 'Payload delivered to orbit' : 'Payload delivery failed';
  state.vehicle = null;
  state.speed = 0;
  log(state, mission.phase, `${flightCode(mission.id)} · ${mission.result}`, passed ? contract.award : 0);
}

export function advance(state, seconds) {
  if (!(seconds > 0) || !Number.isFinite(seconds) || state.speed === 0) return;
  const mission = state.mission;
  if (mission?.phase === 'flight') {
    const elapsed = Math.min(seconds, scenario.flightSeconds - mission.flightSeconds);
    mission.flightSeconds += elapsed;
    state.minutes += elapsed * scenario.flightMinutes / scenario.flightSeconds;
    if (mission.flightSeconds >= scenario.flightSeconds) finishFlight(state, mission);
    return;
  }

  const next = state.minutes + seconds * state.speed * scenario.minutesPerSecond;
  if (mission?.phase === 'preparing' && next >= mission.readyAt) {
    state.minutes = mission.readyAt;
    mission.phase = 'ready';
    state.speed = 0;
    log(state, 'ready', `${flightCode(mission.id)} is cleared for launch`);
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
  if (state.vehicle?.status === 'assembly' && next >= state.vehicle.readyAt) {
    state.minutes = state.vehicle.readyAt;
    state.vehicle.status = 'ready';
    delete state.vehicle.readyAt;
    state.speed = 0;
    log(state, 'ready', 'Replacement Falcon 9 is flight-ready');
  }
}
