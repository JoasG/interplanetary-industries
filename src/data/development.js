export const directions = {
  reliability: { name: 'Reliability', days: [15, 30], gain: [.13, .23], minimum: .00003,
    odds: { success: 90, partial: 7, failure: 3 } },
  manufacturing: { name: 'Manufacturing Efficiency', days: [30, 60], gain: [.02, .04],
    workloadGain: [.03, .06], costLimit: .25, workloadLimit: .35, minimum: .0001 },
  performance: { name: 'Performance', days: [30, 60], gain: [.01, .03], limit: .10, minimum: .0001,
    odds: { success: 75, partial: 15, failure: 10 }, nearLimit: { success: 55, partial: 20, failure: 25 } },
};

export const validation = {
  engine: { reliability: 'shortFire', performance: 'fullFire' },
  vacuum: { reliability: 'shortFire', performance: 'fullFire' },
  first: { reliability: 'structural', performance: 'pressure' },
  second: { reliability: 'structural', performance: 'pressure' },
  fairing: { reliability: 'structural', performance: 'structural' },
};

export const flightExperience = { firstSuccess: .45, earlyFailure: .15, standard: .09 };

// Component probabilities are calibrated against the complete mission profile.
export const componentReliability = {
  merlin_1c_sl: [.99, .99985], merlin_1c_vac: [.991, .99985],
  first_stage_structure: [.996, .99985], second_stage_structure: [.997, .99985],
  fairing: [.998, .9999],
  merlin_1d: [.929, .9997], merlin_1d_vac: [.905, .9997],
  first_stage_11: [.912, .9997], second_stage_11: [.927, .9997],
};
export const systemReliability = {
  'falcon-9-v1': { abort: .992, common: .9974, separation: .996, insertion: .996 },
  'falcon-9-v1-1': { abort: .995, common: .997, separation: .995, insertion: .995 },
};
export const systemLimit = { abort: .9997, common: .99985, separation: .9997, insertion: .9997 };
