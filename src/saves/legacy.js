import { falcon } from '../data/scenario.js';
import { cues, sequenceSeconds } from '../data/flight.js';
import { createGame } from '../systems/operations.js';

const contracts = {
  'coastal-imaging': ['Meridian Earth Systems', 'Earth observation satellite', 1280, 61_000_000],
  'ocean-research': ['National Ocean Research Agency', 'Ocean research mission', 2450, 68_500_000],
  'telecom-relay': ['Atlantic Relay Services', 'Commercial relay satellite', 5800, 79_000_000],
};

export function migrateLegacy(old, version) {
  if (!old || !Array.isArray(old.activities) || !Object.hasOwn(old, 'vehicle') || !Object.hasOwn(old, 'mission')) {
    throw new Error('Legacy save data is incomplete.');
  }
  const state = createGame();
  state.minutes = old.minutes;
  state.cash = old.cash;
  state.expansions = old.expansions ?? [];
  state.speed = 0;
  state.offers = state.offers.map(offer => ({ ...offer, expires: offer.expires + old.minutes }));
  state.fleet = [];
  state.ledger = old.activities.filter(entry => entry.amount).reverse().map(entry =>
    ({ minutes: entry.minutes, label: entry.message, amount: entry.amount }));

  if (old.vehicle) {
    const id = state.nextId++;
    if (['manufacturing', 'assembly'].includes(old.vehicle.status)) {
      state.orders.push({ id, kind: 'rocket', type: falcon.id, lines: [], status: 'legacy',
        endsAt: Math.max(old.minutes, old.vehicle.readyAt) });
    } else {
      state.fleet.push({ id, type: falcon.id, status: old.vehicle.status });
    }
  }
  if (old.mission) {
    const item = Object.hasOwn(contracts, old.mission.contractId) && contracts[old.mission.contractId];
    if (!item) throw new Error('Legacy mission has an unknown contract.');
    const { phase } = old.mission;
    const complete = phase === 'success', expired = phase === 'failed';
    const [client, name, massKg, award] = item;
    const contract = {
      id: state.nextId++, client, name, massKg, award, year: 2010, orbit: falcon.orbit,
      deposit: 0, deadline: old.mission.deadlineAt, status: complete ? 'delivered' : expired ? 'expired' : 'assigned',
    };
    state.contracts.push(contract);
    if (!expired) {
      const start = old.mission.prepStartedAt ?? Math.max(0, contract.deadline - 1440);
      const prep = Math.min(1, Math.max(0, (old.minutes - start) / (old.mission.readyAt - start)));
      const elapsed = phase === 'flight' ? cues.liftoff + (old.mission.flightSeconds / (version === 1 ? 13 : 15)) * 21 :
        phase === 'countdown' ? cues.countdown + (old.mission.countdownSeconds / 6) * 3 :
        phase === 'ready' ? cues.countdown : prep * cues.countdown;
      const mission = {
        id: state.nextId++, contractId: contract.id, vehicleId: complete ? state.nextId++ : state.fleet[0]?.id ?? state.nextId++,
        type: falcon.id, startedAt: start,
        elapsed: complete ? sequenceSeconds : elapsed, status: complete ? 'complete' : 'active',
      };
      if (complete) mission.completedAt = old.minutes;
      state.missions.push(mission);
    }
  }
  return state;
}
