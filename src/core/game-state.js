import { scenario } from '../data/scenario.js';
import { falcon } from '../data/vehicles.js';
import { refreshOffers } from '../systems/contracts.js';

export function createGame() {
  const state = {
    minutes: 0, speed: 1, cash: scenario.startingCash, rng: 82117, nextId: 2,
    technologies: [falcon.technology], expansions: [], efficiencies: {}, padReady: {}, fuelReady: [], stock: {}, orders: [], transports: [],
    fleet: [{ id: 1, type: falcon.id, status: 'ready' }],
    offers: [], contracts: [], missions: [], ledger: [],
  };
  refreshOffers(state);
  return state;
}
