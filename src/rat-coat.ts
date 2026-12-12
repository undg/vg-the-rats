import * as THREE from "three";
import type { RatCoatColors } from "../shared/rat-colors";

function noise(x: number, y: number, z: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const smooth = (value: number) => value * value * (3 - 2 * value);
  const sx = smooth(x - ix), sy = smooth(y - iy), sz = smooth(z - iz);
  let result = 0;
  for (let dx = 0; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) for (let dz = 0; dz <= 1; dz++) {
    let hash = Math.imul(ix + dx, 374761393) ^ Math.imul(iy + dy, 668265263) ^ Math.imul(iz + dz, 1274126177) ^ seed;
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    const value = ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
    result += value * (dx ? sx : 1 - sx) * (dy ? sy : 1 - sy) * (dz ? sz : 1 - sz);
  }
  return result;
}

export function coatWeights(x: number, y: number, z: number, seed: number) {
  const detail = noise(x * 11 + 7, y * 11, z * 11, seed);
  const field = noise(x * 3.8, y * 3.8 + 3, z * 3.8, seed) * .8 + detail * .2;
  const edge = (threshold: number) => THREE.MathUtils.smoothstep(field, threshold - .035, threshold + .035);
  const patch = edge(.46), accent = edge(.64);
  return [1 - patch, patch - accent, accent] as const;
}

export function createRatCoat(group: THREE.Group, material: THREE.MeshStandardMaterial, colors: RatCoatColors, id: string) {
  let seed = 0;
  for (const character of id) seed = Math.imul(seed, 31) + character.charCodeAt(0) | 0;
  const parts: { geometry: THREE.BufferGeometry; weights: Float32Array }[] = [];
  const point = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object.material !== material) return;
    // Dense vertices give the irregular patch edges a soft, fur-like transition.
    if (object.geometry instanceof THREE.SphereGeometry) object.geometry = new THREE.SphereGeometry(1, 48, 32);
    const positions = object.geometry.getAttribute("position");
    const weights = new Float32Array(positions.count * 3);
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(object.matrixWorld);
      weights.set(coatWeights(point.x, point.y, point.z, seed), index * 3);
    }
    object.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(positions.count * 3), 3));
    parts.push({ geometry: object.geometry, weights });
  });
  material.color.set(0xffffff);
  material.vertexColors = true;
  let previous = "";
  function update(palette: RatCoatColors) {
    const key = palette.join(",");
    if (key === previous) return;
    previous = key;
    const shades = palette.map((color) => new THREE.Color(color));
    for (const { geometry, weights } of parts) {
      const attribute = geometry.getAttribute("color");
      for (let index = 0; index < attribute.count; index++) {
        const a = weights[index * 3], b = weights[index * 3 + 1], c = weights[index * 3 + 2];
        attribute.setXYZ(index, shades[0].r * a + shades[1].r * b + shades[2].r * c,
          shades[0].g * a + shades[1].g * b + shades[2].g * c,
          shades[0].b * a + shades[1].b * b + shades[2].b * c);
      }
      attribute.needsUpdate = true;
    }
  }
  update(colors);
  return { update, dispose: () => { for (const part of parts) part.geometry.dispose(); } };
}
