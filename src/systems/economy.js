import { monthKey, monthStart, nextMonth } from '../core/clock.js';
import { researchDepartments } from '../data/research.js';
import { scenario } from '../data/scenario.js';
import { changeReputation } from './reputation.js';
import { developerEnabled } from './developer-options.js';

export function fixedCosts(state) {
  const extra = state.expansions.reduce((sum, site) => sum + site.monthly, 0);
  const personnel = Math.round(extra * scenario.expansionPayroll / (scenario.expansionPayroll + scenario.expansionMaintenance));
  const research = Object.values(researchDepartments).reduce((sum, department) => sum + department.fixedMonthly, 0);
  return [['Personnel', scenario.payroll + personnel - research], ['Maintenance', scenario.maintenance + extra - personnel],
    ['R&D · department overhead', research]];
}

export function post(state, label, amount) {
  if (!amount) return;
  state.cash += amount;
  state.ledger.push({ minutes: state.minutes, label, amount });
}

export function researchMonthlyRate(state, active) {
  return Object.entries(researchDepartments).reduce((total, [id, department]) =>
    total + (active.has(id) ? department.activeMonthly : department.fixedMonthly) +
    state.expansions.filter(site => site.parentId === id).reduce((sum, site) => sum + site.monthly, 0), 0);
}

export function researchSurcharge(state, active = new Set(), atBoundary = false) {
  const at = atBoundary ? state.minutes - 1 : state.minutes;
  const length = nextMonth(at) - monthStart(at);
  return Object.entries(researchDepartments).map(([id, department]) => {
    const activeMinutes = (state.researchBilling[id] ?? 0) + (active.has(id) ? nextMonth(at) - state.minutes : 0);
    return [department.name, Math.round(activeMinutes / length * (department.activeMonthly - department.fixedMonthly))];
  });
}

export function chargeFixedCosts(state) {
  for (const [label, amount] of fixedCosts(state)) post(state, label, -amount);
  for (const [department, amount] of researchSurcharge(state, new Set(), true)) {
    post(state, `R&D · ${department} active research`, -amount);
  }
  state.researchBilling = {};
  state.developmentAccrued = 0;
  changeReputation(state, 'monthly');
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

export const spendableCash = state => developerEnabled(state, 'unlimitedFunds') ? Infinity :
  state.cash - (state.developmentAccrued ?? 0) - state.groundTests.reduce((sum, test) => sum + (test.serviceReserve ?? 0), 0);
export const canAfford = (state, cost) => spendableCash(state) + .00001 >= cost;

export function cashWarning(state) {
  if (developerEnabled(state, 'unlimitedFunds')) return '';
  if (state.cash < 0) return 'Cash is negative. Settle a launch contract to recover.';
  if (state.cash < fixedCosts(state).reduce((sum, [, amount]) => sum + amount, 0)) {
    return 'Cash is below the next monthly operating bill.';
  }
  return '';
}
