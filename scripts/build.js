import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

async function copy(source, destination) {
  const target = new URL('dist/' + destination, root);
  await mkdir(new URL('./', target), { recursive: true });
  await cp(new URL(source, root), target, { recursive: true, force: true });
}

const three = 'node_modules/three/';
await rm(new URL('dist/', root), { recursive: true, force: true });
await Promise.all([
  copy('index.html', 'index.html'),
  copy('src/', 'src/'),
  copy('assets/', 'assets/'),
  copy(three + 'LICENSE', 'vendor/three/LICENSE'),
  copy(three + 'build/three.module.js', 'vendor/three/three.module.js'),
  copy(three + 'build/three.core.js', 'vendor/three/three.core.js'),
  copy(three + 'examples/jsm/controls/OrbitControls.js', 'vendor/three/addons/controls/OrbitControls.js'),
  copy(three + 'examples/jsm/utils/BufferGeometryUtils.js', 'vendor/three/addons/utils/BufferGeometryUtils.js'),
]);
console.log('Static game ready in dist/');
