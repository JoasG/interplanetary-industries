import { gradedSites } from './earth-layout.js';
import { MathUtils } from 'three';

const { clamp, lerp: mix } = MathUtils;
const smooth = (lo, hi, value) => MathUtils.smoothstep(value, lo, hi);

// Quadratic sections shared by the terrain and static water shader.
export const shoreline = [[2780, 2670, 2770], [2770, 2870, 2750], [2750, 2670, 2800]];
export function coastX(z) {
  const section = clamp(Math.floor(z / 1000), 0, 2);
  const t = clamp(z / 1000 - section, 0, 1);
  const [a, b, c] = shoreline[section];
  return a * (1 - t) ** 2 + 2 * b * (1 - t) * t + c * t ** 2;
}

function hash(x, z) {
  let bits = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

export function landNoise(x, z) {
  const a = Math.floor(x), b = Math.floor(z);
  const u = smooth(0, 1, x - a), v = smooth(0, 1, z - b);
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v);
}

const ponds = [
  [1604,827,190,43], [1801,1779,171,38], [496,1534,118,29],
  [2535,2310,74,163], [2465,386,56,180], [1460,2330,156,34],
];
export function gradeBlend(site, x, z) {
  const margin = Math.max(Math.abs(x - site.x) - site.width / 2 - 2, Math.abs(z - site.z) - site.depth / 2 - 2);
  return 1 - smooth(0, site.verge, margin);
}

function naturalHeight(x, z) {
  const distance = coastX(z) - x;
  if (distance < -16) return Math.max(-35, distance * .10);
  const dune = Math.exp(-((distance - 43) ** 2) / 1800) * (1.7 + 1.5 * landNoise(x / 77, z / 92));
  const pasture = 2.25 + 2.65 * landNoise(x / 272, z / 247) + 1.45 * landNoise(x / 92, z / 114);
  let y = mix(distance * .078, pasture + dune, smooth(7, 42, distance));
  const creek = coastX(z) - 154 + 52 * Math.sin(z / 187) + 12 * Math.sin(z / 41);
  const tidal = (1 - smooth(6, 32, Math.abs(x - creek))) * smooth(.39, .78, landNoise(z / 223, 4));
  y = mix(y, -.8, tidal);
  for (const [px, pz, width, depth] of ponds) {
    const dx = (x - px) / width;
    const dz = (z - pz) / depth + .64*Math.sin(dx*3.1 + px) + dx*.57;
    if (Math.abs(dx) > 1.2 || Math.abs(dz) > 1.2) continue;
    const edge = dx * dx + dz * dz + (landNoise(x / 33, z / 24) - .5) * .28;
    y = mix(y, -1.05, 1 - smooth(.61, 1.15, edge));
  }
  return y;
}

export function groundHeight(x, z) {
  let y = naturalHeight(x, z);
  for (const site of gradedSites) y = mix(y, site.y, gradeBlend(site, x, z));
  return y;
}
