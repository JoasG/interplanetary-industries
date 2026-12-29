import * as THREE from 'three';
import { shoreline } from '../worlds/earth-terrain.js';

export const haze = 0xb7cad0;
export const sunDirection = new THREE.Vector3(-.48, .77, .39).normalize();

const worldVertex = `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const noise = `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
      mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return noise(p) * .52 + noise(p * 2.03 + 16.) * .25
      + noise(p * 4.13 - 38.) * .15 + noise(p * 8.67 + 2.7) * .08;
  }
`;

export function makeAtmosphere(scene) {
  const uniforms = {
    horizon: { value: new THREE.Color(haze) },
    sun: { value: sunDirection },
    mistDensity: { value: .00017 },
  };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: `
      varying vec3 rayDirection;
      void main() {
        rayDirection = position;
        // Project a direction, not a world-space point. The sky has no distance to clip.
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 rayDirection;
      uniform vec3 horizon, sun;
      ${noise}
      void main() {
        vec3 ray = normalize(rayDirection);
        float elevation = max(0., ray.y);
        vec3 zenith = vec3(.056, .284, .59);
        vec3 sky = mix(horizon, zenith, smoothstep(0., .76, sqrt(elevation)));
        float towardSun = max(0., dot(ray, sun));
        sky += vec3(.24, .18, .10) * pow(towardSun, 16.0);
        sky += vec3(2.6, 2.0, 1.35) * smoothstep(.99965, .99989, towardSun);
        vec2 plane = ray.xz * (2.42 / (elevation + .13));
        vec2 q = plane * vec2(.93, 1.21) + vec2(4.5, 16.4);
        float cloud = fbm(q + .34 * vec2(fbm(q * .81 + 3.), fbm(q * .72 - 5.2)));
        float wisps = fbm(q * vec2(1.7, 3.8) + 60.);
        float veil = smoothstep(.48, .70, cloud) * smoothstep(.011, .18, elevation);
        veil = max(veil, smoothstep(.65, .83, wisps) * .27 * smoothstep(.11, .38, elevation));
        vec3 whites = mix(vec3(.52, .66, .72), vec3(1., .99, .96), smoothstep(.48, .68, cloud));
        gl_FragColor = vec4(mix(sky, whites, veil * .95), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.background = new THREE.Color(haze);
  scene.add(sky);

  const water = new THREE.Mesh(new THREE.CircleGeometry(11000, 52), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 horizon;
      uniform float mistDensity;
      float bezier(float a, float b, float c, float t) {
        return mix(mix(a, b, t), mix(b, c, t), t);
      }
      float coast(vec2 p) {
        ${shoreline.map(([a, b, c], i) => `if (p.y < ${(i+1)*1000}.0) return bezier(${a}.0, ${b}.0, ${c}.0, clamp(p.y / 1000. - ${i}.0, 0., 1.));`).join("\n")}
        return 2800.;
      }
      void main() {
        vec2 p = vWorld.xz;
        float depth = p.x - coast(p);
        vec3 deep = vec3(.019, .123, .177);
        vec3 shallow = vec3(.061, .206, .191);
        vec3 creek = vec3(.096, .156, .126);
        vec3 water = mix(shallow, deep, smoothstep(0., 190., depth));
        water = mix(water, creek, smoothstep(8., 50., -depth));
        float mist = 1.0 - exp(-length(cameraPosition - vWorld) * mistDensity);
        gl_FragColor = vec4(mix(water, horizon, mist), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  return uniforms;
}
