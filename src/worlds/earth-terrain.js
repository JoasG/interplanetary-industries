import { coastalCanopy } from '../rendering/coastal-foliage.js';
import * as THREE from 'three';
import { gradedSites, roadCurves, asRoadCurve } from './earth-layout.js';
import { mesh, seeded } from '../rendering/model-tools.js';

const { clamp, lerp: mix } = THREE.MathUtils;
const smooth = (lo, hi, value) => THREE.MathUtils.smoothstep(value, lo, hi);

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
const groves = [[399, 329, 226, 151], [1535, 565, 257, 150], [1560, 2050, 272, 152],
  [397, 2640, 217, 134], [2400, 2200, 189, 235], [1280, 1070, 340, 230],
  [1180, 1760, 290, 181], [2205, 1675, 310, 147], [739, 1169, 228, 135],
  [737, 567, 282, 154], [2420, 480, 115, 214], [1060, 2630, 270, 166]];

function cover(x, z) {
  const primary = landNoise((x + z*.61) / 284, (z-x*.28) / 88);
  const wooded = groves.reduce((best, [gx, gz, w, d]) => {
    const dx = (x - gx) / w, dz = (z - gz) / d;
    return Math.max(best, 1 - smooth(.4, 1.8, dx * dx + dz * dz));
  }, 0);
  return clamp(.19 + primary * .45 + landNoise(x / 34, z / 32) * .15 + wooded * .29, 0, 1);
}

function gradeBlend(site, x, z) {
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

const dry = new THREE.Color(0x9c9672), sand = new THREE.Color(0xd0bea0);
const pasture = new THREE.Color(0x818860), scrub = new THREE.Color(0x637553);
const marsh = new THREE.Color(0x73764e), wet = new THREE.Color(0x887e66);
const pigment = new THREE.Color();

function paintGround(x, z, y) {
  const inland = coastX(z) - x;
  const f = cover(x, z);
  const grass = smooth(23, 97, inland);
  pigment.copy(dry).lerp(sand, 1 - grass).lerp(pasture, grass * .76)
    .lerp(scrub, grass * smooth(.32, .91, f) * .64)
    .lerp(marsh, grass * (1 - smooth(.3, 2.9, y)))
    .lerp(wet, (1 - grass) * (1 - smooth(.05, 1.4, y)));
  return pigment.multiplyScalar(.94 + .10 * landNoise(x / 38, z / 33));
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
      .replace('#include <common>', `#include <common>
        uniform sampler2D forestSurface; varying float vTerrainCover;
        vec2 tileOffset(vec2 cell) {
          vec3 q = fract(vec3(cell.xyx) * vec3(.1031,.1030,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.xx+q.yz)*q.zy);
        }
        // Three overlapping, offset samples. Derivatives come from continuous
        // UVs so the texture mip level stays stable at triangle boundaries.
        vec3 groundSample(sampler2D source, vec2 uv) {
          vec2 lattice = mat2(1.,0.,-.57735,1.1547)*uv*.61;
          vec2 cell=floor(lattice), f=fract(lattice);
          float hi=step(1.,f.x+f.y);
          vec3 w=vec3(abs(1.-f.x-f.y),mix(f.x,1.-f.y,hi),mix(f.y,1.-f.x,hi));
          vec2 dx=dFdx(uv),dy=dFdy(uv);
          return w.x*textureGrad(source,uv+tileOffset(cell+hi),dx,dy).rgb
               + w.y*textureGrad(source,uv+tileOffset(cell+vec2(1,0)),dx,dy).rgb
               + w.z*textureGrad(source,uv+tileOffset(cell+vec2(0,1)),dx,dy).rgb;
        }`)
      .replace('#include <map_fragment>', `
        vec2 q = vMapUv;
        vec3 sand=groundSample(map, mat2(.81,.59,-.59,.81)*q*1.17);
        vec3 organic=groundSample(forestSurface, mat2(.41,-.91,.91,.41)*q*1.67);
        float sandDetail = clamp(dot(sand, vec3(.24, .69, .07)) * 1.31 + .62, .72, 1.32);
        float forestDetail = clamp(dot(organic, vec3(.24, .69, .07)) * 1.94 + .60, .63, 1.34);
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
    n += detail ? 7 : n < -1500 || n > 4700 ? 120 : interval;
  }
  values.push(maximum);
  return values;
}

export function makeTerrain(scene, invalidate) {
  const xs = axis(-6200, 6200, [[742, 970], [2034, 2255], [2630, 2870]], 20);
  const zs = axis(-5700, 7000, [[749, 930], [1945, 2160]], 20);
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
        const inland = smooth(18, 110, coastX(z) - x);
        masks.push(cover(x, z) * inland * (1 - .63 * gradedSites.reduce((blend, site) => Math.max(blend, gradeBlend(site, x, z)), 0)));
        uv.push(x / 14, z / 14);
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

function segments(roads) {
  return roads.flatMap(({ curve, width }) => {
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 26));
  return points.slice(1).map((b, i) => ({ a: points[i], b, margin: width / 2 + 6 }));
  });
}
const roadSegments = segments(roadCurves);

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

export function makeVegetation(scene) {
  const {geometry:foliage, material:leafMaterial}=coastalCanopy();
  const trunk = new THREE.CylinderGeometry(.13,.25,1,6);
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x736653 });
  const shades = [0xd0d5aa, 0xdfddbc, 0xe9e5c4, 0xbfcfba, 0xdbcea7];
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const random = seeded(7340);
  const batches = [];
  const tileSize = 280;

  for (let x0 = -200; x0 < 3050; x0 += tileSize) for (let z0 = -200; z0 < 3380; z0 += tileSize) {
    const localRoads = roadSegments.filter(({ a, b }) => Math.max(a.x, b.x) >= x0 - 20 &&
      Math.min(a.x, b.x) <= x0 + tileSize + 20 && Math.max(a.z, b.z) >= z0 - 20 && Math.min(a.z, b.z) <= z0 + tileSize + 20);
    const crowns = [], trunks = [];
    function planted(x, z) {
      return coastX(z) - x > 21 && groundHeight(x, z) > .36 &&
        !gradedSites.some(site => gradeBlend(site, x, z) > .08) && !byRoad(localRoads, x, z);
    }
    for (let i = 0; i < 114; i++) {
      const x = x0 + random() * tileSize, z = z0 + random() * tileSize;
      if (!planted(x, z)) continue;
      const vegetation = cover(x, z);
      const belt = Math.abs(z - 690 - .17*(x-840) - 13*Math.sin(x/64)) < 22 && x>510 && x<1200;
      const forest = coastX(z) - x > 108 && (vegetation > .59 || belt);
      if (random() > (forest ? .86 : .43)) continue;
      const angle = random() * Math.PI * 2;
      if (forest) {
        const cluster = belt ? 22 : vegetation > .70 ? 8 : 3;
        for (let j = 0; j < cluster; j++) {
          const px = x + (random() - .5) * 23, pz = z + (random() - .5) * 28;
          if (!planted(px, pz)) continue;
          const y = groundHeight(px, pz), height = 3.8 + random() * 5.2, r = height * (.24 + random() * .15);
          const shade = shades[Math.floor(random() * shades.length)];
          trunks.push([px, y + height * .24, pz, r * .46, height * .48, r * .46, angle, shade]);
          crowns.push([px, y + height * .49, pz, r * 1.13, height * .32, r * .91, angle, shade]);
        }
      } else {
        const y = groundHeight(x, z), r = .55 + random() * 2.0;
        const shade = shades[Math.floor(random() * shades.length)];
        crowns.push([x, y + r * .38, z, r * 1.33, r * .6, r * .82, angle, shade]);
      }
    }
    function add(rows, geometry, material, colored) {
      if (!rows.length) return;
      const batch = new THREE.InstancedMesh(geometry, material, rows.length);
      batch.castShadow = true;
      batch.position.set(x0, 0, z0);
      batch.receiveShadow = true;
      for (let i = 0; i < rows.length; i++) {
        const [x, y, z, sx, sy, sz, angle, shade] = rows[i];
        dummy.position.set(x - x0, y, z - z0);
        dummy.scale.set(sx, sy, sz);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        if (colored) batch.setColorAt(i, color.setHex(shade));
      }
      batch.computeBoundingSphere();
      const matrices = batch.instanceMatrix.array.slice();
      const colors = batch.instanceColor?.array.slice();
      scene.add(batch);
      batches.push({ batch, rows, matrices, colors, x0, z0 });
    }
    add(crowns, foliage, leafMaterial, true);
    add(trunks, trunk, trunkMaterial, false);
  }

  return function updateVegetation(preset, expansions) {
    const roads = segments(expansions.filter(site => site.road).map(site => asRoadCurve(site.road)));
    for (const { batch, rows, matrices, colors, x0, z0 } of batches) {
      const relevant = expansions.filter(site => !site.internal && Math.abs(site.x - x0 - tileSize / 2) < tileSize / 2 + site.width / 2 + 8 &&
        Math.abs(site.z - z0 - tileSize / 2) < tileSize / 2 + site.depth / 2 + 8);
      let count = 0;
      const maximum = Math.floor(rows.length * preset.density);
      for (let i = 0; i < maximum; i++) {
        const [x, , z] = rows[i];
        if (relevant.some(site => Math.abs(x - site.x) < site.width / 2 + 5 && Math.abs(z - site.z) < site.depth / 2 + 5) ||
          byRoad(roads, x, z)) continue;
        batch.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), count * 16);
        if (colors) batch.instanceColor.array.set(colors.subarray(i * 3, i * 3 + 3), count * 3);
        count++;
      }
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
      if (colors) batch.instanceColor.needsUpdate = true;
    }
  };
}
