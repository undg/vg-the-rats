import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { steel, stone } from "./surface-textures";

const enamel = new THREE.MeshStandardMaterial({ color: 0xf4f1e9, roughness: .31 });
const gasket = new THREE.MeshStandardMaterial({ color: 0x343639, roughness: .87 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x213846, roughness: .16, clearcoat: 1 });
const cabinet = new THREE.MeshStandardMaterial({ color: 0x78978c, roughness: .52 });
const inset = new THREE.MeshStandardMaterial({ color: 0x527167 });
const counter = new THREE.MeshStandardMaterial({ color: 0xffeed4, map: stone, bumpMap: stone, bumpScale: .006 });
const led = new THREE.MeshBasicMaterial({ color: 0x95efcf });

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material, radius = .04) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, radius), material);
  mesh.position.set(...position);
  group.add(mesh);
}

function pipe(group: THREE.Group, points: [number, number, number][], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 12), steel));
}

export function createFridge() {
  const group = new THREE.Group();
  box(group, [1.87, .14, 1.55], [0, .07, -.05], gasket);
  box(group, [2, 3.49, 1.51], [0, 1.855, -.145], enamel, .09);
  for (const [y, height, grip] of [[1.25, 2.22, .92], [2.985, 1.17, .56]]) {
    box(group, [1.91, height, .065], [0, y, .624], gasket, .025);
    box(group, [1.99, height - .014, .15], [0, y, .708], steel, .07);
    const bottom = y - grip / 2, top = y + grip / 2;
    pipe(group, [
      [-.76, bottom, .77], [-.76, bottom + .055, .852], [-.76, bottom + .12, .852],
      [-.76, top - .12, .852], [-.76, top - .055, .852], [-.76, top, .77],
    ], .034);
  }
  return group;
}

export function createSink() {
  const group = new THREE.Group();
  box(group, [2.85, .16, 1.52], [0, .08, -.08], inset);
  box(group, [2.94, 1.48, 1.61], [0, .9, -.075], cabinet);
  for (const x of [-.73, .73]) {
    box(group, [1.435, 1.43, .075], [x, .9, .76], inset);
    for (const side of [-1, 1]) {
      box(group, [.14, 1.43, .09], [x + side * .646, .9, .79], cabinet, .014);
      box(group, [1.16, .14, .09], [x, .9 + side * .645, .79], cabinet, .014);
    }
    box(group, [.065, .32, .105], [x - Math.sign(x) * .52, 1.26, .845], steel);
  }
  // A genuine opening in the slab keeps the bowl below the work surface.
  const slab = new THREE.Shape();
  slab.moveTo(-1.5, -.9).lineTo(1.5, -.9).lineTo(1.5, .9).lineTo(-1.5, .9).closePath();
  const hole = new THREE.Path();
  hole.moveTo(-.76, -.55).lineTo(-.76, .45).lineTo(.76, .45).lineTo(.76, -.55).closePath();
  slab.holes.push(hole);
  const top = new THREE.Mesh(new THREE.ExtrudeGeometry(slab, { depth: .19, bevelEnabled: false }), counter);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 1.64;
  group.add(top);
  box(group, [1.54, .035, 1.02], [0, 1.65, .05], steel);
  for (const side of [-1, 1]) {
    box(group, [.055, .2, 1.05], [side * .748, 1.75, .05], steel);
    box(group, [1.54, .2, .055], [0, 1.75, .05 + side * .49], steel);
  }
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(.098, .098, .01, 32), gasket);
  drain.position.set(0, 1.669, -.13);
  group.add(drain);
  pipe(group, [[0, 1.8, -.65], [0, 2.16, -.65], [0, 2.31, -.55], [0, 2.31, -.3], [0, 2.15, -.22]], .049);
  box(group, [.16, .17, .16], [0, 1.91, -.65], steel);
  return group;
}

function appliance() {
  const group = new THREE.Group();
  box(group, [2, 2.1, 1.65], [0, 1.05, -.075], enamel, .065);
  box(group, [1.95, .35, .11], [0, 1.865, .79], steel);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(.119, .125, .06, 32), enamel);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(-.18, 1.864, .865);
  group.add(dial);
  box(group, [.014, .054, .009], [-.18, 1.935, .895], gasket);
  box(group, [.54, .18, .02], [.49, 1.865, .85], glass);
  for (const x of [.32, .39, .46]) box(group, [.038, .018, .01], [x, 1.865, .864], led);
  box(group, [1.86, .105, .05], [0, .089, .758], gasket);
  return group;
}

export function createDishwasher() {
  const group = appliance();
  box(group, [1.94, 1.49, .09], [0, .91, .78], steel);
  box(group, [1.22, .16, .025], [0, 1.44, .826], gasket);
  box(group, [1.29, .072, .087], [0, 1.51, .852], steel);
  return group;
}

export function createWashingMachine() {
  const group = appliance();
  box(group, [.52, .22, .04], [-.644, 1.87, .852], enamel);
  box(group, [.36, .035, .012], [-.644, 1.81, .875], gasket);
  for (const [radius, width, surface] of [[.61, .062, steel], [.52, .053, gasket]] as const) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 16, 64), surface);
    rim.position.set(0, .92, .83);
    group.add(rim);
  }
  const window = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), glass);
  window.scale.set(.505, .505, .077);
  window.position.set(0, .92, .819);
  group.add(window);
  return group;
}
