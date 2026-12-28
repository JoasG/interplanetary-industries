import * as THREE from 'three';
import { grainTexture, mesh, seeded } from '../rendering/model-tools.js';

const clamp = THREE.MathUtils.clamp;
const smooth = (lo, hi, value) => THREE.MathUtils.smoothstep(value, lo, hi);
const mix = THREE.MathUtils.lerp;
const coast = x => -219 + 15 * Math.sin(x * 0.006) + 23 * Math.sin(x * 0.0019) - 0.000011 * x * x;

function hash(x, z) {
  let bits = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

function noise(x, z) {
  const a = Math.floor(x);
  const b = Math.floor(z);
  const u = smooth(0, 1, x - a);
  const v = smooth(0, 1, z - b);
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v);
}

function scrub(x, z) {
  return 0.60 * noise(x * 0.037, z * 0.043) + 0.27 * noise(x * 0.093 + 8, z * 0.093) +
    0.13 * noise(x * 0.23, z * 0.24);
}

function campus(x, z) {
  return 1 - smooth(0, 24, Math.max(-156 - x, x - 222, -99 - z, z - 131));
}

export function groundHeight(x, z) {
  const shore = z - coast(x);
  const rise = 0.25 + 2.8 * noise(x * 0.012, z * 0.013) + 0.65 * noise(x * 0.046, z * 0.047);
  const dune = 1.65 * Math.exp(-((shore - 31) ** 2) / 240) * noise(x * 0.017, z * 0.012);
  const channel = coast(x) + 77 + 17 * Math.sin(x * 0.018) + 11 * Math.sin(x * 0.037);
  const marsh = (1 - smooth(5, 24 + 14 * noise(x * 0.016, 4), Math.abs(z - channel)));
  const high = mix(rise + dune, -0.72, marsh * smooth(0, 16, shore));
  const beach = mix(clamp(shore * 0.099, -8, 1.42), high, smooth(7, 27, shore));
  const inlandPools = smooth(0.65, 0.79, noise(x * 0.0071 + 8, z * 0.011) * 0.72 +
    noise(x * 0.026 + 90, z * 0.019) * 0.28) * smooth(45, 98, shore);
  return mix(mix(beach, -0.55, inlandPools * 0.95), 1.65, campus(x, z));
}

function axis(minimum, maximum) {
  const output = [];
  for (let position = minimum; position < maximum;) {
    output.push(position);
    const distance = Math.abs(position);
    position += distance > 1250 ? 56 : distance > 620 ? 17 : distance > 340 ? 8 : 3.8;
  }
  output.push(maximum);
  return output;
}

export function makeTerrain(scene) {
  const xs = axis(-2250, 2300);
  const zs = axis(-770, 2050);
  const points = [], colors = [], uv = [], faces = [];
  const sand = new THREE.Color(0xc8b48c);
  const marsh = new THREE.Color(0x51583a);
  const wet = new THREE.Color(0x998b66);
  const gravel = new THREE.Color(0xb2a58a);
  const pigment = new THREE.Color();
  for (const [j, z] of zs.entries()) {
    for (const [i, x] of xs.entries()) {
      const y = groundHeight(x, z);
      const cover = smooth(18, 54, z - coast(x)) * smooth(0.29, 0.63, scrub(x, z));
      pigment.copy(sand).lerp(marsh, cover).lerp(wet, 1 - smooth(-0.2, 1.2, y));
      const developed = campus(x, z);
      const mottling = noise(x * .095 + 71, z * .063 - 12) * .19 + noise(x * .32, z * .25) * .23;
      const edgeScrub = smooth(.44, .68, scrub(x, z)) * .34;
      pigment.lerp(gravel, developed).lerp(marsh, developed * edgeScrub).multiplyScalar(.78 + mottling);
      points.push(x, y, z);
      colors.push(pigment.r, pigment.g, pigment.b);
      uv.push(x / 8, z / 8);
      if (i > 0 && j > 0) {
        const d = j * xs.length + i;
        const a = d - xs.length - 1;
        faces.push(a, d - 1, d, a, d, d - xs.length);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  mesh(scene, geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, map: grainTexture(915),
  }), 0, 0, 0, false);
}

export function makeVegetation(scene) {
  const random = seeded(7340);
  const count = 11_000;
  const shrub = new THREE.IcosahedronGeometry(1, 1);
  const shrubMaterial = new THREE.MeshStandardMaterial({ roughness: 1 });
  const instances = new THREE.InstancedMesh(shrub, shrubMaterial, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const shades = [0x5f6941, 0x746e4b, 0x4f603d, 0x777750, 0x69734c, 0x48573b];
  let placed = 0;
  for (let i = 0; i < 38_000 && placed < count; i++) {
    const x = (random() - 0.5) * 1480;
    const z = random() * 1100 - 270;
    const y = groundHeight(x, z);
    if (y < 0.48 || campus(x, z) > 0.04 || z - coast(x) < 14 || scrub(x, z) < 0.28 + random() * 0.43) continue;
    // Leave room for the access road as it exits the complex.
    if (z > 115 && Math.abs(x - (15 + (z - 115) * 0.31)) < 12) continue;
    const size = (0.36 + random() ** 2 * 2.6) * (z > 210 ? 1.32 : 1);
    dummy.position.set(x, y + size * 0.22, z);
    dummy.rotation.set(0, random() * Math.PI, 0);
    dummy.scale.set(size * (0.7 + random() * 0.5), size * (0.24 + random() * 0.46), size);
    dummy.updateMatrix();
    instances.setMatrixAt(placed, dummy.matrix);
    instances.setColorAt(placed, color.setHex(shades[Math.floor(random() * shades.length)]));
    placed++;
  }
  instances.count = placed;
  instances.receiveShadow = true;
  scene.add(instances);
  return instances;
}
