import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function grainTexture(seed = 41, ribbed = false) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const noise = seeded(seed);
  const pixels = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rib = ribbed ? [5, 12, 4, -28, -10, -5, 0, 0][x % 8] : 0;
      const weather = 8 * Math.sin(x * Math.PI / 64) * Math.sin(y * Math.PI / 32) +
        5 * Math.sin((x + y) * Math.PI / 16);
      const brightness = 222 + (noise() - 0.5) * 23 + rib + weather * (ribbed ? .18 : .58);
      pixels.data.set([brightness, brightness, brightness, 255], (y * size + x) * 4);
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function makeMaterials() {
  const asphalt = grainTexture(41);
  const concrete = grainTexture(51);
  const surface=concrete.image.getContext('2d');
  // Fine saw cuts define the scale of a concrete loading apron.
  surface.fillStyle='rgba(55,58,56,.35)';
  surface.fillRect(0,0,1,128);surface.fillRect(0,0,128,1);
  surface.fillStyle='rgba(255,255,255,.16)';
  surface.fillRect(1,0,1,128);surface.fillRect(0,1,128,1);
  concrete.needsUpdate=true;
  const rib = grainTexture(33, true);
  const standard = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...options });
  return {
    asphalt: standard(0x535553, { map: asphalt, roughness: 1 }),
    gravel: standard(0xa49b7f, { map: concrete, roughness: 1 }),
    earth: standard(0x71694b, { map: concrete, roughness: 1 }),
    turf: standard(0x777e56, { map: asphalt, roughness: 1 }),
    roofWarm: standard(0xb4a995, { map: rib, metalness: .12 }),
    asphaltDark: standard(0x4d5659, { map: asphalt, roughness: 1 }),
    concrete: standard(0xb7b4a7, { map: concrete, roughness: 0.94 }),
    slab: standard(0x8c9798, { map: concrete }),
    charcoalPanel: standard(0x697b7d,{map:rib,metalness:.18}),
    enamel: standard(0xd0d5cc, { map: rib, metalness: .12 }),
    warmPanel: standard(0x9e8d75, { map: rib }),
    zinc: standard(0xa6bac2, { map: rib, metalness: 0.26 }),
    roof: standard(0xb8c4c9, { map: rib, metalness: 0.23 }),
    steel: standard(0x485457, { metalness: 0.36 }),
    dark: standard(0x28373e, { metalness: 0.18 }),
    tank: standard(0xd2d5ce, { metalness: 0.28 }),
    silver: standard(0x9ca9aa, { metalness: 0.4 }),
    pipe: standard(0x75837c, { metalness: 0.32 }),
    whiteLine: standard(0xcfd1c5),
    yellow: standard(0xc49b46),
    hazard: standard(0xa55439),
    glass: standard(0x3e5966, { metalness: 0.42, roughness: 0.34 }),
    tire: standard(0x242a2b, { roughness: 0.9 }),
  };
}

export function mesh(parent, geometry, material, x, y, z, cast = true) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = cast;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function box(parent, material, width, height, depth, x, y, z, cast = true) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (material.map) {
    const uv = geometry.attributes.uv;
    for (let face = 0; face < 6; face++) {
      const [u, v] = face < 2 ? [depth, height] : face < 4 ? [width, depth] : [width, height];
      for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u / 13, uv.getY(i) * v / 13);
    }
  }
  return mesh(parent, geometry, material, x, y, z, cast);
}

export function cylinder(parent, material, top, bottom, height, x, y, z, sides = 20) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), material, x, y, z);
}

export function member(parent, material, start, end, size, cylindrical = false) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const middle = from.clone().lerp(to, 0.5);
  const length = from.distanceTo(to);
  const beam = cylindrical
    ? cylinder(parent, material, size, size, length, ...middle, 8)
    : box(parent, material, size, length, size, ...middle);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return beam;
}

export function label(parent, text, { width, height, x, y, z, color = '#d4e0e5', background = '#273c45' }) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, 512, 96);
  context.font = 'bold 53px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, 256, 49, 484);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return mesh(parent, new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 }), x, y, z, false);
}

// Bake fixed meshes in local space, with separate batches for each material and shadow mode.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map();
  group.traverse(object => {
    if (!object.isMesh) return;
    const key = `${object.material.uuid}:${object.castShadow}`;
    const batch = batches.get(key) ?? { material: object.material, cast: object.castShadow, geometries: [] };
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));
    batch.geometries.push(geometry);
    batches.set(key, batch);
    object.geometry.dispose();
  });
  group.clear();
  for (const { material, cast, geometries } of batches.values()) {
    mesh(group, mergeGeometries(geometries), material, 0, 0, 0, cast);
    geometries.forEach(geometry => geometry.dispose());
  }
}
