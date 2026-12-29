import { scenario } from '../data/scenario.js';

const epoch = Date.parse(scenario.calendarStart);
export const dateAt = minutes => new Date(epoch + Math.floor(minutes) * 60_000);
export const monthKey = minutes => dateAt(minutes).toISOString().slice(0, 7);
export const yearAt = minutes => dateAt(minutes).getUTCFullYear();

export function nextMonth(minutes) {
  const date = dateAt(minutes);
  return (Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - epoch) / 60_000;
}

export function fixedCosts(state) {
  return [
    ['Personnel', scenario.payroll + state.expansions.length * scenario.expansionPayroll],
    ['Maintenance', scenario.maintenance + state.expansions.length * scenario.expansionMaintenance],
  ];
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

export function cashWarning(state) {
  if (state.cash < 0) return 'Cash is negative. Settle a launch contract to recover.';
  if (state.cash < fixedCosts(state).reduce((sum, [, amount]) => sum + amount, 0)) {
    return 'Cash is below the next monthly personnel and maintenance bill.';
  }
  return '';
}
