import { requireDeveloperWorld } from './developer-options.js';

const changes = {
  success: [3, 'Commercial mission succeeded'],
  abort: [-2, 'Commercial launch aborted'],
  failure: [-12, 'Commercial mission failed'],
  expired: [-5, 'Contract expired'],
  monthly: [1, 'Monthly recovery'],
};

export const contractMultiplier = state => .4 + .6 * state.reputation / 100;

export function changeReputation(state, event) {
  const [change, reason] = changes[event];
  const value = Math.max(0, Math.min(100, state.reputation + change));
  const delta = value - state.reputation;
  state.reputation = value;
  if (delta) state.reputationEvents.push({ minutes: state.minutes, delta, reason, value });
}

export function setTestReputation(state, value) {
  requireDeveloperWorld(state);
  if (!Number.isInteger(value) || value < 0 || value > 100) return 'Enter a reputation from 0 to 100.';
  const delta = value - state.reputation;
  state.reputation = value;
  if (delta) state.reputationEvents.push({ minutes: state.minutes, delta, reason: 'Developer adjustment', value });
  return '';
}
