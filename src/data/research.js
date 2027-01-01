import { componentReliability, systemReliability } from './development.js';
import { components, falcon } from './vehicles.js';

export const researchDepartments = {
  engine_research: {
    name: 'Engine Development', capacity: 1, fixedMonthly: 100_000, activeMonthly: 300_000,
    expansion: { name: 'Second propulsion engineering lab', cost: 14_000_000 },
    efficiency: [{ name: 'Propulsion design tools', cost: 8_000_000, factor: .8 }],
  },
  structures_research: {
    name: 'Structures Development', capacity: 1, fixedMonthly: 75_000, activeMonthly: 225_000,
    expansion: { name: 'Second structures engineering lab', cost: 12_000_000 },
    efficiency: [{ name: 'Structural modelling tools', cost: 7_000_000, factor: .8 }],
  },
};

export const testStands = {
  merlin_test: { type: 'Engine test stand' },
  stage_test: { type: 'Full-stage test stand' },
};

export const prototypeMaturity = {
  experimental: { cost: 1.20, workload: 1.35 },
  refined: { cost: 1.1, workload: 1.15 },
  qualified: { cost: 1, workload: 1 },
};

// Generation trees reference shared technology IDs. Each prototype records the
// specific revision that supplied its production terms.
export const technologies = {
  merlin_1c_sl: { name: components.merlin_1c_sl.name, art: 'engine', initialRevision: 1 },
  merlin_1c_vac: { name: 'Merlin 1C Vacuum', art: 'vacuum', initialRevision: 1 },
  first_stage_structure: { name: 'First stage structure', art: 'first', initialRevision: 1 },
  second_stage_structure: { name: 'Second stage structure', art: 'second', initialRevision: 1 },
  fairing: { name: 'Payload fairing', art: 'fairing', initialRevision: 1 },
  falcon_10_integration: { name: 'Vehicle integration and qualification', art: 'integration', initialRevision: 1,
    requires: ['merlin_1c_sl', 'merlin_1c_vac', 'first_stage_structure', 'second_stage_structure', 'fairing'] },
  merlin_1d: {
    name: 'Merlin 1D', art: 'engine', department: 'engine_research', engineeringDays: 105,
    prototype: { component: 'merlin_1d', count: 1, stand: 'merlin_test' },
    testPlan: ['ignition', 'shortFire', 'fullFire', 'fullFire'], dataTarget: 16, reliability: [.914, .929],
  },
  merlin_1d_vac: {
    name: 'Merlin 1D Vacuum', art: 'vacuum', department: 'engine_research', engineeringDays: 52,
    designRequires: [{ technology: 'merlin_1d', fraction: .4 }], prototype: { component: 'merlin_1d_vac', count: 1, stand: 'merlin_test' },
    testPlan: ['ignition', 'shortFire', 'fullFire'], dataTarget: 12, reliability: [.892, .905],
  },
  first_stage_11: {
    name: components.first_stage_11.name, art: 'first', department: 'structures_research', engineeringDays: 84,
    prototype: { component: 'first_stage_11', count: 1, stand: 'stage_test' },
    testPlan: ['structural', 'pressure', 'pressure', 'stageFire'], dataTarget: 16, reliability: [.899, .912],
    engines: { technology: 'merlin_1d', count: 9 },
  },
  second_stage_11: {
    name: components.second_stage_11.name, art: 'second', department: 'structures_research', engineeringDays: 66,
    prototype: { component: 'second_stage_11', count: 1, stand: 'stage_test' },
    testPlan: ['structural', 'pressure', 'stageFire'], dataTarget: 12, reliability: [.916, .927],
    engines: { technology: 'merlin_1d_vac', count: 1 },
  },
  falcon_11_integration: {
    name: 'Vehicle integration and qualification', art: 'integration', department: 'structures_research', engineeringDays: 70,
    requires: ['merlin_1d', 'merlin_1d_vac', 'first_stage_11', 'second_stage_11'],
    evidence: { first_stage_11: 'stageFire', second_stage_11: 'stageFire' },
  },
};

export const generations = {
  [falcon.id]: { name: falcon.name, technologies: ['merlin_1c_sl', 'merlin_1c_vac', 'first_stage_structure', 'second_stage_structure', 'fairing', 'falcon_10_integration'],
    integration: 'falcon_10_integration' },
  'falcon-9-v1-1': { name: 'Falcon 9 v1.1', technologies: ['merlin_1d', 'merlin_1d_vac', 'first_stage_11', 'second_stage_11', 'fairing', 'falcon_11_integration'],
    integration: 'falcon_11_integration' },
};

export const startingRevisions = () => Object.fromEntries(Object.entries(technologies)
  .filter(([, tech]) => tech.initialRevision).map(([id, tech]) =>
    [id, [{ number: tech.initialRevision, maturity: 'qualified',
      ...(components[id] ? { reliability: componentReliability[id][0], unitCost: components[id].cost, bayDays: components[id].days, performance: 0 } :
        { systems: { ...systemReliability[falcon.id] } }) }]]));
 
// Preparation and service use game days. Execution uses running seconds.
export const groundTests = {
  ignition: { name: 'Ignition test', purpose: 'Verify repeatable startup.', cost: 50_000, days: 2, seconds: 5, partialOdds: [10, 1], failureOdds: [5, .5], developmentGain: [3, 7], fire: true,
    partial: 'Ignition was delayed beyond specification.', failure: 'The ignition system failed to establish stable combustion.' },
  shortFire: { name: 'Short-duration static fire', purpose: 'Verify stable thrust under load.', cost: 100_000, days: 3, seconds: 8, partialOdds: [20, 2], failureOdds: [15, 1], developmentGain: [10, 20], fire: true,
    partial: 'Thrust oscillations ended the firing early.', failure: 'Combustion instability caused a premature shutdown.' },
  fullFire: { name: 'Full-duration static fire', purpose: 'Demonstrate sustained performance over a mission-length burn.', cost: 250_000, days: 5, seconds: 12, partialOdds: [25, 4], failureOdds: [35, 2], developmentGain: [20, 35], fire: true,
    partial: 'The engine ran below thrust targets late in the burn.', failure: 'A feed-system fault ended the firing before the required duration.' },
  structural: { name: 'Structural test', purpose: 'Verify the stage can carry its design loads.', cost: 150_000, days: 4, seconds: 7, partialOdds: [15, 1], failureOdds: [10, .5], developmentGain: [10, 20],
    partial: 'The structure carried the load, with deflection above tolerance.', failure: 'A primary load path buckled during the load cycle.' },
  pressure: { name: 'Pressure test', purpose: 'Verify tank pressure and sealing margins.', cost: 200_000, days: 4, seconds: 8, partialOdds: [20, 2], failureOdds: [20, 1], developmentGain: [15, 30],
    partial: 'A seal leaked near the maximum test pressure.', failure: 'A tank joint failed to hold pressure.' },
  stageFire: { name: 'Stage static fire', purpose: 'Verify startup and operation of the assembled stage and engine configuration.', cost: 500_000, days: 8, seconds: 16, partialOdds: [25, 4], failureOdds: [30, 2], developmentGain: [25, 45], fire: true,
    partial: 'The combined feed and propulsion system ran outside its operating limits.',
    failure: 'A stage feed fault caused a shutdown and damaged one engine beyond repair.' },
};

export const groundService = {
  success: { analysisDays: 8, days: 1, serviceRate: .015 },
  partial: { analysisDays: 11, days: 3, serviceRate: .09 },
  failure: { analysisDays: 12, days: 2, serviceRate: .05 },
};
