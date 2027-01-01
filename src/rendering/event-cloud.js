import * as THREE from 'three';
import { seeded } from './model-tools.js';

export function eventCloud(parent, scale = 1) {
  const cloud = new THREE.Group();
  parent.add(cloud);
  const ball = new THREE.SphereGeometry(1, 8, 6);
  const haze = new THREE.MeshBasicMaterial({ color: 0x9da7a8, transparent: true, opacity: .20, depthWrite: false });
  const hot = new THREE.MeshBasicMaterial({ color: 0xff9140, blending: THREE.AdditiveBlending,
    transparent: true, opacity: .85, depthWrite: false, toneMapped: false });
  const random = seeded(476);
  const particles = Array.from({ length: 14 }, (_, i) => {
    const puff = new THREE.Mesh(ball, haze);
    cloud.add(puff);
    return { puff, x: (random() - .5) * 2, y: random(), z: random(), offset: i / 14 };
  });
  return {
    update(x, y, z, time, type, visible) {
      cloud.visible = visible;
      if (!visible) return;
      cloud.position.set(x, y, z);
      const burst = type === 'burst';
      for (const { puff, x: dx, y: lift, z: forward, offset } of particles) {
        const age = burst ? Math.max(0, time - offset * .28) : (time * .45 + offset) % 1;
        puff.material = burst && age < .24 ? hot : haze;
        puff.position.set(dx * age * scale * 5, lift * age * scale * 4, forward * age * scale * (burst ? 7 : 15));
        puff.scale.setScalar(scale * (.3 + age * (burst ? 5 : 2.7)));
        puff.visible = age > .02;
      }
    },
  };
}
