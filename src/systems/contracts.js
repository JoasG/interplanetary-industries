import { yearAt } from '../core/clock.js';
import { customers, day, scenario } from '../data/scenario.js';
import { vehicles } from '../data/vehicles.js';
import { developerEnabled } from './developer-options.js';
import { post } from './economy.js';

const random = state => {
  state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0;
  return state.rng / 4294967296;
};
const between = (state, min, max) => min + Math.floor(random(state) * (max - min + 1));

export function availableVehicles(state) {
  return Object.values(vehicles).filter(vehicle =>
    vehicle.availableFrom <= yearAt(state.minutes) && state.technologies.includes(vehicle.technology));
}

export function fits(vehicle, contract) {
  return vehicle.orbit === contract.orbit && vehicle.maxPayloadKg >= contract.massKg;
}

export function refreshOffers(state) {
  if (state.offers.length === scenario.offerCount && state.offers.every(offer => offer.expires > state.minutes)) return;
  state.offers = state.offers.filter(offer => offer.expires > state.minutes);
  const catalog = availableVehicles(state);
  const max = Math.max(...catalog.map(vehicle => vehicle.maxPayloadKg));
  while (state.offers.length < scenario.offerCount) {
    const [client, name] = customers[between(state, 0, customers.length - 1)];
    const heavy = state.offers.some(offer => offer.massKg <= max) && random(state) < scenario.heavyOfferChance;
    const massKg = heavy ? between(state, max + 1, max + scenario.heavyPayloadExtraKg) :
      between(state, scenario.payloadMinKg, max);
    const { base, perKg, variation, cap, increment } = scenario.contractPricing;
    const price = base + massKg * perKg + between(state, 0, variation);
    const award = Math.min(cap, Math.round(price / increment) * increment);
    state.offers.push({
      id: state.nextId++, client, name, massKg, award, year: yearAt(state.minutes), orbit: catalog[0].orbit,
      expires: state.minutes + day * between(state, ...scenario.offerDays),
      window: day * between(state, ...scenario.deadlineDays),
    });
  }
}

export function acceptanceReason(state, offer) {
  if (!offer || offer.expires <= state.minutes) return 'Offer has expired.';
  return availableVehicles(state).some(vehicle => fits(vehicle, offer)) ? '' : 'Payload exceeds available vehicle capacity.';
}

export const contractDeposit = award => Math.round(award * scenario.advanceRate);

export function acceptContract(state, id) {
  const offer = state.offers.find(item => item.id === id);
  const reason = acceptanceReason(state, offer);
  if (reason) return reason;
  const { expires, window, ...details } = offer;
  const deposit = contractDeposit(offer.award);
  state.contracts.push({ ...details, deposit, deadline: state.minutes + window, status: 'accepted' });
  state.offers = state.offers.filter(item => item !== offer);
  post(state, `Contract ${id} · advance`, deposit);
  refreshOffers(state);
  return '';
}

export function expireContracts(state) {
  for (const contract of state.contracts) {
    if (contract.status !== 'accepted' || contract.deadline > state.minutes) continue;
    if (developerEnabled(state, 'renewContracts')) {
      contract.deadline = state.minutes + day * scenario.deadlineDays[0];
      continue;
    }
    contract.status = 'expired';
    if (scenario.refundExpiredDeposit) post(state, `Contract ${contract.id} · expired advance`, -contract.deposit);
  }
  for (const vehicle of state.fleet) if (vehicle.contractId && state.contracts.some(contract =>
    contract.id === vehicle.contractId && contract.status === 'expired')) delete vehicle.contractId;
}

export function deliverContract(state, contract) {
  contract.status = 'delivered';
  post(state, `Contract ${contract.id} · payload delivery`, contract.award - contract.deposit);
}
