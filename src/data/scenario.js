export const day = 1440;
export const scenario = {
  calendarStart: '2010-06-07T08:00:00Z',
  startingCash: 50_000_000,
  minutesPerSecond: 72,
  timeSpeeds: [0, 1, 5, 20, 100],
  autosaveSeconds: 20,
  storagePerBay: 60,
  fleetSlots: 2,
  launchPreparation: 1_500_000,
  missionCost: 2_000_000,
  payroll: 1_200_000,
  maintenance: 300_000,
  expansionPayroll: 45_000,
  expansionMaintenance: 20_000,
  advanceRate: .2,
  refundExpiredDeposit: true,
  offerDays: [28, 72],
  deadlineDays: [180, 365],
  offerCount: 3,
  heavyOfferChance: .15,
  payloadMinKg: 550,
  heavyPayloadExtraKg: 3600,
  contractPricing: { base: 43_000_000, perKg: 1850, variation: 2_400_000, cap: 65_000_000, increment: 10_000 },
  transportSeconds: { engine: 4, structures: 4, vehicle: 9 },
  maxComponentQuantity: 100,
};

export const components = {
  merlin_1c_sl: { name: 'Merlin 1C Sea Level', facility: 'engine', units: 1, cost: 1_000_000, days: 10, cargo: 'engine' },
  merlin_1c_vac: { name: 'Merlin 1C Vacuum', facility: 'engine', units: 2, cost: 1_500_000, days: 12, cargo: 'engine' },
  first_stage_structure: { name: 'First stage structure', facility: 'structures', units: 15, cost: 9_000_000, days: 49, cargo: 'first' },
  second_stage_structure: { name: 'Second stage structure', facility: 'structures', units: 8, cost: 4_000_000, days: 34, cargo: 'second' },
  fairing: { name: 'Fairing', facility: 'structures', units: 5, cost: 3_000_000, days: 24, cargo: 'fairing' },
};

export const vehicles = {
  'falcon-9-v1': {
    id: 'falcon-9-v1', name: 'Falcon 9 v1.0', heightM: 47, coreDiameterM: 3.66,
    maxPayloadKg: 10_450, availableFrom: 2010, technology: 'falcon-9-v1',
    orbit: 'Low Earth orbit',
    recipe: { merlin_1c_sl: 9, merlin_1c_vac: 1, first_stage_structure: 1, second_stage_structure: 1, fairing: 1 },
    assembly: { cost: 2_000_000, days: 60, facility: 'assembly' },
  },
};

export const falcon = vehicles['falcon-9-v1'];

export const customers = [
  ['NASA', 'Space science satellite'], ['ESA', 'Atmospheric research satellite'],
  ['NOAA', 'Weather monitoring satellite'], ['JAXA', 'Earth observation satellite'],
  ['SES', 'Communications demonstration'], ['Intelsat', 'Orbital relay demonstration'],
  ['Eutelsat', 'Communications research payload'], ['Iridium', 'Communications satellite'],
  ['US government', 'Earth observation payload'], ['University consortium', 'Research satellite'],
];
