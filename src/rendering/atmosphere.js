import * as THREE from 'three';
import { shore } from '../worlds/earth-terrain.js';

export const haze = 0xb7c9cd;
export const sunDirection = new THREE.Vector3(-.69, .66, .52).normalize();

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
    time: { value: 0 },
    quality: { value: 1 },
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
      uniform float time;
      ${noise}
      void main() {
        vec3 ray = normalize(rayDirection);
        float elevation = max(0., ray.y);
        vec3 zenith = vec3(.034, .252, .532);
        vec3 sky = mix(horizon, zenith, smoothstep(0., .76, sqrt(elevation)));
        float towardSun = max(0., dot(ray, sun));
        sky += vec3(.24, .18, .10) * pow(towardSun, 16.0);
        sky += vec3(2.6, 2.0, 1.35) * smoothstep(.99965, .99989, towardSun);
        vec2 plane = ray.xz * (2.42 / (elevation + .13));
        vec2 q = plane * vec2(.93, 1.21) + vec2(4.5, 16.4) + time * vec2(.003, -.0017);
        float cloud = fbm(q + .34 * vec2(fbm(q * .81 + 3.), fbm(q * .72 - 5.2)));
        float wisps = fbm(q * vec2(1.7, 3.8) + 60.);
        float veil = smoothstep(.48, .70, cloud) * smoothstep(.011, .18, elevation);
        veil = max(veil, smoothstep(.65, .83, wisps) * .27 * smoothstep(.11, .38, elevation));
        vec3 whites = mix(vec3(.48, .58, .63), vec3(.99, .98, .93), smoothstep(.48, .68, cloud));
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

  const water = new THREE.Mesh(new THREE.CircleGeometry(27000, 72), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 horizon, sun;
      uniform float time, quality, mistDensity;
      ${noise}
      void main() {
        vec2 p = vWorld.xz;
        float coast = ${shore.mean.toFixed(1)} + ${shore.a.toFixed(1)} * sin(p.x * ${shore.rateA})
          + ${shore.b.toFixed(1)} * sin(p.x * ${shore.rateB} + .38) - ${shore.curve.toFixed(6)} * p.x * p.x;
        float depth = coast - p.y;
        vec3 eye = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(0., eye.y), 4.2);
        float variation = noise(p * .017 + time * vec2(.015, -.011));
        float a = p.x * .27 + p.y * .57 + time * 1.6 + variation * 3.9;
        float b = p.x * 1.31 - p.y * .63 + time * 2.29;
        float wave = sin(a) * (1.0 - smoothstep(.52, 2.3, fwidth(a)));
        float detail = sin(b) * (1.0 - smoothstep(.32, 1.83, fwidth(b))) * quality;
        vec3 n = normalize(vec3(.031 * wave + .018 * detail, 1.0, .029 * cos(a + .8) - .012 * detail));
        vec3 deep = vec3(.010, .069, .132);
        vec3 shallow = vec3(.024, .176, .164);
        vec3 creek = vec3(.048, .104, .090);
        vec3 sea = mix(shallow, deep, smoothstep(12., 135., depth));
        sea = mix(sea, creek, smoothstep(7., 35., -depth));
        sea = mix(sea, vec3(.082, .214, .307), fresnel * .66);
        sea *= .90 + variation * .20 + wave * .025;
        float glint = pow(max(0., dot(reflect(-sun, n), eye)), 105.);
        sea += glint * vec3(.67, .54, .38);
        float wash = exp(-abs(depth - (1.4 + sin(time * 1.45 + p.x * .019 + variation * 1.6))) * .49);
        float waveFoam = smoothstep(.72, .99, sin(depth * 1.1 + time * 1.62 + variation * 4.4))
          * exp(-max(0., depth) * .185) * smoothstep(.5, 2.0, depth);
        sea = mix(sea, vec3(.67, .76, .69), clamp((wash * .71 + waveFoam * .40) * (.44 + .55 * variation), 0., 1.));
        float mist = 1.0 - exp(-length(cameraPosition - vWorld) * mistDensity);
        gl_FragColor = vec4(mix(sea, horizon, mist), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  return uniforms;
}
