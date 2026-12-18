import * as THREE from "three";

// Tileable value noise shared by the stone, wood grain and rising fire.
const size = 256;
let seed = 13847;
const field = new Float32Array(size * size);
for (let i = 0; i < field.length; i++) {
  seed = seed * 16807 % 2147483647;
  field[i] = seed / 2147483647;
}
export function noise(x: number, y: number, frequency: number) {
  x *= frequency;
  y *= frequency;
  const ix = Math.floor(x), iy = Math.floor(y);
  const at = (dx: number, dy: number) => field[((iy + dy) & (frequency - 1)) * size + ((ix + dx) & (frequency - 1))];
  const u = THREE.MathUtils.smoothstep(x - ix, 0, 1);
  const v = THREE.MathUtils.smoothstep(y - iy, 0, 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(0, 0), at(1, 0), u), THREE.MathUtils.lerp(at(0, 1), at(1, 1), u), v);
}

export function texture(sample: (u: number, v: number) => number) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const value = THREE.MathUtils.clamp(sample(i % size / size, Math.floor(i / size) / size), 0, 1) * 255;
    data.set([value, value, value, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const stone = texture((x, y) => {
  const strata = noise(x, y, 4) * .52 + noise(x, y, 16) * .25 + noise(x, y, 64) * .13;
  const vein = Math.exp(-90 * Math.abs(strata - .46));
  return .24 + strata * .63 + .24 * noise(x, y, 256) + .19 * vein;
});
export const oak = texture((x, y) => {
  const grain = y + .08 * noise(x, y, 4) + .012 * noise(x, y, 16);
  return .37 + .3 * noise(x, grain * 8, 8) + .12 * Math.sin(grain * Math.PI * 48) + .22 * noise(x, grain * 8, 32);
});

const weave = texture((u, v) => {
  const warp = Math.cos(u * 128 * Math.PI);
  const weft = Math.cos(v * 128 * Math.PI);
  const over = (Math.floor(u * 64) + Math.floor(v * 64)) % 2;
  return .77 - .13 * (over ? warp : weft) + .18 * noise(u, v, 256) - .1 * noise(u, v, 16);
});
const brushed = texture((u, v) => .72 + .17 * noise(u / 32, v, 256) + .11 * noise(u, v, 256));

export function fabric(color: number) {
  return new THREE.MeshStandardMaterial({ color, map: weave, bumpMap: weave, bumpScale: .008, roughness: 1 });
}

export function woodFinish(color: number) {
  return new THREE.MeshStandardMaterial({ color, map: oak, bumpMap: oak, bumpScale: .009, roughness: .48 });
}

export const steel = new THREE.MeshStandardMaterial({
  color: 0xe6edf0, map: brushed, roughnessMap: brushed, metalness: .32, roughness: .37,
});
