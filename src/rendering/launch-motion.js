import * as THREE from 'three';
import { preparationMilestones, scenario } from '../data/scenario.js';
import { preparationProgress } from '../systems/operations.js';
import { earthLayout, launchRail } from '../worlds/earth-layout.js';

const pad = earthLayout.pad;
const retracted = -.25;
const horizontal = -Math.PI / 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export function ascent(seconds, target = new THREE.Vector3()) {
  const p = clamp((seconds - .60) / (scenario.flightSeconds - .60), 0, 1);
  return target.set(pad.x + 82 * p ** 2.5, launchRail.deckY + 36 * p + 780 * p ** 2.45, pad.z - 570 * p ** 2.9);
}

export function launchPose(state) {
  const mission = state.mission;
  const phase = mission?.phase;
  const visible = ['ready', 'assigned'].includes(state.vehicle?.status);
  let railZ = launchRail.hangarZ;
  let tilt = horizontal;
  let arm = horizontal;
  if (phase === 'preparing') {
    const progress = preparationProgress(state);
    railZ = lerp(launchRail.hangarZ, launchRail.padZ, smoothstep(progress, 0, preparationMilestones.rollout));
    tilt = lerp(horizontal, 0, smoothstep(progress, preparationMilestones.rollout, preparationMilestones.erection));
    arm = tilt;
    return { visible, railZ, tilt, arm, vapor: smoothstep(progress, preparationMilestones.erection, .90) };
  }
  if (['ready', 'countdown', 'flight'].includes(phase)) {
    railZ = launchRail.padZ;
    tilt = 0;
    arm = phase === 'flight' ? retracted : lerp(0, retracted,
      smoothstep(mission.countdownSeconds / scenario.countdownSeconds, .24, .82));
  }
  if (phase === 'success' || (phase === 'failed' && mission.flightSeconds > 0)) {
    if (!visible) {
      railZ = launchRail.padZ;
      arm = retracted;
    }
  }
  return { visible, railZ, tilt, arm, vapor: phase === 'ready' || phase === 'countdown' ? 1 : 0 };
}
