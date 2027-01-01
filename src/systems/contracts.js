import { yearAt } from '../core/clock.js';
import { customers, day, scenario } from '../data/scenario.js';
import { falcon, vehicles } from '../data/vehicles.js';
import { developerEnabled } from './developer-options.js';
import { post } from './economy.js';
import { changeReputation, contractMultiplier } from './reputation.js';
import { payloadCapacity, performanceLimit } from './revisions.js';
import { installedParts } from './hardware.js';
import { productionRevision } from './vehicle-identity.js';

export const random = state => {
  state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0;
  return state.rng / 4294967296;
};
const between = (state, min, max) => min + Math.floor(random(state) * (max - min + 1));

export function operationalVehicles(state) {
  return Object.values(vehicles).filter(vehicle =>
    vehicle.availableFrom <= yearAt(state.minutes) && productionRevision(state, vehicle.id));
}

export function availableVehicles(state) {
  return operationalVehicles(state).filter(vehicle => !state.archived.includes(vehicle.id));
}

export function installedPayload(state, vehicle) {
  return vehicle.parts ? payloadCapacity(state, vehicle.type, installedParts(state, vehicle)) : vehicles[vehicle.type].maxPayloadKg;
}

export function contractBaseValue(massKg, variation = 0) {
  const { base, payloadCoefficient, referenceKg, exponent, cap, increment } = scenario.contractPricing;
  const price = base + payloadCoefficient * (massKg / referenceKg) ** exponent + variation;
  return Math.min(cap, Math.round(price / increment) * increment);
}

export function fits(vehicle, contract) {
  return vehicle.orbit === contract.orbit && vehicle.maxPayloadKg >= contract.massKg;
}

export function refreshOffers(state) {
  if (state.offers.length === scenario.offerCount && state.offers.every(offer => offer.expires > state.minutes)) return;
  state.offers = state.offers.filter(offer => offer.expires > state.minutes);
  const catalog = operationalVehicles(state);
  const max = Math.max(...catalog.map(vehicle => payloadCapacity(state, vehicle.id)));
  const stretch = catalog.length > 1 ? Math.max(...catalog.map(vehicle =>
    Math.round(vehicle.maxPayloadKg * (1 + Object.entries(vehicle.performanceWeights ?? {}).reduce((sum, [type, weight]) =>
      sum + weight * performanceLimit(type), 0))))) :
    max + scenario.heavyPayloadExtraKg;
  while (state.offers.length < scenario.offerCount) {
    const [client, name] = customers[between(state, 0, customers.length - 1)];
    const heavy = state.offers.some(offer => offer.massKg <= max) && random(state) < scenario.heavyOfferChance;
    const establishedMarket = catalog.length === 1 || random(state) < .68;
    const massKg = heavy && stretch > max ? between(state, max + 1, stretch) :
      between(state, scenario.payloadMinKg, establishedMarket ? falcon.maxPayloadKg : max);
    const award = Math.round(contractBaseValue(massKg, between(state, 0, scenario.contractPricing.variation)) * contractMultiplier(state));
    state.offers.push({
      id: state.nextId++, client, name, massKg, award, year: yearAt(state.minutes), orbit: falcon.orbit,
      expires: state.minutes + day * between(state, ...scenario.offerDays),
      window: day * between(state, ...scenario.deadlineDays),
    });
  }
}

export function acceptanceReason(state, offer) {
  if (!offer || offer.expires <= state.minutes) return 'Offer has expired.';
  return operationalVehicles(state).some(vehicle => fits({ ...vehicle, maxPayloadKg: payloadCapacity(state, vehicle.id) }, offer)) ||
    state.fleet.some(vehicle => fits({ ...vehicles[vehicle.type], maxPayloadKg: installedPayload(state, vehicle) }, offer)) ||
    state.orders.some(order => order.kind === 'rocket' && order.status !== 'cancelled' &&
      fits({ ...vehicles[order.type], maxPayloadKg: order.payloadKg ?? vehicles[order.type].maxPayloadKg }, offer)) ?
    '' : 'Payload exceeds available vehicle capacity.';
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
    changeReputation(state, 'expired');
    if (scenario.refundExpiredDeposit) post(state, `Contract ${contract.id} · expired advance`, -contract.deposit);
  }
  for (const vehicle of state.fleet) if (vehicle.contractId && state.contracts.some(contract =>
    contract.id === vehicle.contractId && contract.status === 'expired')) delete vehicle.contractId;
}

export function deliverContract(state, contract) {
  contract.status = 'delivered';
  post(state, `Contract ${contract.id} · payload delivery`, contract.award - contract.deposit);
}
