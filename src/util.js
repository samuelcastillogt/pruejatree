import * as THREE from 'three';

const GEO = {};

export function makeSprite(tex, z, w = 16, h = w) {
  GEO[`${w}x${h}`] ??= new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(GEO[`${w}x${h}`], new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 }));
  mesh.position.z = z;
  return mesh;
}

export function removeSprite(mesh) {
  mesh.parent?.remove(mesh);
  mesh.material.dispose();
}

// Coloca un sprite de 16x16 cuya esquina superior izquierda es (x, y) en coords de mundo (y hacia abajo)
export function place(mesh, x, y) {
  mesh.position.x = Math.round(x) + 8;
  mesh.position.y = -(Math.round(y) + 8);
}

export const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
export const randomDir = () => DIR_NAMES[Math.floor(Math.random() * 4)];
