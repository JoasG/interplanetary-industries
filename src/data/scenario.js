export const scenario = {
  calendarStart: '2010-06-07T08:00:00Z',
  startingCash: 95_000_000,
  initialSeed: 20100607,
  minutesPerSecond: 12,
  timeSpeeds: [0, 1, 5, 20],
  countdownSeconds: 6,
  countdownMinutes: 1,
  flightSeconds: 15,
  flightMinutes: 9,
  autosaveSeconds: 20,
  activityLimit: 40,
};

export const vehicles = {
  'falcon-9-v1': {
    id: 'falcon-9-v1',
    name: 'Falcon 9 v1.0',
    description: 'Two-stage expendable launch vehicle',
    heightM: 47.0,
    coreDiameterM: 3.66,
    maxPayloadKg: 8_500,
    manufacturingCost: 38_000_000,
    manufacturingMinutes: 720,
  },
};

export const preparationPlans = {
  standard: { label: 'Standard checks', cost: 7_500_000, minutes: 180, reliability: 0.94 },
  extended: { label: 'Extended checks', cost: 8_500_000, minutes: 300, reliability: 0.99 },
};

// Milestones as a fraction of the booked preparation time.
export const preparationMilestones = { rollout: 0.48, erection: 0.72 };

export const contracts = {
  'coastal-imaging': {
    id: 'coastal-imaging', client: 'Meridian Earth Systems', name: 'Earth observation satellite',
    orbit: 'Low Earth orbit', massKg: 1_280, award: 61_000_000, deadlineMinutes: 1_440,
    handlingMinutes: 0, handlingCost: 0, plans: ['standard', 'extended'],
    requirement: 'Standard payload processing',
  },
  'ocean-research': {
    id: 'ocean-research', client: 'National Ocean Research Agency', name: 'Ocean research mission',
    orbit: 'Low Earth orbit', massKg: 2_450, award: 68_500_000, deadlineMinutes: 1_080,
    handlingMinutes: 45, handlingCost: 600_000, plans: ['extended'],
    requirement: 'Extended instrument checks',
  },
  'telecom-relay': {
    id: 'telecom-relay', client: 'Atlantic Relay Services', name: 'Commercial relay satellite',
    orbit: 'Low Earth orbit', massKg: 5_800, award: 79_000_000, deadlineMinutes: 600,
    handlingMinutes: 90, handlingCost: 2_000_000, plans: ['extended'],
    requirement: 'Heavy payload handling and extended checks',
  },
};

export const defaultContractId = 'coastal-imaging';

export const facilities = {
  pad: { name: 'Launch Complex 01', role: 'Falcon 9 pad & transporter erector', code: 'LC-01' },
  assembly: { name: 'Horizontal Integration', role: 'Payload and vehicle integration', code: 'HIF-01' },
  propellant: { name: 'Propellant Farm', role: 'Ground storage & supply', code: 'GSE-01' },
  factory: { name: 'Bayline Manufacturing', role: 'Stages, structures & final assembly', code: 'MFG-01' },
  test: { name: 'Palmetto Engine Range', role: 'Merlin engine acceptance testing', code: 'ETS-01' },
};
