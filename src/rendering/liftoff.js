import * as THREE from 'three';
import { cues } from '../data/flight.js';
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
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float diameter, alpha;
      attribute vec3 shade;
      varying vec3 vShade;
      varying float vAlpha;
      uniform float viewport;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
        gl_PointSize = clamp(diameter * viewport / max(1.0, -mv.z), 1.0, 132.0);
        vShade = shade;
        vAlpha = alpha;
      }
    `,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      varying vec3 vShade;
      varying float vAlpha;
      void main() {
        #include <logdepthbuf_fragment>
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
  const vent = new THREE.Vector3();
  let stamp = '';

  return {
    resize(height) { smoke.material.uniforms.viewport.value = height; },

    update(elapsed, vapor, time, maxParticles, plumeY, rail, shutdown = false) {
      const seconds = elapsed === null ? null : elapsed - cues.liftoff;
      const preIgnition = seconds !== null && seconds >= -.75;
      const main = preIgnition && elapsed < cues.meco + .35;
      const vacuum = elapsed !== null && elapsed >= cues.ignition && elapsed < cues.seco + .45;
      const strength = main ? THREE.MathUtils.smoothstep(seconds, -.75, .75) *
        (1 - THREE.MathUtils.smoothstep(elapsed, cues.meco, cues.meco + .35)) :
        vacuum ? THREE.MathUtils.smoothstep(elapsed, cues.ignition, cues.ignition + .65) *
        (1 - THREE.MathUtils.smoothstep(elapsed, cues.seco, cues.seco + .45)) : 0;
      const key = `${elapsed}|${vapor ? time : 0}|${maxParticles}|${rail.deckY}`;
      if (key === stamp) return;
      stamp = key;
      vent.set(rail.to[0] + 1.85, rail.deckY + 32, rail.to[1]);
      plume.visible = !shutdown && strength > .001;
      const exhaustSmoke = preIgnition && elapsed < cues.meco + 9;
      smoke.visible = exhaustSmoke || vapor > .02;
      if (plume.visible) {
        plume.position.y = plumeY;
        const scale = vacuum ? .58 : 1;
        plume.scale.setScalar(scale * (.42 + .58 * strength));
        plume.scale.y *= (.45 + .62 * strength) * (1 + .11 * Math.sin(elapsed * 29));
        glow.intensity = (vacuum ? 16 : 43) * strength;
        for (const layer of plume.children) if (layer.isMesh) layer.material.opacity = strength;
      }
      if (!smoke.visible) return;
      const amount = exhaustSmoke ? maxParticles : Math.floor(maxParticles * .35);
      geometry.setDrawRange(0, amount);
      const age = (seconds ?? 0) + .75;

      for (let i = 0; i < amount; i++) {
        const particle = particles[Math.floor(i * count / amount)];
        const j = i * 3;
        if (!exhaustSmoke) {
          const cycle = (time * .38 + particle.delay * 3) % 1;
          const rootY = i < amount * .64 ? vent.y : rail.deckY + .8;
          positions[j] = vent.x + cycle * 9.5 + particle.breeze * (1 + cycle * 5);
          positions[j + 1] = rootY - cycle * 3.1 + Math.cos(particle.angle) * (cycle * 1.3);
          positions[j + 2] = vent.z + Math.sin(particle.angle) * cycle * 4.1;
          sizes[i] = 2.8 + cycle * 4.1;
          alphas[i] = Math.sin(cycle * Math.PI) * .086 * vapor;
          shades[j] = .68; shades[j + 1] = .71; shades[j + 2] = .73;
          continue;
        }
        const ground = i % 3 !== 2;
        const birth = particle.radial * (ground ? 5.8 : cues.meco - cues.liftoff + .75);
        const lifetime = age - birth;

        if (lifetime < 0 || lifetime > 9) {
          alphas[i] = 0;
          sizes[i] = 0;
          continue;
        }
        ascent(ground ? 0 : birth - .75, source, rail);
        const spread = ground ? lifetime * 9.9 + 1.1 : lifetime * 1.8;
        const radial = spread * (.28 + particle.radial * .85);
        positions[j] = source.x + Math.cos(particle.angle) * radial + lifetime * 2.7;
        positions[j + 1] = ground ? rail.deckY - .55 + lifetime * (.91 + particle.radial * 1.73)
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
