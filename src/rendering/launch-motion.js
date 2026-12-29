import * as THREE from 'three';
import { cues, sequenceSeconds } from '../data/flight.js';
import { earthLayout, launchRail } from '../worlds/earth-layout.js';
import { activeMission } from '../systems/operations.js';

const pad = earthLayout.pad1;
const horizontal = -Math.PI / 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export const railYaw = -Math.atan2(launchRail.to[0] - launchRail.from[0], launchRail.to[1] - launchRail.from[1]);

export function ascent(seconds, target = new THREE.Vector3()) {
  const p = clamp(seconds / (sequenceSeconds - cues.liftoff), 0, 1);
  const height = 72 * smoothstep(p, 0, .26) + 3750 * smoothstep(p, .13, .78);
  return target.set(pad.x + 1850 * p ** 2.1, launchRail.deckY + height, pad.z - 300 * p ** 2);
}

export function launchPose(state) {
  const mission = activeMission(state);
  const elapsed = mission?.elapsed ?? 0;
  const visible = Boolean(mission);
  const railProgress = smoothstep(elapsed, 0, cues.erection);
  const tilt = lerp(horizontal, 0, smoothstep(elapsed, cues.erection, cues.fueling));
  const arm = tilt - .25 * smoothstep(elapsed, cues.countdown + 1, cues.liftoff);
  const vapor = smoothstep(elapsed, cues.fueling, cues.countdown) * (1 - smoothstep(elapsed, cues.liftoff, cues.liftoff + .5));
  const door = smoothstep(elapsed, 0, .6) * (1 - smoothstep(railProgress, .52, .83));
  return {
    visible, railProgress, tilt, arm, vapor, door,
    x: lerp(launchRail.from[0], launchRail.to[0], railProgress),
    z: lerp(launchRail.from[1], launchRail.to[1], railProgress),
  };
}
