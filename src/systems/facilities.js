import { facilities } from '../data/facilities.js';
import { efficiency, efficiencyUpgrades } from '../data/upgrades.js';
import { canAfford, post } from './economy.js';
import { planExpansion } from '../worlds/expansion.js';

export function capacity(state, id) {
  const extra = state.expansions.reduce((sum, site) => sum + (site.parentId === id ? site.gain : 0), 0);
  return facilities[id].capacity + extra;
}

export function expansionQuote(state, id) {
  const current = capacity(state, id);
  const site = planExpansion(id, state.expansions);
  if (!site) return { capacity: current, reason: 'No further capacity expansions are available.' };
  const { cost, gain, monthly, name } = site;
  return { capacity: current, site, cost, gain, monthly, name, reason: canAfford(state, cost) ? '' : 'Insufficient capital.' };
}

export function expandFacility(state, id) {
  if (!Object.hasOwn(facilities, id) || !facilities[id].upgrade) return 'This facility has no available upgrade.';
  const quote = expansionQuote(state, id);
  if (quote.reason) return quote.reason;
  state.expansions = [...state.expansions, quote.site];
  post(state, `${facilities[id].name} · ${quote.name}`, -quote.cost);
  return '';
}

export function efficiencyQuote(state, id) {
  const level = state.efficiencies[id] ?? 0;
  const upgrade = efficiencyUpgrades[id]?.[level];
  if (!upgrade) return null;
  const current = efficiency(state, id);
  return { ...upgrade, current, next: current * upgrade.factor,
    reason: canAfford(state, upgrade.cost) ? '' : 'Insufficient capital.' };
}

export function improveFacility(state, id) {
  if (!Object.hasOwn(facilities, id)) return 'Unknown facility.';
  const quote = efficiencyQuote(state, id);
  if (!quote || quote.reason) return quote?.reason || 'No further efficiency upgrades are available.';
  state.efficiencies[id] = (state.efficiencies[id] ?? 0) + 1;
  post(state, `${facilities[id].name} · ${quote.name}`, -quote.cost);
  return '';
}
