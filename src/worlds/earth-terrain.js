import * as THREE from 'three';
import { earthLayout, gradedSites, roadCurves } from './earth-layout.js';
import { mesh, seeded } from '../rendering/model-tools.js';

const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const smooth = (lo, hi, value) => THREE.MathUtils.smoothstep(value, lo, hi);

export const shore = { mean: -960, a: 145, b: 53, rateA: .00054, rateB: .00159, curve: .000011 };
export const coastZ = x => shore.mean + shore.a * Math.sin(x * shore.rateA) +
  shore.b * Math.sin(x * shore.rateB + .38) - shore.curve * x * x;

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

function cover(x, z) {
  return .48 * landNoise(x * .008, z * .009) + .32 * landNoise(x * .027 + 13, z * .021) +
    .20 * landNoise(x * .083, z * .073 + 12);
}

const grades = gradedSites.map(site => ({
  ...site, cosine: Math.cos(site.angle), sine: Math.sin(site.angle),
}));

function gradeBlend(site, x, z) {
  const dx = x - site.x, dz = z - site.z;
  if (Math.abs(dx) > site.width + site.verge || Math.abs(dz) > site.depth + site.verge) return 0;
  const u = dx * site.cosine - dz * site.sine;
  const v = dx * site.sine + dz * site.cosine;
  return 1 - smooth(0, site.verge, Math.max(Math.abs(u) - site.width / 2, Math.abs(v) - site.depth / 2));
}

const ponds = [
  [-1830, -225, 900, 420, -.32], [-565, -369, 600, 277, .21], [722, -286, 470, 188, .31],
  [2530, -610, 580, 188, -.12], [3025, 50, 380, 262, -.26], [-3030, 210, 510, 305, .38],
].map(([x, z, width, depth, angle]) => ({ x, z, width, depth, c: Math.cos(angle), s: Math.sin(angle) }));

function naturalHeight(x, z) {
  const distance = z - coastZ(x);
  if (distance < -16) return Math.max(-65, distance * .09);
  const inland = smooth(90, 3000, distance);
  const dune = Math.exp(-((distance - 43) ** 2) / 1360) * (1.0 + 1.9 * landNoise(x / 89, z / 73));
  const rolls = landNoise(x / 505, z / 360) * (4 + 30 * inland) + landNoise(x / 137, z / 163) * (1.9 + 7 * inland);
  const base = 1.45 + rolls + dune + 11 * inland;
  let land = mix(distance * .082, base, smooth(7, 66, distance));
  const channelZ = coastZ(x) + 108 + 53 * Math.sin(x / 158 + .62) + 18 * Math.sin(x / 52);
  const channel = (1 - smooth(8, 42, Math.abs(z - channelZ))) * smooth(.22, .67, landNoise(x / 260, 8));
  land = mix(land, -.8, channel);

  for (const pond of ponds) {
    const dx = x - pond.x, dz = z - pond.z;
    if (Math.abs(dx) > pond.width * 1.24 || Math.abs(dz) > pond.depth + pond.width * .42) continue;
    const px = (dx * pond.c - dz * pond.s) / pond.width;
    const pz = (dx * pond.s + dz * pond.c) / pond.depth;
    const edge = px * px + pz * pz + (landNoise(x / 59, z / 66) - .5) * .32;
    land = mix(land, -1.05, 1 - smooth(.68, 1.05, edge));
  }
  return land;
}

export function groundHeight(x, z) {
  let height = naturalHeight(x, z);
  for (const site of grades) height = mix(height, site.y, gradeBlend(site, x, z));
  return height;
}

const dry = new THREE.Color(0xbeac83);
const dune = new THREE.Color(0xd0c2a0);
const shortGrass = new THREE.Color(0x788052);
const scrub = new THREE.Color(0x56633b);
const darkWoods = new THREE.Color(0x3c4e32);
const marsh = new THREE.Color(0x78764c);
const wet = new THREE.Color(0x8c8060);
const fill = new THREE.Color(0xa49d82);
const pigment = new THREE.Color();

function paintGround(x, z, y) {
  const distance = z - coastZ(x);
  const f = cover(x, z);
  const forest = smooth(.43, .73, landNoise(x / 240 + 31, z / 217 + 7)) * smooth(180, 1100, distance);
  pigment.copy(dry).lerp(dune, 1 - smooth(18, 125, distance))
    .lerp(shortGrass, smooth(.22, .58, f) * smooth(19, 120, distance))
    .lerp(scrub, smooth(.46, .72, f) * smooth(53, 200, distance))
    .lerp(darkWoods, forest * (0.32 + .59 * f));
  const coastMarsh = 1 - smooth(0, 2.6, y);
  pigment.lerp(marsh, coastMarsh * smooth(48, 124, distance))
    .lerp(wet, coastMarsh * (1 - smooth(17, 91, distance)));
  for (const site of grades) pigment.lerp(fill, gradeBlend(site, x, z) * (.66 + f * .29));
  return pigment.multiplyScalar(.80 + .32 * landNoise(x / 11, z / 10) + .13 * landNoise(x / 42, z / 27));
}

function terrainMaterial(invalidate) {
  const loader = new THREE.TextureLoader();
  const texture = filename => {
    const result = loader.load(new URL('../../assets/terrain/' + filename, import.meta.url).href, invalidate);
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 8;
    return result;
  };
  const sand = texture('aerial-sand.jpg');
  const forest = texture('forest-floor.jpg');
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, map: sand });
  material.onBeforeCompile = shader => {
    shader.uniforms.forestSurface = { value: forest };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float terrainCover; varying float vTerrainCover;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrainCover = terrainCover;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D forestSurface; varying float vTerrainCover;')
      .replace('#include <map_fragment>', `
        vec2 q = vMapUv;
        vec2 warp = vec2(sin(q.y * .57 + cos(q.x * .32)), cos(q.x * .63 + sin(q.y * .29))) * .74;
        vec2 dustUV = mat2(.81, .59, -.59, .81) * (q * .62 + warp);
        vec2 leafUV = mat2(.41, -.91, .91, .41) * (q * 1.30 - warp);
        vec3 sand = texture2D(map, dustUV).rgb;
        vec3 organic = texture2D(forestSurface, leafUV).rgb;
        float sandDetail = clamp(dot(sand, vec3(.24, .69, .07)) * 1.31 + .59, .72, 1.32);
        float forestDetail = clamp(dot(organic, vec3(.24, .69, .07)) * 1.57 + .73, .71, 1.32);
        float organicMask = smoothstep(.13, .80, vTerrainCover);
        diffuseColor.rgb *= mix(sandDetail, forestDetail, organicMask);
      `);
  };
  return material;
}

function axis(minimum, maximum, dense, interval) {
  const values = [];
  for (let n = minimum; n < maximum;) {
    values.push(n);
    const detail = dense.some(([from, to]) => n >= from && n < to);
    n += detail ? 7 : n < -9000 || n > 9000 ? 220 : n < -4700 || n > 4700 ? 116 : interval;
  }
  values.push(maximum);
  return values;
}

export function makeTerrain(scene, invalidate) {
  const xs = axis(-21600, 21000, [[-1580, -1110], [-1110, -807], [1530, 1920]], 18);
  const zs = axis(-11400, 17900, [[-1260, -140], [497, 824], [3040, 3340]], 31);
  const width = xs.length;
  const elevation = new Float32Array(width * zs.length);
  for (const [j, z] of zs.entries()) {
    for (const [i, x] of xs.entries()) elevation[j * width + i] = groundHeight(x, z);
  }
  const normal = new THREE.Vector3();
  const material = terrainMaterial(invalidate);
  const tileSize = 34;
  for (let row = 0; row < zs.length - 1; row += tileSize) {
    for (let col = 0; col < xs.length - 1; col += tileSize) {
      const tilesX = Math.min(tileSize, xs.length - 1 - col);
      const tilesZ = Math.min(tileSize, zs.length - 1 - row);
      const stride = tilesX + 1;
      const positions = [], normals = [], colors = [], uv = [], faces = [], masks = [];
      for (let j = 0; j <= tilesZ; j++) for (let i = 0; i <= tilesX; i++) {
        const ix = col + i, iz = row + j;
        const x = xs[ix], z = zs[iz], y = elevation[iz * width + ix];
        positions.push(x, y, z);
        const left = Math.max(0, ix - 1), right = Math.min(width - 1, ix + 1);
        const near = Math.max(0, iz - 1), far = Math.min(zs.length - 1, iz + 1);
        normal.set(
          (elevation[iz * width + left] - elevation[iz * width + right]) / (xs[right] - xs[left]),
          1,
          (elevation[near * width + ix] - elevation[far * width + ix]) / (zs[far] - zs[near]),
        ).normalize();
        normals.push(...normal);
        const c = paintGround(x, z, y);
        colors.push(c.r, c.g, c.b);
        const inland = smooth(45, 122, z - coastZ(x));
        masks.push(cover(x, z) * inland * (1 - .63 * grades.reduce((blend, site) => Math.max(blend, gradeBlend(site, x, z)), 0)));
        uv.push(x / 11, z / 11);
        if (i > 0 && j > 0) {
          const d = j * stride + i, a = d - stride - 1;
          faces.push(a, d - 1, d, a, d, d - stride);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('terrainCover', new THREE.Float32BufferAttribute(masks, 1));
      geometry.setIndex(faces);
      mesh(scene, geometry, material, 0, 0, 0, false);
    }
  }

  function cell(axis, value) {
    let a = 0, b = axis.length - 1;
    while (b - a > 1) {
      const mid = (a + b) >>> 1;
      if (axis[mid] > value) b = mid;
      else a = mid;
    }
    return a;
  }

  // Match the triangles actually rendered so roads cannot dip below their coarse terrain mesh.
  return (x, z) => {
    const i = cell(xs, x), j = cell(zs, z);
    const u = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1);
    const v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]), 0, 1);
    const a = elevation[j * width + i], b = elevation[j * width + i + 1];
    const c = elevation[(j + 1) * width + i], d = elevation[(j + 1) * width + i + 1];
    return v > u ? a + v * (c - a) + u * (d - c) : a + u * (b - a) + v * (d - b);
  };
}

const roadSegments = roadCurves.flatMap(({ curve, width }) => {
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 26));
  return points.slice(1).map((b, i) => ({ a: points[i], b, margin: width / 2 + 6 }));
});

function byRoad(segments, x, z) {
  for (const { a, b, margin } of segments) {
    if (x < Math.min(a.x, b.x) - margin || x > Math.max(a.x, b.x) + margin ||
        z < Math.min(a.z, b.z) - margin || z > Math.max(a.z, b.z) + margin) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < margin) return true;
  }
  return false;
}

function crownGeometry(detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const r = .86 + .22 * landNoise(x * 7 + 4, z * 7 + y * 4);
    position.setXYZ(i, x * r, y * r, z * r);
    normal.setXYZ(i, x, y, z);
    const tint = .68 + .27 * landNoise(x * 12 + y * 4, z * 10) + .13 * (y + 1) / 2;
    colors.push(tint, tint, tint);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function bladesGeometry() {
  const points = [], indices = [];
  const random = seeded(581);
  for (let i = 0; i < 9; i++) {
    const angle = random() * Math.PI * 2;
    const radius = .11 + random() * .33;
    const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
    const width = .035 + random() * .040;
    const height = .29 + random() * .83;
    const k = points.length / 3;
    points.push(x - width, 0, z, x + width, 0, z, x * 1.42, height * .63, z * 1.46, x * 1.9, height, z * 1.85);
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeVegetation(scene) {
  const random = seeded(7340);
  const foliage = crownGeometry(0);
  const detailedFoliage = crownGeometry(1);
  const blades = bladesGeometry();
  const bushMaterial = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  const grassMaterial = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x635842, roughness: 1 });
  const trunkGeometry = new THREE.CylinderGeometry(.13, .22, 1, 5);
  const shades = [0x54643c, 0x686b3e, 0x405b35, 0x768056, 0x617249, 0x385233];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tiles = [];
  const tileSize = 430;

  for (let x0 = -4490; x0 < 4780; x0 += tileSize) for (let z0 = -1260; z0 < 4720; z0 += tileSize) {
    const cx = x0 + tileSize / 2, cz = z0 + tileSize / 2;
    if (cz < coastZ(cx) - 115) continue;
    const localSegments = roadSegments.filter(({ a, b, margin }) =>
      Math.max(a.x, b.x) + margin >= x0 && Math.min(a.x, b.x) - margin <= x0 + tileSize &&
      Math.max(a.z, b.z) + margin >= z0 && Math.min(a.z, b.z) - margin <= z0 + tileSize);
    const nearSite = Object.values(earthLayout).some(site => Math.hypot(cx - site.x, cz - site.z) < 730);
    const candidates = nearSite ? 400 : 170;
    const crowns = [], trunks = [], grasses = [];
    for (let i = 0; i < candidates; i++) {
      const x = x0 + random() * tileSize, z = z0 + random() * tileSize;
      const y = groundHeight(x, z), distance = z - coastZ(x);
      if (y < .28 || distance < 20 || grades.some(site => gradeBlend(site, x, z) > .07) || byRoad(localSegments, x, z)) continue;
      const patch = cover(x, z);
      const woodiness = landNoise(x / 239 + 31, z / 217 + 7) * .76 + landNoise(x / 61, z / 67) * .24;
      const wooded = distance > 310 && woodiness > .48;
      const shade = shades[Math.floor(random() * shades.length)];
      const angle = random() * Math.PI * 2;
      if (wooded && patch > .37 && random() < .77) {
        const tall = 2.8 + random() * (3 + 3.7 * smooth(400, 2800, distance));
        const radius = .9 + tall * (.17 + random() * .18);
        trunks.push([x, y + tall * .39, z, radius * .55, tall * .78, radius * .55, angle, shade]);
        crowns.push([x, y + tall * .72, z, radius, tall * .44, radius * .79, angle, shade]);
        if (nearSite || woodiness > .63) {
          const spread = 5.5 + random() * 9;
          const nx = x + Math.sin(angle) * spread, nz = z + Math.cos(angle) * spread;
          const ny = groundHeight(nx, nz);
          if (ny > 1.1 && !grades.some(site => gradeBlend(site, nx, nz) > .07) && !byRoad(localSegments, nx, nz)) {
            const h = tall * (.57 + random() * .28), w = radius * .70;
            trunks.push([nx, ny + h * .39, nz, w * .56, h * .78, w * .56, angle, shade]);
            crowns.push([nx, ny + h * .72, nz, w, h * .47, w * .86, angle, shade]);
          }
          if (nearSite) crowns.push([x + radius * .47, y + tall * .69, z - radius * .36,
            radius * .73, tall * .32, radius * .68, angle, shade]);
        }
      } else if (patch > .34 && random() < .53) {
        const size = .56 + random() ** 2 * 1.62;
        crowns.push([x, y + size * .29, z, size, size * .55, size * .73, angle, shade]);
        if (nearSite) {
          crowns.push([x + size * .56, y + size * .24, z - size * .29, size * .65, size * .4, size * .62, angle, shade]);
          for (let a = 0; a < 6; a++) {
            const gx = x + (random() - .5) * 9.5, gz = z + (random() - .5) * 9.5;
            const gy = groundHeight(gx, gz);
            if (gy < .43 || grades.some(site => gradeBlend(site, gx, gz) > .07) || byRoad(localSegments, gx, gz)) continue;
            grasses.push([gx, gy - .10, gz, .6 + size * .58, .30 + random() * .48, size * .71, angle + a, shade]);
            if (a < 2) crowns.push([gx, gy + size * .25, gz, size * .78, size * .38, size * .69, angle, shade]);
          }
        }
      }
    }
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    scene.add(group);

    function instances(geometry, material, rows, collared = false) {
      if (!rows.length) return null;
      const batch = new THREE.InstancedMesh(geometry, material, rows.length);
      rows.forEach(([x, y, z, sx, sy, sz, angle, shade], i) => {
        dummy.position.set(x - cx, y, z - cz);
        dummy.scale.set(sx, sy, sz);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        if (collared) batch.setColorAt(i, color.setHex(shade));
      });
      batch.receiveShadow = true;
      batch.computeBoundingSphere();
      group.add(batch);
      return batch;
    }
    tiles.push({
      group, crown: instances(foliage, bushMaterial, crowns, true), crownCount: crowns.length,
      trunk: instances(trunkGeometry, trunkMaterial, trunks), trunkCount: trunks.length,
      grass: instances(blades, grassMaterial, grasses, true), grassCount: grasses.length,
    });
  }

  return function updateVegetation(camera, preset) {
    for (const tile of tiles) {
      const d = Math.hypot(camera.position.x - tile.group.position.x, camera.position.z - tile.group.position.z);
      tile.group.visible = d < preset.vegetationDistance + 340;
      if (!tile.group.visible) continue;
      const detail = Math.hypot(d, camera.position.y);
      if (tile.crown) {
        tile.crown.count = Math.floor(tile.crownCount * preset.density);
        tile.crown.geometry = detail < preset.detailDistance * .95 ? detailedFoliage : foliage;
      }
      if (tile.trunk) {
        tile.trunk.visible = detail < preset.detailDistance + 120;
        tile.trunk.count = Math.floor(tile.trunkCount * preset.density);
      }
      if (tile.grass) {
        tile.grass.visible = detail < preset.detailDistance * .55;
        tile.grass.count = Math.floor(tile.grassCount * preset.density);
      }
    }
  };
}
