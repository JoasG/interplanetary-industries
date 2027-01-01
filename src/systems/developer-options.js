export const developerOptions = {
  unlimitedFunds: 'Unlimited funds',
  refillRockets: 'Auto-refill rockets',
  refillComponents: 'Auto-refill components',
  instantProduction: 'Instant production',
  instantResearch: 'Instant research',
  instantPreparation: 'Instant test preparation',
  instantPrototypes: 'Instant prototype production',
  instantTransport: 'Instant transport',
  ignoreLaunchCooldown: 'Ignore launch cooldown',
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

const nextOutcomes = new WeakMap();

export function forceNext(state, kind, value) {
  requireDeveloperWorld(state);
  nextOutcomes.set(state, { ...nextOutcomes.get(state), [kind]: value });
}

export function forcedOutcome(state, kind) {
  return nextOutcomes.get(state)?.[kind];
}

export function consumeOutcome(state, kind) {
  const options = nextOutcomes.get(state);
  const outcome = options?.[kind];
  if (options) delete options[kind];
  return outcome;
}
