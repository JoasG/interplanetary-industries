import * as THREE from 'three';
import { cues } from '../data/flight.js';
import { earthLayout, launchRail } from '../worlds/earth-layout.js';
import { ascent } from './launch-motion.js';
import { seeded } from './model-tools.js';

export function makeLiftoff(scene, rocket) {
  const count = 430;
  const random = seeded(448);
  const particles = Array.from({ length: count }, (_, i) => ({
    delay: i / count, radial: random(), angle: random() * Math.PI * 2,
    breeze: random() - .5, brightness: .46 + random() * .28,
  }));
  const positions = new Float32Array(count * 3);
  const shades = new Float32Array(count * 3);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('shade', new THREE.BufferAttribute(shades, 3));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('diameter', new THREE.BufferAttribute(sizes, 1));

  const smoke = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { viewport: { value: 720 } },
    vertexShader: `
      attribute float diameter, alpha;
      attribute vec3 shade;
      varying vec3 vShade;
      varying float vAlpha;
      uniform float viewport;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(diameter * viewport / max(1.0, -mv.z), 1.0, 132.0);
        vShade = shade;
        vAlpha = alpha;
      }
    `,
    fragmentShader: `
      varying vec3 vShade;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float falloff = max(0.0, 1.0 - dot(p, p));
        gl_FragColor = vec4(vShade * (1.0 + .26 * p.y), falloff * falloff * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false,
  }));
  smoke.frustumCulled = false;
  smoke.visible = false;
  scene.add(smoke);

  const plume = new THREE.Group();
  rocket.add(plume);
  for (const [width, length, color, opacity] of [
    [1.52, 17.5, 0xee742c, .73], [1.12, 13.7, 0xffb747, .92], [.77, 8.1, 0xfff0d7, 1],
  ]) {
    const shape = [[0, -length], [width * .34, -length * .85],
      [width * .83, -length * .61], [width, -length * .33], [width * .68, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    plume.add(new THREE.Mesh(new THREE.LatheGeometry(shape, 20), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })));
  }

  const source = new THREE.Vector3();
  const glow = new THREE.PointLight(0xffae51, 35, 22, 2);
  glow.position.y = -1.6;
  plume.add(glow);
  const vent = new THREE.Vector3(earthLayout.pad1.x + 1.85, launchRail.deckY + 32, earthLayout.pad1.z);
  let stamp = '';

  return {
    resize(height) { smoke.material.uniforms.viewport.value = height; },

    update(seconds, vapor, time, maxParticles, plumeY) {
      const burning = seconds !== null && (seconds < cues.meco - cues.liftoff ||
        (seconds >= cues.ignition - cues.liftoff && seconds < cues.seco - cues.liftoff));
      const key = `${seconds}|${vapor ? time : 0}|${maxParticles}`;
      if (key === stamp) return;
      stamp = key;
      plume.visible = burning;
      smoke.visible = (burning && seconds < cues.meco - cues.liftoff) || vapor > .02;
      if (burning) {
        plume.position.y = plumeY;
        const scale = plumeY > 0 ? .43 : 1;
        plume.scale.set(scale * (1 + .095 * Math.sin(seconds * 49)),
          scale * (.34 + .73 * Math.min(seconds, 1.1) + .13 * Math.sin(seconds * 29)), scale);
      }
      if (!smoke.visible) return;
      const amount = burning ? maxParticles : Math.floor(maxParticles * .35);
      geometry.setDrawRange(0, amount);
      const age = seconds ?? time;

      for (let i = 0; i < amount; i++) {
        const particle = particles[Math.floor(i * count / amount)];
        const j = i * 3;
        if (!burning) {
          const cycle = (time * .38 + particle.delay * 3) % 1;
          const rootY = i < amount * .64 ? vent.y : launchRail.deckY + .8;
          positions[j] = vent.x + cycle * 9.5 + particle.breeze * (1 + cycle * 5);
          positions[j + 1] = rootY - cycle * 3.1 + Math.cos(particle.angle) * (cycle * 1.3);
          positions[j + 2] = vent.z + Math.sin(particle.angle) * cycle * 4.1;
          sizes[i] = 2.8 + cycle * 4.1;
          alphas[i] = Math.sin(cycle * Math.PI) * .086 * vapor;
          shades[j] = .68; shades[j + 1] = .71; shades[j + 2] = .73;
          continue;
        }
        const ground = i % 3 !== 2;
        const birth = particle.radial * (ground ? 5.8 : cues.meco - cues.liftoff);
        const lifetime = age - birth;

        if (lifetime < 0 || lifetime > 9) {
          alphas[i] = 0;
          sizes[i] = 0;
          continue;
        }
        ascent(ground ? 0 : birth, source);
        const spread = ground ? lifetime * 9.9 + 1.1 : lifetime * 1.8;
        const radial = spread * (.28 + particle.radial * .85);
        positions[j] = source.x + Math.cos(particle.angle) * radial + lifetime * 2.7;
        positions[j + 1] = ground ? earthLayout.pad1.y + 1.9 + lifetime * (.91 + particle.radial * 1.73)
          : Math.max(2.4, source.y - 7 - lifetime * (3.3 - particle.radial));
        positions[j + 2] = source.z + Math.sin(particle.angle) * radial + lifetime * (ground ? -3.6 : 1.1);
        sizes[i] = (ground ? 7 : 3.4) + lifetime * (ground ? 4.9 : 2.3) + particle.radial * 7;
        alphas[i] = Math.min(1, lifetime * 4) * (1 - lifetime / 9) ** 2 * (ground ? .45 : .31);
        shades[j] = particle.brightness + (ground ? .095 : 0);
        shades[j + 1] = particle.brightness + .02;
        shades[j + 2] = particle.brightness - (ground ? .054 : .005);
      }
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true;
    },
  };
}
