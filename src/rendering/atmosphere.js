import * as THREE from 'three';

export const haze = 0xa6b8bf;
export const sunDirection = new THREE.Vector3(-0.74, 0.81, 0.48).normalize();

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
    return noise(p) * .55 + noise(p * 2.03 + 16.) * .25
      + noise(p * 4.13 - 38.) * .13 + noise(p * 8.67 + 2.7) * .07;
  }
`;

export function makeAtmosphere(scene) {
  const uniforms = {
    horizon: { value: new THREE.Color(haze) },
    sun: { value: sunDirection },
    time: { value: 0 },
    quality: { value: 1 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4250, 24, 12), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: worldVertex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 horizon, sun;
      ${noise}
      void main() {
        vec3 ray = normalize(vWorld - cameraPosition);
        float elevation = max(0., ray.y);
        vec3 zenith = vec3(.081, .30, .58);
        vec3 sky = mix(horizon, zenith, smoothstep(0., .62, sqrt(elevation)));
        float towardSun = max(0., dot(ray, sun));
        sky += vec3(.23, .18, .10) * pow(towardSun, 10.0);
        sky += vec3(2.0, 1.65, 1.15) * smoothstep(.99945, .99985, towardSun);
        vec2 plane = ray.xz * (2.7 / (elevation + .21));
        vec2 clouds = plane * vec2(.84, 1.58) + vec2(7.5, 15.1);
        float shape = fbm(clouds + .25 * vec2(fbm(plane * 2.0), fbm(plane * 1.7 + 4.)));
        float veil = smoothstep(.535, .70, shape) * smoothstep(.016, .19, elevation);
        vec3 cloudColor = mix(vec3(.54, .62, .65), vec3(.94, .94, .9), smoothstep(.54, .76, shape));
        gl_FragColor = vec4(mix(sky, cloudColor, veil * .80), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -10;
  scene.add(sky);

  const water = new THREE.Mesh(new THREE.CircleGeometry(4200, 64), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 horizon, sun;
      uniform float time, quality;
      ${noise}
      void main() {
        vec2 p = vWorld.xz;
        float coast = -219. + 15. * sin(p.x * .006) + 23. * sin(p.x * .0019) - .000011 * p.x * p.x;
        float depth = coast - p.y;
        vec3 eye = normalize(cameraPosition - vWorld);
        float glancing = pow(1.0 - max(0., eye.y), 3.2);
        float variations = noise(p * .032 + vec2(time * .022, 0.));
        float wavePhase = p.x * .19 + p.y * .71 + time * 1.65 + variations * 4.1;
        float waves = sin(wavePhase) * (1.0 - smoothstep(.60, 2.35, fwidth(wavePhase)));
        float capPhase = p.x * 1.48 - p.y * 1.0 + time * 2.4;
        float capillary = sin(capPhase) * (1.0 - smoothstep(.25, 1.70, fwidth(capPhase))) * quality;
        vec3 n = normalize(vec3(
          .023 * waves + .011 * capillary,
          1.0,
          .033 * cos(p.y * .91 + p.x * .15 + time * 1.27) + .008 * capillary
        ));
        vec3 deep = vec3(.015, .104, .201);
        vec3 shallow = vec3(.047, .209, .230);
        vec3 marsh = vec3(.056, .126, .129);
        vec3 water = mix(shallow, deep, smoothstep(8., 85., depth));
        water = mix(water, marsh, smoothstep(1., 12., -depth));
        water += glancing * vec3(.018, .048, .095);
        water *= .91 + .19 * variations + .022 * waves;
        float specular = pow(max(0., dot(reflect(-sun, n), eye)), 110.);
        water += specular * vec3(.50, .41, .26);
        float surf = exp(-abs(depth - (1.7 + 1.2 * sin(time * 1.35 + p.x * .071))) * .56);
        float breakers = pow(max(0., sin(depth * 1.47 + time * 1.6 + variations * 4.)), 8.)
          * exp(-max(0., depth) * .18) * smoothstep(0., 2., depth);
        water = mix(water, vec3(.66, .76, .71), clamp((surf * .54 + breakers * .31) * (.52 + .65 * variations), 0., 1.));
        float mist = 1.0 - exp(-length(cameraPosition - vWorld) * .00019);
        gl_FragColor = vec4(mix(water, horizon * .85, mist), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 0);
  scene.add(water);
  return uniforms;
}
