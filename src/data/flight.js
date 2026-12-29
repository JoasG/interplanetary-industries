export const phases = [
  ['rollout', 'Rollout to the pad', 5],
  ['erection', 'Vehicle erection', 4],
  ['fueling', 'Propellant loading', 3],
  ['countdown', 'Countdown', 3],
  ['liftoff', 'Liftoff', 5],
  ['ascent', 'Ascent', 12],
  ['meco', 'Main engine cutoff', 1],
  ['separation', 'Stage separation', 3],
  ['ignition', 'Second stage ignition', 3],
  ['fairing', 'Fairing separation', 3],
  ['orbit', 'Orbital flight', 10],
  ['seco', 'Second engine cutoff', 2],
  ['deployment', 'Payload deployment', 6],
].reduce((timeline, [id, label, duration]) => {
  const start = timeline.at(-1)?.end ?? 0;
  timeline.push({ id, label, duration, start, end: start + duration });
  return timeline;
}, []);

export const cues = Object.fromEntries(phases.map(phase => [phase.id, phase.start]));
export const sequenceSeconds = phases.at(-1).end;

export function phaseAt(elapsed) {
  return phases.find(phase => elapsed < phase.end) ?? { id: 'complete', label: 'Mission complete' };
}

export function telemetry(elapsed) {
  const keys = [[15, 0, 0, 0], [20, 2, 175, 20], [32, 75, 2150, 155], [36, 102, 2350, 174],
    [42, 155, 4250, 235], [52, 200, 7780, 535], [60, 200, 7780, 590]];
  const end = keys.findIndex(key => key[0] > elapsed);
  if (elapsed < cues.liftoff) return { altitude: 0, speed: 0, clock: elapsed - cues.liftoff };
  const b = keys[end === -1 ? keys.length - 1 : end];
  const a = keys[end === -1 ? keys.length - 2 : end - 1];
  const t = Math.min(1, (elapsed - a[0]) / (b[0] - a[0]));
  const [altitude, speed, clock] = a.slice(1).map((value, i) => value + (b[i + 1] - value) * t);
  return { altitude, speed, clock };
}
