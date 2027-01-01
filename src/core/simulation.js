import { cues } from '../data/flight.js';
import { nextMonth } from './clock.js';
import { scenario } from '../data/scenario.js';
import { expireContracts, refreshOffers } from '../systems/contracts.js';
import { developerEnabled } from '../systems/developer-options.js';
import { completeTestPrototypes, completeTestWork, refillTestComponents, refillTestRockets } from '../systems/developer-production.js';
import { chargeFixedCosts } from '../systems/economy.js';
import { settleTransport } from '../systems/logistics.js';
import { settleGroundTests, testSeconds } from '../systems/ground-testing.js';
import { missionDuration, missionPending, settleMissions } from '../systems/missions.js';
import { advanceResearch, researchAllocations, researchTime, settleResearch } from '../systems/research.js';
import { advanceFabrication, factoryAllocations, productionTime, settleProduction } from '../systems/production.js';

export function setSpeed(state, speed) {
  if (scenario.timeSpeeds.includes(speed)) state.speed = speed;
}

export function settle(state) {
  settleTransport(state);
  settleMissions(state);
  expireContracts(state);
  refreshOffers(state);
  settleProduction(state);
  settleGroundTests(state);
  const orders = state.orders.length;
  settleResearch(state);
  if (state.orders.length > orders) settleProduction(state);
  const instantProduction = developerEnabled(state, 'instantProduction');
  const instantTransport = developerEnabled(state, 'instantTransport');
  if (developerEnabled(state, 'instantPrototypes')) completeTestPrototypes(state);
  if (instantProduction || instantTransport) completeTestWork(state, instantProduction, instantTransport);
  if (developerEnabled(state, 'refillComponents')) refillTestComponents(state);
  if (developerEnabled(state, 'refillRockets')) {
    // Keep the active test vehicle's slot free for a possible mission reset.
    refillTestRockets(state, state.missions.filter(mission => missionPending(mission) && mission.flight).length);
  }
}

function advanceVisual(elapsed, duration, step) {
  return step + 1e-9 >= duration - elapsed ? duration : elapsed + step;
}

export function advance(state, seconds) {
  if (!(seconds > 0) || !Number.isFinite(seconds) || !state.speed) return;
  const rate = state.speed * scenario.minutesPerSecond;
  settle(state);
  // Business and visual events share the frame but use independent rates.
  while (seconds > 1e-9) {
    const active = state.missions.filter(mission => mission.status === 'active');
    const runningTests = state.groundTests.filter(test => test.phase === 'running');
    const allocations = factoryAllocations(state);
    const research = researchAllocations(state);
    const month = nextMonth(state.minutes);
    let next = Math.min(month, productionTime(state, allocations), researchTime(state, research));
    for (const mission of state.missions) if (mission.status === 'preparing') next = Math.min(next, mission.prepareUntil);
    for (const offer of state.offers) next = Math.min(next, offer.expires);
    for (const contract of state.contracts) if (contract.status === 'accepted') next = Math.min(next, contract.deadline);
    for (const test of state.groundTests) if (test.until > state.minutes) next = Math.min(next, test.until);
    let visual = Math.min(...active.map(mission => missionDuration(mission) - mission.elapsed),
      ...runningTests.map(test => testSeconds(test) - test.elapsed),
      ...active.filter(mission => !mission.flight && mission.outcome !== 'abort').map(mission => cues.liftoff - mission.elapsed));
    for (const move of state.transports) visual = Math.min(visual, move.duration - move.elapsed);
    const business = (next - state.minutes) / rate;
    const step = Math.min(seconds, business, visual);
    const before = state.minutes;
    state.minutes = step === business ? next : Math.min(next, state.minutes + step * rate);
    advanceFabrication(allocations, state.minutes - before);
    advanceResearch(state, research, state.minutes - before);
    for (const mission of active) mission.elapsed = advanceVisual(mission.elapsed, missionDuration(mission), step);
    for (const test of runningTests) test.elapsed = advanceVisual(test.elapsed, testSeconds(test), step);
    for (const move of state.transports) move.elapsed = advanceVisual(move.elapsed, move.duration, step);
    seconds -= step;
    if (state.minutes === month) chargeFixedCosts(state);
    if (step === business || visual - step < 1e-9 || state.minutes === next) settle(state);
  }
}
