import * as THREE from 'three';
import { scenario } from '../data/scenario.js';
import { earthLayout, rocketBaseY } from '../worlds/earth-layout.js';
import { seeded } from './model-tools.js';

export function ascent(seconds, target = new THREE.Vector3()) {
  const p = THREE.MathUtils.clamp((seconds - .65) / (scenario.flightSeconds - .65), 0, 1);
  const y = 33 * p + 780 * p ** 2.45;
  return target.set(earthLayout.pad.x + 82 * p ** 2.5, rocketBaseY + y, earthLayout.pad.z - 570 * p ** 2.9);
}

export function makeLiftoff(scene, rocket) {
  const count = 310;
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
        gl_FragColor = vec4(vShade * (1.0 + .14 * p.y), falloff * falloff * vAlpha);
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
    [1.32, 12.5, 0xe96726, .79], [.95, 10.1, 0xffb747, .92], [.68, 6.7, 0xffecd0, 1],
  ]) {
    const shape = [[0, -length], [width * .34, -length * .85],
      [width * .83, -length * .61], [width, -length * .33], [width * .68, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    plume.add(new THREE.Mesh(new THREE.LatheGeometry(shape, 20), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })));
  }

  const source = new THREE.Vector3();
  return {
    resize(height) { smoke.material.uniforms.viewport.value = height; },

    update(seconds, lowQuality) {
      plume.visible = seconds !== null;
      smoke.visible = seconds !== null;
      if (seconds === null) return;
      const amount = lowQuality ? 135 : count;
      geometry.setDrawRange(0, amount);
      plume.scale.set(1 + .11 * Math.sin(seconds * 49), .46 + .55 * Math.min(seconds, 1) + .13 * Math.sin(seconds * 29), 1);
      const age = Math.min(seconds, 13);
      for (let i = 0; i < amount; i++) {
        const particle = particles[Math.floor(i * count / amount)];
        const j = i * 3;
        const ground = i < amount * .51;
        const birth = ground ? particle.delay * 4.1 : particle.delay * scenario.flightSeconds;
        const lifetime = age - birth;
        if (lifetime < 0 || lifetime > 9) {
          alphas[i] = 0;
          sizes[i] = 0;
          continue;
        }
        ascent(ground ? 0 : birth, source);
        const spread = ground ? lifetime * 7.1 + 1 : lifetime * 2.9;
        const radial = spread * (.28 + particle.radial * .85);
        positions[j] = source.x + Math.cos(particle.angle) * radial + lifetime * 2.7;
        positions[j + 1] = ground ? 2.6 + lifetime * (1.2 + particle.radial * 2.1)
          : Math.max(2.4, source.y - 7 - lifetime * (3.3 - particle.radial));
        positions[j + 2] = source.z + Math.sin(particle.angle) * radial + lifetime * 1.5;
        sizes[i] = (ground ? 7 : 3.4) + lifetime * (ground ? 4.9 : 2.3) + particle.radial * 7;
        alphas[i] = Math.min(1, lifetime * 4) * (1 - lifetime / 9) ** 2 * (ground ? .29 : .25);
        shades[j] = particle.brightness + (ground ? .095 : 0);
        shades[j + 1] = particle.brightness + .02;
        shades[j + 2] = particle.brightness - (ground ? .054 : .005);
      }
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true;
    },
  };
}
