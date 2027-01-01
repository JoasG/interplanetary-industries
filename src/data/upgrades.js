import { researchDepartments } from './research.js';

export const efficiencyUpgrades = {
  engine: [{ name: 'Precision tooling', cost: 8_000_000, factor: .8 }, { name: 'Automated machining', cost: 16_000_000, factor: .7 }],
  structures: [{ name: 'Weld fixtures', cost: 9_000_000, factor: .8 }, { name: 'Automated forming', cost: 18_000_000, factor: .72 }],
  assembly: [{ name: 'Assembly fixtures', cost: 10_000_000, factor: .75 }, { name: 'Parallel handling equipment', cost: 17_000_000, factor: .8 }],
  hif: [{ name: 'Integration tooling', cost: 8_000_000, factor: .75 }],
  launch_tanks: [{ name: 'Faster transfer pumps', cost: 8_000_000, factor: .65 }],
  pad1: [{ name: 'Rapid servicing', cost: 14_000_000, factor: .65 }],
  merlin_test: [{ name: 'Instrumentation refit', cost: 7_000_000, factor: .8 }],
  stage_test: [{ name: 'Stage service fixtures', cost: 9_000_000, factor: .8 }],
  test_control: [{ name: 'Service and inspection tooling', cost: 6_000_000, factor: .8 }],
  test_workshop: [{ name: 'Bench tooling', cost: 6_000_000, factor: .8 }],
  test_tanks: [{ name: 'Refill manifold', cost: 6_000_000, factor: .75 }],
  ...Object.fromEntries(Object.entries(researchDepartments).map(([id, department]) => [id, department.efficiency])),
};

const expansionPrices = {
  engine: [24, 34], structures: [27, 38], assembly: [32, 42], warehouse: [12, 19],
  admin: [7, 11], hif: [20, 33], launch_tanks: [16, 23, 31], pad1: [75],
  stage_test: [38], merlin_test: [22, 30, 38, 46, 54, 62, 70], test_workshop: [10, 17], test_tanks: [10, 16],
  launch_control: [9], test_control: [7, 11],
};

export function expansionTerms(id, step) {
  const cost = researchDepartments[id]?.expansion.cost ?? expansionPrices[id]?.[step] * 1_000_000;
  const gain = ['engine', 'structures', 'launch_tanks'].includes(id) ? 2 : 1;
  const monthly = Math.max(50_000, Math.round(cost * .004 / 1000) * 1000);
  return { cost, gain, monthly };
}

export function efficiency(state, id, level = state.efficiencies[id] ?? 0) {
  return (efficiencyUpgrades[id] ?? []).slice(0, level).reduce((factor, upgrade) => factor * upgrade.factor, 1);
}
