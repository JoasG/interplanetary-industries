import { scenario } from '../data/scenario.js';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
});
const epoch = Date.parse(scenario.calendarStart);
export const dateAt = minutes => new Date(epoch + Math.floor(minutes) * 60_000);
export const monthKey = minutes => dateAt(minutes).toISOString().slice(0, 7);
export const yearAt = minutes => dateAt(minutes).getUTCFullYear();

export function monthStart(minutes) {
  const date = dateAt(minutes);
  return (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - epoch) / 60_000;
}

export function nextMonth(minutes) {
  const date = dateAt(minutes);
  return (Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - epoch) / 60_000;
}

export function calendar(minutes) {
  const date = dateAt(minutes);
  return { date: dateFormat.format(date), time: timeFormat.format(date) };
}
