import * as THREE from 'three';
import { falcon, vehicles } from '../data/vehicles.js';
import { cues } from '../data/flight.js';
import { missionFailures } from '../systems/reliability.js';
import { eventCloud } from './event-cloud.js';
import { railForPad } from '../worlds/earth-layout.js';
import { buildFalcon } from './falcon.js';
import { ascent, ascentOrientation, launchPose } from './launch-motion.js';
import { makeLiftoff } from './liftoff.js';

export function createLaunchView(scene, ground, materials, setDoor, initialEffectSize) {
  let time = 0, lastPose = null, effectSize = initialEffectSize;
  const flight = new THREE.Group();
  scene.add(flight);
  const bodies = new Map();
  function configureBody(body, type) {
    let variant = body.variants.get(type);
    if (!variant) {
      const craft = buildFalcon(flight, materials, ground, vehicles[type]);
      craft.rocket.userData.facility = 'pad1';
      const effects = makeLiftoff(flight, craft.rocket);
      effects.resize(effectSize);
      variant = { craft, effects };
      body.variants.set(type, variant);
      flight.traverse(object => object.isLight ? object.layers.enable(1) : object.layers.set(1));
    }
    if (body.craft && body.craft !== variant.craft) {
      body.craft.hide();
      body.effects.update(null, 0, time, 0, 0, body.rail);
    }
    Object.assign(body, variant, { type, key: undefined });
  }

  function addBody(id, site) {
    const body = { variants: new Map(), burst: eventCloud(flight, 7), rail: railForPad(site), center: new THREE.Vector3() };
    configureBody(body, falcon.id);
    bodies.set(id, body);
    return body;
  }
  const first = addBody('pad1');

  function resize(size) {
    effectSize = size;
    for (const body of bodies.values()) for (const variant of body.variants.values()) variant.effects.resize(size);
  }

  function render(state, seconds, effectQuality, followId) {
    const secondPad = state.expansions.find(site => site.parentId === 'pad1');
    if (secondPad && !bodies.has(secondPad.id)) addBody(secondPad.id, secondPad);
    if (state.speed) time += seconds;
    let moved = false, needsRender = false, tracking;
    for (const [id, body] of bodies) {
      const exists = id === 'pad1' || id === secondPad?.id;
      const mission = state.missions.find(item => item.status === 'active' && item.padId === id);
      const type = mission?.type ?? falcon.id;
      if (body.type !== type) configureBody(body, type);
      const { craft, effects, rail, center } = body;
      const { rocket } = craft;
      const elapsed = mission?.elapsed ?? 0;
      const flying = elapsed >= cues.liftoff;
      const failure = missionFailures[mission?.cause];
      const fault = failure && elapsed >= failure.time;
      const aborted = mission?.outcome === 'abort' && elapsed >= cues.liftoff - .72;
      const destroyed = fault && failure.effect === 'breakup';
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
        const stage = craft.stage(elapsed, { payload: !mission?.testFlight,
          holdBooster: mission?.cause === 'separation', holdFairing: mission?.cause === 'fairing' });
        body.plumeY = stage.plumeY;
        if (flying) {
          const flightTime = (fault ? failure.time + (elapsed - failure.time) * .28 : elapsed) - cues.liftoff;
          ascent(flightTime, rocket.position, rail);
          ascentOrientation(flightTime, rail, rocket.quaternion);
        }
        center.set(0, stage.trackingY, 0).applyQuaternion(rocket.quaternion).add(rocket.position);
        if (destroyed && elapsed - failure.time > .22) rocket.visible = false;
        body.burst.update(center.x, center.y, center.z, destroyed ? elapsed - failure.time : 0, 'burst', destroyed);
        moved = needsRender = true;
      }
      if (mission && mission.id === followId) tracking = { center, rocket, flying };
      effects.update(mission ? elapsed : null, pose.vapor, time, effectQuality, body.plumeY, rail, Boolean(fault || aborted));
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
