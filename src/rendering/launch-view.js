import * as THREE from 'three';
import { cues } from '../data/flight.js';
import { railForPad } from '../worlds/earth-layout.js';
import { buildFalcon } from './falcon.js';
import { ascent, ascentOrientation, launchPose } from './launch-motion.js';
import { makeLiftoff } from './liftoff.js';

export function createLaunchView(scene, ground, materials, setDoor, initialEffectSize) {
  let time = 0, lastPose = null, effectSize = initialEffectSize;
  const flight = new THREE.Group();
  scene.add(flight);
  const bodies = new Map();
  function addBody(id, site) {
    const craft = buildFalcon(flight, materials, ground);
    craft.rocket.userData.facility = 'pad1';
    const effects = makeLiftoff(flight, craft.rocket);
    effects.resize(effectSize);
    const body = { craft, effects, rail: railForPad(site), center: new THREE.Vector3() };
    bodies.set(id, body);
    flight.traverse(object => object.isLight ? object.layers.enable(1) : object.layers.set(1));
    return body;
  }
  const first = addBody('pad1');

  function resize(size) {
    effectSize = size;
    for (const body of bodies.values()) body.effects.resize(size);
  }

  function render(state, seconds, effectQuality, followId) {
    const secondPad = state.expansions.find(site => site.parentId === 'pad1');
    if (secondPad && !bodies.has(secondPad.id)) addBody(secondPad.id, secondPad);
    if (state.speed) time += seconds;
    let moved = false, needsRender = false, tracking;
    for (const [id, body] of bodies) {
      const { craft, effects, rail, center } = body;
      const { rocket } = craft;
      const exists = id === 'pad1' || id === secondPad?.id;
      const mission = state.missions.find(item => item.status === 'active' && item.padId === id);
      const elapsed = mission?.elapsed ?? 0;
      const flying = elapsed >= cues.liftoff;
      const pose = launchPose(mission, rail);
      if (body === first) {
        lastPose = pose;
        setDoor(pose.door);
      }
      body.mission = mission;
      const key = `${exists}|${mission?.id}|${elapsed}`;
      if (key !== body.key) {
        body.key = key;
        craft.positionOnRail(pose);
        if (!exists) craft.hideGround();
        const stage = craft.stage(elapsed);
        body.plumeY = stage.plumeY;
        if (flying) {
          const flightTime = elapsed - cues.liftoff;
          ascent(flightTime, rocket.position, rail);
          ascentOrientation(flightTime, rail, rocket.quaternion);
        }
        center.set(0, stage.trackingY, 0).applyQuaternion(rocket.quaternion).add(rocket.position);
        moved = needsRender = true;
      }
      if (mission && mission.id === followId) tracking = { center, rocket, flying };
      effects.update(mission ? elapsed : null, pose.vapor, time, effectQuality, body.plumeY, rail);
      if (state.speed && pose.vapor) needsRender = true;
    }
    return { moved, needsRender, tracking };
  }

  return {
    resize,
    render,
    bodyForMission: id => [...bodies.values()].find(body => body.mission?.id === id),
    visibleRockets: () => [...bodies.values()].map(body => body.craft.rocket).filter(rocket => rocket.visible),
    transporterPose: () => lastPose,
  };
}
