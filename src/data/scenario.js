export const scenario = {
  calendarStart: '2010-06-07T08:00:00Z',
  startingCash: 95_000_000,
  initialSeed: 20100607,
  minutesPerSecond: 12,
  timeSpeeds: [0, 1, 5, 20],
  flightSeconds: 13,
  flightMinutes: 9,
  autosaveSeconds: 20,
  activityLimit: 40,
};

export const vehicles = {
  'falcon-9-v1': {
    id: 'falcon-9-v1',
    name: 'Falcon 9 v1.0',
    description: 'Two-stage expendable launch vehicle',
    heightM: 54.9,
    coreDiameterM: 3.66,
    fairingDiameterM: 5.2,
    maxPayloadKg: 8_500,
    replacementCost: 38_000_000,
    assemblyMinutes: 720,
  },
};

export const contract = {
  id: 'coastal-imaging',
  client: 'Meridian Earth Systems',
  name: 'Earth observation satellite',
  orbit: 'Low Earth orbit',
  massKg: 1_280,
  award: 61_000_000,
  deadlineMinutes: 1_440,
  checks: {
    standard: { label: 'Standard checks', cost: 7_500_000, minutes: 180, reliability: 0.94 },
    extended: { label: 'Extended checks', cost: 8_500_000, minutes: 300, reliability: 0.99 },
  },
};

export const facilities = {
  pad: { name: 'Launch Complex 01', role: 'Launch pad & integration', code: 'LC-01' },
  assembly: { name: 'Vehicle Integration', role: 'Horizontal assembly hangar', code: 'HIF-01' },
  propellant: { name: 'Propellant Farm', role: 'Ground storage & supply', code: 'GSE-01' },
};
