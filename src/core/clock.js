import { scenario } from '../data/scenario.js';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
});
const start = Date.parse(scenario.calendarStart);

export function calendar(minutes) {
  const date = new Date(start + Math.floor(minutes) * 60_000);
  return { date: dateFormat.format(date), time: timeFormat.format(date) };
}

export function duration(minutes) {
  const rounded = Math.max(0, Math.ceil(minutes));
  const hours = Math.floor(rounded / 60);
  const remaining = rounded % 60;
  return hours ? `${hours}h ${String(remaining).padStart(2, '0')}m` : `${remaining}m`;
}
