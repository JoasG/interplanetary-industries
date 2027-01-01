import { cues } from '../data/flight.js';
import { generations, technologies } from '../data/research.js';
import { componentReliability, flightExperience, systemLimit } from '../data/development.js';
import { vehicles } from '../data/vehicles.js';
import { installedParts } from './hardware.js';
import { componentTerms, latestQualified, releaseRevision, standardSystems } from './revisions.js';
import { random } from './contracts.js';
import { reliabilityRange } from './research.js';

export const missionFailures = {
  firstPropulsion: { name: 'First-stage propulsion failure', time: 25, effect: 'cutoff', subsystem: 'First-stage propulsion' },
  firstStructure: { name: 'First-stage structural failure', time: 27, effect: 'breakup', subsystem: 'First-stage structure' },
  separation: { name: 'Stage separation failure', time: cues.separation + 1.5, effect: 'hold', subsystem: 'Stage separation' },
  secondPropulsion: { name: 'Second-stage propulsion failure', time: 45, effect: 'cutoff', subsystem: 'Second-stage propulsion' },
  secondStructure: { name: 'Second-stage structural failure', time: 46, effect: 'breakup', subsystem: 'Second-stage structure' },
  fairing: { name: 'Fairing separation failure', time: cues.fairing + 1.5, effect: 'hold', subsystem: 'Fairing separation' },
  insertion: { name: 'Orbital insertion failure', time: cues.seco, effect: 'cutoff', subsystem: 'Orbital insertion' },
};

// At most one engine can be lost for the representative ascent. A separate
// common-mode factor captures shared stage hardware and early ascent exposure.
export function engineOutReliability(engines, tolerated = 1) {
  let chances = [1, ...Array(tolerated).fill(0)];
  for (const reliability of engines) {
    chances = chances.map((chance, losses) => chance * reliability + (chances[losses - 1] ?? 0) * (1 - reliability));
  }
  return chances.reduce((sum, chance) => sum + chance, 0);
}

export function vehicleProfile(state, vehicle, configuration = installedParts(state, vehicle)) {
  if (vehicle.profile && (vehicle.legacyProfile || !configuration.length)) return vehicle.profile;
  const recipe = Object.keys(vehicles[vehicle.type].recipe);
  const values = recipe.map(type => {
    const parts = configuration.filter(part => part.component === type);
    return parts.length ? parts.map(part => componentTerms(state, type, part.revision).reliability) :
      Array(vehicles[vehicle.type].recipe[type]).fill(componentTerms(state, type, vehicle.parts ? undefined : 1).reliability);
  });
  const [engines, [vacuum], [first], [second], [fairing]] = values;
  const systems = standardSystems(state, vehicle.type, vehicle.revision);
  return {
    abort: systems.abort, firstPropulsion: systems.common * engineOutReliability(engines),
    firstStructure: first, separation: systems.separation, secondPropulsion: vacuum,
    secondStructure: second, fairing, insertion: systems.insertion,
  };
}

export const vehicleReliability = profile => Object.values(profile).reduce((total, probability) => total * probability, 1);

export function vehicleEstimate(state, vehicle) {
  const integration = generations[vehicle.type].integration;
  const data = (vehicle.type === 'falcon-9-v1' ? 45 : 12) + (state.knowledge[integration] ?? 0);
  return reliabilityRange(vehicleReliability(vehicleProfile(state, vehicle)), data, vehicle.serial ?? vehicle.vehicleSerial);
}

export function sampleMission(state, profile, forced) {
  const keys = ['abort', ...Object.keys(missionFailures)];
  if (forced === 'success') return { outcome: 'success' };
  const failed = forced ?? keys.find(key => random(state) >= profile[key]);
  if (!failed) return { outcome: 'success' };
  if (failed === 'abort') return { outcome: 'abort' };
  return { outcome: 'failure', cause: failed };
}

export function recordFlightKnowledge(state, mission) {
  if (mission.experience !== undefined || !mission.flight || mission.outcome === 'abort') return;
  const generation = generations[mission.type];
  const tested = state.flightTested[mission.type];
  const firstSuccess = mission.testFlight && !tested && mission.outcome === 'success';
  const reduction = firstSuccess ? flightExperience.firstSuccess :
    mission.testFlight && !tested ? flightExperience.earlyFailure : flightExperience.standard;
  if (firstSuccess) state.flightTested[mission.type] = true;
  const exposure = mission.outcome === 'failure' ? missionFailures[mission.cause].time : cues.deployment;
  const observation = {
    engine: cues.liftoff, first: cues.liftoff, second: cues.ignition,
    vacuum: cues.ignition, fairing: cues.fairing,
  };
  const gain = mission.testFlight ? 10 : 4;
  const improved = [];
  for (const id of Object.keys(vehicles[mission.type].recipe)) {
    if (exposure < observation[technologies[id].art] || !latestQualified(state, id)) continue;
    const current = state.knowledge[id] ?? 0;
    state.knowledge[id] = Math.min(140, current + gain * (1 - current / 145));
    const { reliability } = componentTerms(state, id);
    const next = advanceReliability(reliability, componentReliability[id][1], reduction);
    if (next > reliability) {
      releaseRevision(state, id, { reliability: next });
      improved.push(id);
    }
  }
  const integration = generation.integration;
  const current = state.knowledge[integration] ?? 0;
  state.knowledge[integration] = Math.min(140, current + gain * (1 - current / 145));
  const before = standardSystems(state, mission.type, latestQualified(state, integration)?.number);
  const operated = { abort: cues.liftoff, common: cues.liftoff, separation: cues.separation, insertion: cues.seco };
  const systems = Object.fromEntries(Object.entries(before).map(([system, reliability]) => [system,
    exposure >= operated[system] ? advanceReliability(reliability, systemLimit[system], reduction) : reliability]));
  if (Object.keys(systems).some(key => before[key] !== systems[key])) {
    releaseRevision(state, integration, { systems });
    improved.push(integration);
  }
  mission.data = gain;
  mission.experience = { reduction, improved };
}

export function advanceReliability(current, limit, reduction) {
  return Math.max(current, Math.min(limit, current + (1 - current) * reduction));
}
