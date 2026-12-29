import { monthKey } from '../core/clock.js';
import { scenario } from '../data/scenario.js';
import { developerEnabled } from './developer-options.js';

export function fixedCosts(state) {
  const extra = state.expansions.reduce((sum, site) => sum + site.monthly, 0);
  const personnel = Math.round(extra * scenario.expansionPayroll / (scenario.expansionPayroll + scenario.expansionMaintenance));
  return [['Personnel', scenario.payroll + personnel], ['Maintenance', scenario.maintenance + extra - personnel]];
}

export function post(state, label, amount) {
  if (!amount) return;
  state.cash += amount;
  state.ledger.push({ minutes: state.minutes, label, amount });
}

export function chargeFixedCosts(state) {
  for (const [label, amount] of fixedCosts(state)) post(state, label, -amount);
}

export function finances(state) {
  const months = new Map([[monthKey(state.minutes), { date: monthKey(state.minutes), income: 0, expenses: 0 }]]);
  for (const entry of state.ledger) {
    const date = monthKey(entry.minutes);
    if (!months.has(date)) months.set(date, { date, income: 0, expenses: 0 });
    const month = months.get(date);
    if (entry.amount > 0) month.income += entry.amount;
    else month.expenses -= entry.amount;
  }
  return [...months.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export const canAfford = (state, cost) => developerEnabled(state, 'unlimitedFunds') || state.cash >= cost;

export function cashWarning(state) {
  if (developerEnabled(state, 'unlimitedFunds')) return '';
  if (state.cash < 0) return 'Cash is negative. Settle a launch contract to recover.';
  if (state.cash < fixedCosts(state).reduce((sum, [, amount]) => sum + amount, 0)) {
    return 'Cash is below the next monthly personnel and maintenance bill.';
  }
  return '';
}
