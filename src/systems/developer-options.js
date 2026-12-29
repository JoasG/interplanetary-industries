export const developerOptions = {
  unlimitedFunds: 'Unlimited funds',
  refillRockets: 'Auto-refill rockets',
  refillComponents: 'Auto-refill components',
  instantProduction: 'Instant production',
  instantTransport: 'Instant transport',
  ignoreLaunchCooldown: 'Ignore launch cooldown (reserved for a future cooldown)',
  renewContracts: 'Auto-renew contracts',
};

const overrides = new WeakMap();

export function setDeveloperOptions(state, options = {}) {
  overrides.set(state, Object.fromEntries(
    Object.keys(developerOptions).map(key => [key, options?.[key] === true]),
  ));
}

export function developerEnabled(state, key) {
  return overrides.get(state)?.[key] === true;
}

export function developerSettings(state) {
  return { ...overrides.get(state) };
}

export function requireDeveloperWorld(state) {
  if (!overrides.has(state)) throw new Error('This action requires a developer test world.');
}
