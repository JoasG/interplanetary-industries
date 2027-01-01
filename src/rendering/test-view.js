import * as THREE from 'three';
import { groundTests, technologies } from '../data/research.js';
import { testSeconds } from '../systems/ground-testing.js';
import { earthLayout } from '../worlds/earth-layout.js';
import { cylinder } from './model-tools.js';
import { eventCloud } from './event-cloud.js';

export function groundTestEffect(test) {
  const { elapsed, result, type } = test;
  const fire = groundTests[type].fire;
  const end = testSeconds(test);
  const cutoff = result === 'success' ? end - .55 :
    result === 'failure' && type === 'ignition' ? .64 : end * .66;
  const unstable = result !== 'success';
  const strength = fire && elapsed > .4 && elapsed < cutoff ?
    .7 + (unstable ? .24 : .1) * Math.sin(elapsed * 37) : 0;
  const failure = result === 'failure' && elapsed >= cutoff;
  const effect = failure && fire && type !== 'ignition' ? 'burst' :
    (fire && elapsed > .4 || type === 'pressure' && elapsed > (unstable ? 1 : end - 2) ||
      type === 'structural' && failure) ? 'vent' : null;
  const tilt = type === 'structural' && unstable ?
    Math.min(1, elapsed / cutoff) ** 3 * (failure ? .16 : .025) : .004 * strength * Math.sin(elapsed * 48);
  return { strength, effect, tilt, age: failure ? elapsed - cutoff : elapsed };
}

export function createTestView(scene, materials) {
  const bodies = new Map();
  const meshes = new Map();

  function model(kind) {
    if (meshes.has(kind)) return meshes.get(kind).clone();
    const model = new THREE.Group();
    const length = { engine: 2.4, vacuum: 3.2, first: 26, second: 10 }[kind];
    const radius = length > 4 ? 1.83 : .58;
    cylinder(model, materials.silver, radius, radius, length, 0, length / 2, 0);
    cylinder(model, materials.dark, radius * .9, length > 4 ? radius * .82 : radius * 1.45, .8, 0, .38, 0);
    for (const y of [length * .25, length * .83]) cylinder(model, materials.steel, radius * 1.02, radius * 1.02, .10, 0, y, 0);
    meshes.set(kind, model);
    return model.clone();
  }

  function addBody(site) {
    const group = new THREE.Group();
    group.position.set(site.x, site.y, site.z);
    group.userData.facility = site.parentId ?? site.id;
    scene.add(group);
    const stage = group.userData.facility === 'stage_test';
    const center = new THREE.Vector3(site.x, site.y + (stage ? 12 : 5), site.z);
    const glow = new THREE.Mesh(new THREE.ConeGeometry(stage ? 2 : .8, stage ? 7 : 3.8, 14),
      new THREE.MeshBasicMaterial({ color: 0xffc36e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, stage ? 2 : 1.7, stage ? 3.2 : 2);
    group.add(glow);
    const cloud = eventCloud(group, stage ? 2.3 : 1);
    const body = { group, center, glow, cloud };
    bodies.set(site.id, body);
    return body;
  }

  return {
    render(state, followId) {
      let tracking, changed = false;
      const active = new Map();
      for (const test of state.groundTests) if (test.phase === 'running') active.set(test.position, test);
      for (const [position, test] of active) {
        const site = earthLayout[position] ?? state.expansions.find(item => item.id === position);
        const body = bodies.get(position) ?? addBody(site);
        body.group.visible = true;
        const kind = technologies[test.technology].art;
        if (body.kind !== kind) {
          if (body.article) body.group.remove(body.article);
          const article = model(kind);
          article.position.set(0, test.stand === 'stage_test' ? 3.4 : 3.2, test.stand === 'stage_test' ? -4.7 : -.5);
          body.group.add(article);
          Object.assign(body, { article, kind });
        }
        const { strength, effect, tilt, age } = groundTestEffect(test);
        body.glow.visible = strength > 0;
        body.glow.material.opacity = strength;
        body.glow.scale.setScalar(Math.max(.1, strength));
        body.article.rotation.z = tilt;
        body.cloud.update(0, test.type === 'pressure' ? 8 : 2, 2, age, effect, Boolean(effect));
        body.id = test.id;
        body.test = test;
        if (test.id === followId) tracking = body;
        changed = true;
      }
      for (const [position, body] of bodies) if (!active.has(position) && body.group.visible) {
        body.group.visible = false;
        body.id = undefined;
        changed = true;
      }
      return { tracking, changed };
    },
    bodyForTest: id => [...bodies.values()].find(body => body.id === id),
    nearbySound(position) {
      let level = 0;
      for (const body of bodies.values()) if (body.id) {
        const distance = position.distanceTo(body.center);
        const fire = groundTests[body.test.type].fire;
        const attenuation = Math.max(0, 1 - distance / (fire ? 430 : 200));
        level = Math.max(level, attenuation ** 2 * (body.glow.visible ? .84 : fire ? .14 : .25));
      }
      return level;
    },
  };
}
