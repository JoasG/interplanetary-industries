import * as THREE from 'three';
import { falcon } from '../systems/operations.js';
import { earthLayout, rocketBaseY } from '../worlds/earth-layout.js';
import { cylinder, mesh, seeded } from './model-tools.js';

function livery() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1536;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e6e5dc';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const random = seeded(701);
  for (let i = 0; i < 9800; i++) {
    context.fillStyle = random() > .5 ? '#767e7410' : '#f9f8ee38';
    context.fillRect(random() * 512, random() * 1536, random() * 4 + 1, 1 + random() * 8);
  }
  for (const fraction of [.125, .236, .328, .416, .504, .583, .672, .735, .856, .889, .957]) {
    const y = (1 - fraction) * canvas.height;
    context.fillStyle = '#7d848047';
    context.fillRect(0, y, 512, 2);
    context.fillStyle = '#fffdf1b0';
    context.fillRect(0, y + 2, 512, 1);
  }
  for (const x of [70, 190, 315, 443]) {
    context.save();
    context.translate(x, 756);
    context.rotate(Math.PI / 2);
    context.font = 'bold 47px Arial, sans-serif';
    context.fillStyle = '#233840';
    context.fillText('FALCON 9', 0, 0);
    context.font = 'bold 27px Arial, sans-serif';
    context.fillStyle = '#2c5365';
    context.fillText('INTERPLANETARY', 0, 30);
    context.restore();
  }
  for (const x of [62, 182, 308, 436]) {
    context.fillStyle = '#21424f';
    context.fillRect(x - 9, 172, 18, 30);
    context.fillStyle = '#e8ede8';
    context.fillRect(x - 5, 176, 10, 22);
    context.fillStyle = '#21424f';
    context.fillRect(x - 2, 174, 4, 25);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildFalcon(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const radius = falcon.coreDiameterM / 2;
  const fairing = falcon.fairingDiameterM / 2;
  const profile = [
    [radius * .94, 1.15], [radius, 1.46], [radius, 44.15],
    [radius * 1.03, 44.62], [fairing * .99, 46.40], [fairing, 47.15], [fairing, 50.03],
    [fairing * .97, 50.89], [fairing * .87, 52.13], [fairing * .72, 53.26],
    [fairing * .53, 54.11], [fairing * .32, 54.66], [.23, falcon.heightM - .04], [0, falcon.heightM],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const skin = new THREE.MeshStandardMaterial({ map: livery(), roughness: .48, metalness: .17 });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x333e3f, roughness: .62, metalness: .25 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x686b63, roughness: .54, metalness: .31 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xa5aaa0, roughness: .61, metalness: .19 });
  mesh(group, new THREE.LatheGeometry(profile, 56), skin, 0, 0, 0);
  cylinder(group, graphite, radius * 1.005, radius * 1.005, .17, 0, 40.3, 0, 48);
  for (const height of [2.26, 34.93, 43.8, 47.12]) {
    const r = height > 46 ? fairing : radius;
    cylinder(group, rim, r + .02, r + .02, .055, 0, height, 0, 40);
  }
  cylinder(group, alloy, radius, radius * .94, .42, 0, 1.2, 0, 44);
  for (const x of [-.97, 0, .97]) for (const z of [-.97, 0, .97]) {
    cylinder(group, graphite, .19, .40, 1.05, x, .56, z, 14);
    cylinder(group, alloy, .402, .403, .068, x, .071, z, 14);
  }
  for (const side of [-1, 1]) {
    const cable = cylinder(group, rim, .059, .059, 29, side * (radius - .045), 16.77, .39, 8);
    cable.castShadow = false;
  }
  const pad = earthLayout.pad;
  group.position.set(pad.x, rocketBaseY, pad.z);
  return group;
}
