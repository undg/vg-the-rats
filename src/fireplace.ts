import * as THREE from "three";

const brick = new THREE.MeshStandardMaterial({ color: 0xa6533f });
const trim = new THREE.MeshStandardMaterial({ color: 0x503022 });
const trimHighlight = new THREE.MeshStandardMaterial({ color: 0x79503a });
const mortar = new THREE.MeshStandardMaterial({ color: 0xd8b9a0 });
const firebrick = new THREE.MeshStandardMaterial({ color: 0x69504a });
const ember = new THREE.MeshStandardMaterial({ color: 0xc34a1c, emissive: 0x7a1d00 });
const hearth = new THREE.MeshStandardMaterial({ color: 0x453b39 });
const logMaterial = new THREE.MeshStandardMaterial({ color: 0x68402d });
const orange = new THREE.MeshStandardMaterial({ color: 0xff8524, emissive: 0x9b3100 });
const yellow = new THREE.MeshStandardMaterial({ color: 0xffd45c, emissive: 0xa34a00 });

export class Fireplace extends THREE.Group {
  private flames: THREE.Group[] = [];

  constructor() {
    super();
    const box = (size: [number, number, number], position: [number, number, number], material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      this.add(mesh);
    };
    box([4, .3, 1.6], [0, .15, 0], brick);
    box([.55, 2.6, 1.4], [-1.65, 1.6, 0], brick);
    box([.55, 2.6, 1.4], [1.65, 1.6, 0], brick);
    box([4, .45, 1.6], [0, 3.025, 0], trim);
    box([3.45, .15, 1.45], [0, 2.725, 0], trim);
    box([3.8, .035, .02], [0, 3.13, .79], trimHighlight);
    box([3.8, .035, .02], [0, 2.92, .79], trimHighlight);
    for (const x of [-1.35, 1.35]) box([.18, .16, .035], [x, 3.025, .782], trimHighlight);
    box([2.8, 2.5, .25], [0, 1.55, -.55], hearth);
    box([2.5, .18, .8], [0, .4, .1], hearth);
    // Alternating joints give the piers a running-bond brick pattern.
    for (const x of [-1.65, 1.65]) {
      for (let row = 0; row < 5; row++) {
        const bottom = .3 + row * .5;
        if (row > 0) box([.53, .025, .012], [x, bottom, .706], mortar);
        const joints = row % 2 === 0 ? [0] : [-.14, .14];
        for (const offset of joints) box([.022, .48, .012], [x + offset, bottom + .25, .706], mortar);
      }
    }
    // Dark firebricks and embers add depth inside the opening.
    for (let row = 0; row < 4; row++) {
      const y = .72 + row * .45;
      box([2.65, .02, .012], [0, y, -.419], firebrick);
      for (let column = -2; column <= 2; column++) {
        const x = column * .5 + (row % 2) * .25;
        if (Math.abs(x) < 1.3) box([.02, .43, .012], [x, y + .225, -.419], firebrick);
      }
    }
    box([1.7, .06, .45], [0, .51, .08], ember);
    for (const z of [-.08, .2]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1.55, 10), logMaterial);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, .58, z);
      this.add(log);
    }
    for (const [x, height, material] of [[-.55, .75, orange], [0, 1.15, yellow], [.55, .9, orange]] as const) {
      const flame = new THREE.Group();
      flame.position.set(x, .62, .08);
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(.3, height, 8), material);
      tongue.position.y = height / 2;
      flame.add(tongue);
      this.add(flame);
      this.flames.push(flame);
    }
    this.updateFlames(0);
  }

  updateFlames(seconds: number) {
    for (const [index, flame] of this.flames.entries()) {
      const phase = seconds * 7 + index * 2.1;
      flame.scale.y = 1 + .16 * Math.sin(phase) + .06 * Math.sin(phase * 1.7);
      flame.rotation.z = .12 * Math.sin(phase * .8);
    }
  }
}
