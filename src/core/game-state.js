import { startingRevisions } from '../data/research.js';
import { makeVehicle } from '../systems/vehicle-identity.js';
import { scenario } from '../data/scenario.js';
import { falcon } from '../data/vehicles.js';
import { refreshOffers } from '../systems/contracts.js';

export function createGame() {
  const state = {
    minutes: 0, speed: 1, cash: scenario.startingCash, rng: 82117, nextId: 1, nextVehicleSerial: 1, nextAttempt: 1, nextFlight: 1,
    reputation: 100, reputationEvents: [], knowledge: {}, groundTests: [],
    expansions: [], efficiencies: {}, padReady: {}, fuelReady: [], stock: {}, orders: [], transports: [],
    fleet: [], research: {}, revisions: startingRevisions(), prototypes: [], researchBilling: {},
    development: [], developmentAccrued: 0, retrofits: [], archived: [], flightTested: {},
    offers: [], contracts: [], missions: [], ledger: [],
  };
  state.fleet.push(makeVehicle(state, falcon.id, 'ready'));
  refreshOffers(state);
  return state;
}
