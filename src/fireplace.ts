import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { charcoal, embers, fire, masonry, timber } from "./fireplace-materials";

// Bake the static pieces once. Each material costs one draw per fireplace.
function buildSurround() {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  let seed = 73;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function add(geometry: THREE.BufferGeometry, material: THREE.Material, tint: number, variation = 0) {
    const color = new THREE.Color(tint).multiplyScalar(1 - random() * variation);
    const points = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const colors = new Float32Array(points.count * 3);
    const offset = random();
    for (let i = 0; i < points.count; i++) {
      uv.setX(i, uv.getX(i) + offset);
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material)!.push(geometry);
  }
  function block(w: number, h: number, d: number, x: number, y: number, z: number, color: number, radius = .02, material = masonry) {
    const geometry = new RoundedBoxGeometry(w, h, d, 1, radius);
    geometry.translate(x, y, z);
    add(geometry, material, color, .12);
  }

  // Honed slate hearth, recessed mortar and staggered fired-clay courses.
  block(3.88, .21, 1.5, 0, .105, 0, 0x494440);
  block(4, .13, 1.6, 0, .275, 0, 0x867e72, .035);
  const clay = [0xb06043, 0x98513d, 0xc57956, 0x994a35, 0xb97158];
  for (const side of [-1, 1]) {
    block(.59, 2.28, 1.28, side * 1.605, 1.48, 0, 0x847568);
    for (let row = 0; row < 9; row++) {
      const y = .465 + row * .25;
      const joint = row % 2 ? -.24 : .24;
      for (const [start, end] of [[-.69, joint], [joint, .69]]) {
        block(.66, .232, end - start - .018, side * 1.605, y, (start + end) / 2,
          clay[Math.floor(random() * clay.length)], .024);
      }
    }
  }
  block(2.62, 2.27, .19, 0, 1.475, -.59, 0x201c19);
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i < 5; i++) {
      const left = Math.max(-1.28, -1.28 + (i - .5 * (row % 2)) * .64);
      const right = Math.min(1.28, -1.28 + (i + 1 - .5 * (row % 2)) * .64);
      if (right <= left) continue;
      // Soot builds up above the hot centre of the firebox.
      const soot = row > 4 || Math.abs(left + right) < 1.1 ? 0x342c28 : 0x645044;
      block(right - left - .018, .264, .11, (left + right) / 2, .48 + row * .28, -.47, soot);
    }
  }
  block(3.86, .17, 1.4, 0, 2.67, 0, 0x53433b);
  block(3.92, .285, 1.48, 0, 2.89, 0, 0x935736, .04, timber);
  block(4, .22, 1.6, 0, 3.14, 0, 0xc3b6a1, .045);

  // A bed of ash and glowing coals under split, blackened wood.
  block(2.5, .07, .99, 0, .375, .1, 0x292421);
  for (let i = 0; i < 100; i++) {
    const coal = new THREE.IcosahedronGeometry(.055 + random() * .075);
    coal.scale(1.25, .68, 1).rotateY(random() * Math.PI);
    coal.translate((random() - .5) * 1.94, .43 + random() * .055, -.23 + random() * .68);
    add(coal, i % 3 ? embers : masonry, i % 3 ? 0x962d0c : 0x716862, .6);
  }
  for (const [y, z, yaw, tilt] of [[.6, -.14, -.12, 0], [.61, .31, .08, .03], [.84, .1, -.29, .14]]) {
    const log = new THREE.CylinderGeometry(.133, .166, 1.78, 14, 5).toNonIndexed();
    log.rotateZ(Math.PI / 2 + tilt).rotateY(yaw).translate(0, y, z);
    add(log, charcoal, 0x372920);
  }
  return Array.from(batches, ([material, parts]) => new THREE.Mesh(mergeGeometries(parts), material));
}

const surround = buildSurround();
export class Fireplace extends THREE.Group {
  private flames: THREE.Group[] = [];
  private glow = new THREE.PointLight(0xff812f, 3, 3.7, 1.8);

  constructor() {
    super();
    for (const part of surround) this.add(part.clone());
    this.glow.position.set(0, 1.11, .53);
    this.add(this.glow);
    for (const [x, z, height, yaw] of [[-.49, .17, 1.26, -.31], [0, -.01, 1.75, .14], [.47, .29, 1.39, .32]]) {
      const flame = new THREE.Group();
      flame.position.set(x, .53, z);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.18, height), fire);
      sheet.position.y = height / 2;
      sheet.rotation.y = yaw;
      // Offset the flow on each sheet so the three plumes never mirror one another.
      sheet.geometry.setAttribute("plume", new THREE.Float32BufferAttribute([x, x, x, x], 1));
      flame.add(sheet);
      this.add(flame);
      this.flames.push(flame);
    }
    this.updateFlames(0);
  }

  updateFlames(seconds: number) {
    fire.uniforms.seconds.value = seconds;
    this.glow.intensity = 3.4 + .48 * Math.sin(seconds * 8) + .26 * Math.sin(seconds * 17.3);
    for (const [index, flame] of this.flames.entries()) {
      const phase = seconds * 5 + index * 2.1;
      flame.scale.y = 1 + .09 * Math.sin(phase) + .045 * Math.sin(phase * 1.7);
      flame.rotation.z = .075 * Math.sin(phase * .8);
    }
  }
}
