import * as THREE from 'three';
import { cues, sequenceSeconds } from '../data/flight.js';
import { launchRail } from '../worlds/earth-layout.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const horizontal = -Math.PI / 2;
export const railYaw = rail => -Math.atan2(rail.to[0] - rail.from[0], rail.to[1] - rail.from[1]);

// Integral of a smoothstep velocity ramp, continued at full speed beyond the ramp.
function rampDistance(time, start, end) {
  const x = clamp((time - start) / (end - start), 0, 1);
  return (end - start) * (x ** 3 - .5 * x ** 4) + Math.max(0, time - end);
}

export function ascent(seconds, target = new THREE.Vector3(), rail = launchRail) {
  const time = clamp(seconds, 0, sequenceSeconds - cues.liftoff);
  const downrange = 126 * rampDistance(time, 5, 36);
  const height = 145 * rampDistance(time, 0, 9) - 138 * rampDistance(time, 23, 42);
  return target.set(rail.to[0] + downrange, rail.deckY + height, rail.to[1] - downrange * .16);
}

const up = new THREE.Vector3(0, 1, 0);
const direction = new THREE.Vector3();
const yaw = new THREE.Quaternion();

export function ascentOrientation(time, rail, target) {
  const east = 126 * smoothstep(time, 5, 36);
  const vertical = 145 * smoothstep(time, 0, 9) - 138 * smoothstep(time, 23, 42);
  direction.set(east, vertical, -east * .16);
  if (!direction.lengthSq()) direction.copy(up);
  return target.setFromUnitVectors(up, direction.normalize()).multiply(yaw.setFromAxisAngle(up, railYaw(rail)));
}

export function launchPose(mission, rail = launchRail) {
  const elapsed = mission?.elapsed ?? 0;
  const visible = Boolean(mission);
  const longVehicle = mission?.type === 'falcon-9-v1-1';
  const railProgress = smoothstep(elapsed, 0, cues.erection);
  const tilt = lerp(horizontal, 0, smoothstep(elapsed, cues.erection, cues.fueling));
  const arm = tilt - .25 * smoothstep(elapsed, cues.countdown + 1, cues.liftoff);
  const vapor = smoothstep(elapsed, cues.fueling, cues.countdown) * (1 - smoothstep(elapsed, cues.liftoff, cues.liftoff + .5));
  // The longer fairing reaches the portal before rollout starts.
  const door = (longVehicle ? 1 : smoothstep(elapsed, 0, .6)) * (1 - smoothstep(railProgress, .52, .83));
  return {
    visible, railProgress, tilt, arm, vapor, door,
    x: lerp(rail.from[0], rail.to[0], railProgress),
    z: lerp(rail.from[1], rail.to[1], railProgress),
    y: rail.deckY + (longVehicle ? -.68 * Math.sin(tilt) : 0), deckY: rail.deckY, yaw: railYaw(rail),
  };
}
