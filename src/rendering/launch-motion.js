import * as THREE from 'three';
import { preparationMilestones, scenario } from '../data/scenario.js';
import { preparationProgress } from '../systems/operations.js';
import { earthLayout, launchRail } from '../worlds/earth-layout.js';

const pad = earthLayout.pad1;
const retracted = -.25;
const horizontal = -Math.PI / 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export const railYaw = -Math.atan2(launchRail.to[0] - launchRail.from[0], launchRail.to[1] - launchRail.from[1]);
export const stageSeparationFraction = .61;

export function ascent(seconds, target = new THREE.Vector3()) {
  const p = clamp((seconds - .60) / (scenario.flightSeconds - .60), 0, 1);
  return target.set(pad.x + 485 * p ** 2.75, launchRail.deckY + 36 * p + 880 * p ** 2.42, pad.z - 49 * p ** 2.6);
}

export function launchPose(state) {
  const mission = state.mission;
  const phase = mission?.phase;
  const visible = ['ready', 'assigned'].includes(state.vehicle?.status);
  let railProgress = 0, tilt = horizontal, arm = horizontal, vapor = 0, door = 0;
  if (phase === 'preparing') {
    const progress = preparationProgress(state);
    railProgress = smoothstep(progress, .06, preparationMilestones.rollout);
    tilt = lerp(horizontal, 0, smoothstep(progress, preparationMilestones.rollout, preparationMilestones.erection));
    arm = tilt;
    vapor = smoothstep(progress, preparationMilestones.erection, .90);
    door = smoothstep(progress, 0, .06) * (1 - smoothstep(railProgress, .52, .83));
  } else if (['ready', 'countdown', 'flight'].includes(phase)) {
    railProgress = 1;
    tilt = 0;
    arm = phase === 'flight' ? retracted : lerp(0, retracted,
      smoothstep(mission.countdownSeconds / scenario.countdownSeconds, .24, .82));
    vapor = phase === 'flight' ? 0 : 1;
  } else if (!visible && mission?.flightSeconds > 0) {
    railProgress = 1;
    arm = retracted;
  }
  return {
    visible, railProgress, tilt, arm, vapor, door,
    x: lerp(launchRail.from[0], launchRail.to[0], railProgress),
    z: lerp(launchRail.from[1], launchRail.to[1], railProgress),
  };
}
