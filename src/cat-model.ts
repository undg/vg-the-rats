import * as THREE from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { heldCatPose } from "./cat-held";

// Bake the markings once. Sphere UVs run around the animal and along its spine.
function coat(part: "body" | "face" | "tail" | "leg") {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    const v = row / (size - 1);
    for (let col = 0; col < size; col++) {
      const u = col / size;
      const angle = 2 * Math.PI * u;
      const grain = Math.random() - .5;
      let phase: number;
      let strength = 1;
      let pale = 0;
      if (part === "body") {
        const back = -Math.sin(angle);
        const z = -Math.cos(v * Math.PI);
        phase = 5 * z + .38 * back + .12 * Math.sin(17 * z + 4 * back);
        strength = THREE.MathUtils.smoothstep(back, -.65, .25);
        pale = THREE.MathUtils.smoothstep(-back, .35, .95);
      } else if (part === "face") {
        phase = 9 * u + .13 * Math.sin(18 * v);
        strength = THREE.MathUtils.smoothstep(v, .51, .68);
        pale = THREE.MathUtils.smoothstep(1 - v, .5, .75);
      } else {
        phase = part === "tail" ? u * 7 : v * 4;
        strength = part === "tail" ? 1 : .55;
      }
      const stripe = strength * THREE.MathUtils.smoothstep(Math.cos(phase * 2 * Math.PI + grain * .4), .25, .95);
      const fur = 24 * grain + 6 * Math.sin(angle * 83 + v * 32);
      pixels.set([Math.min(255, 231 - 72 * stripe + 14 * pale + fur), 135 - 65 * stripe + 77 * pale + fur, 54 - 29 * stripe + 111 * pale + fur, 255], (row * size + col) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 1 });
}

// One batch of tapered tufts per moving surface. Sample the coat UV at
// each root so the stripe pattern continues all the way out to the tips.
function fluff(mesh: THREE.Mesh, count: number, length: number, groom: THREE.Vector3, face = false) {
  if (!(mesh.material instanceof THREE.MeshStandardMaterial)) return;
  const sampler = new MeshSurfaceSampler(mesh).build();
  const root = new THREE.Vector3(), normal = new THREE.Vector3(), uv = new THREE.Vector2();
  const width = new THREE.Vector3(), tip = new THREE.Vector3();
  const positions = [], normals = [], uvs = [];
  for (let i = 0; i < count; i++) {
    sampler.sample(root, normal, undefined, uv);
    if (face && root.z > .62) continue;
    width.randomDirection().cross(normal).normalize().multiplyScalar(length * .23);
    tip.copy(root).addScaledVector(normal, length * (.48 + Math.random() * .65))
      .addScaledVector(groom, length).addScaledVector(width, Math.random() * 2 - 1);
    positions.push(root.x - width.x, root.y - width.y, root.z - width.z,
      root.x + width.x, root.y + width.y, root.z + width.z, tip.x, tip.y, tip.z);
    for (let j = 0; j < 3; j++) {
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(uv.x, uv.y);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const material = mesh.material.clone();
  material.side = THREE.DoubleSide;
  mesh.add(new THREE.Mesh(geometry, material));
}

export function catTurn(current: number, target: number, dt: number, velocity = 0) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  // Critically damped steering eases into corners and absorbs small path corrections.
  const decay = Math.exp(-13 * dt);
  const change = (velocity - 13 * delta) * dt;
  const step = THREE.MathUtils.clamp(delta + (change - delta) * decay, -6 * dt, 6 * dt);
  return {
    heading: current + step,
    velocity: THREE.MathUtils.clamp((velocity - 13 * change) * decay, -6, 6),
    lead: THREE.MathUtils.clamp(delta - step, -.4, .4),
  };
}

export function createCat() {
  const cat = new THREE.Group();
  const torso = new THREE.Group();
  const catHead = new THREE.Group();
  // Rotate around the child's grip, leaving signs and hearts upright.
  const grip = new THREE.Group();
  const bodyRoot = new THREE.Group();
  grip.position.y = .8;
  bodyRoot.position.y = -.8;
  cat.add(grip);
  grip.add(bodyRoot);
  bodyRoot.add(torso, catHead);
  catHead.position.set(0, 1.02, .81);
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  const solid = (color: number) => new THREE.MeshStandardMaterial({ color });
  const ginger = coat("body"), face = coat("face"), limb = coat("leg");
  const cream = solid(0xffe6c6), dark = solid(0x251b15), pink = solid(0xd78276);
  const iris = solid(0xb7c561), white = solid(0xffffff);
  function oval(parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  // Narrow the waist between the haunches and shoulders.
  const body = oval(torso, ginger, 0, .79, -.13, .49, 1.02, .43);
  body.rotation.x = Math.PI / 2;
  body.geometry = sphere.clone();
  const vertices = body.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const z = vertices.getY(i);
    const width = 1.18 - .32 * Math.exp(-18 * z * z);
    vertices.setX(i, vertices.getX(i) * width);
    vertices.setZ(i, vertices.getZ(i) * (.85 + .24 * width) - .14 * z * z);
  }
  body.geometry.computeVertexNormals();
  fluff(body, 11000, .14, new THREE.Vector3(0, -.76, 0));
  oval(torso, limb, 0, .85, .55, .36, .46, .34).rotation.x = .52;
  oval(torso, cream, 0, .72, .66, .27, .34, .22);
  fluff(oval(catHead, face, 0, 0, 0, .44, .385, .39), 4800, .155, new THREE.Vector3(0, -.55, -.42), true);
  const ears: THREE.Group[] = [];
  const open: THREE.Mesh[] = [], closed: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * .235, .22, -.04);
    ear.rotation.z = -side * .32;
    catHead.add(ear);
    ears.push(ear);
    for (const inner of [false, true]) {
      const shell = new THREE.Mesh(new THREE.ConeGeometry(.195, .39, 4), inner ? pink : limb);
      shell.scale.set(inner ? .65 : 1, inner ? .7 : 1, inner ? .18 : .62);
      shell.position.set(0, .145, inner ? .075 : 0);
      ear.add(shell);
    }
    oval(catHead, cream, side * .095, -.125, .335, .14, .105, .115);
    const x = side * .18;
    open.push(oval(catHead, dark, x, .043, .343, .098, .083, .047),
      oval(catHead, iris, x, .043, .354, .087, .073, .046),
      oval(catHead, dark, x, .043, .394, .024, .064, .012),
      oval(catHead, white, x - .023, .074, .405, .016, .016, .009));
    closed.push(oval(catHead, dark, x, .04, .36, .091, .012, .023));
    for (const spread of [-1, 0, 1]) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(.002, .006, .48, 4), cream);
      whisker.position.set(side * .39, -.135 + spread * .054, .406);
      whisker.rotation.z = side * (-Math.PI / 2 + spread * .22);
      catHead.add(whisker);
    }
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.075, .076, 3), pink);
  nose.position.set(0, -.058, .445);
  nose.rotation.z = Math.PI;
  catHead.add(nose);

  const tail = new THREE.Group();
  tail.position.set(0, .88, -.97);
  torso.add(tail);
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(), new THREE.Vector3(0, .08, -.41), new THREE.Vector3(.06, .42, -.86),
    new THREE.Vector3(.15, .84, -1), new THREE.Vector3(.26, .96, -.86),
  ]);
  const brush = new THREE.Mesh(new THREE.TubeGeometry(path, 32, .092, 10), coat("tail"));
  fluff(brush, 3200, .059, new THREE.Vector3(0, .25, -.26));
  tail.add(brush);
  oval(tail, solid(0xa84c1d), .26, .96, -.86, .094, .094, .094);

  const legs: { hip: THREE.Group; upper: THREE.Mesh; lower: THREE.Mesh; paw: THREE.Mesh; front: boolean; side: number }[] = [];
  for (const side of [-1, 1]) {
    for (const front of [false, true]) {
      const hip = new THREE.Group();
      hip.position.set(side * .265, .76, front ? .48 : -.71);
      bodyRoot.add(hip);
      const upper = oval(hip, limb, 0, 0, 0, front ? .14 : .21, .32, front ? .155 : .255);
      fluff(upper, 700, .17, new THREE.Vector3(0, -.58, 0));
      const lower = oval(hip, limb, 0, 0, 0, .092, .24, .1);
      const paw = oval(hip, cream, 0, -.67, 0, .123, .09, .17);
      paw.name = `paw-${side}-${front ? "front" : "hind"}`;
      legs.push({ hip, upper, lower, paw, front, side });
    }
  }

  const mouth = new THREE.Group();
  mouth.position.set(0, -.19, .46);
  catHead.add(mouth);
  let cycle = 0, seconds = 0, moving = 0, celebration = 0;
  function animate(dt: number, distance: number, held: boolean, airborne: boolean, sleeping: boolean, drinking: boolean,
    { carrying = false, turn = 0, look = 0 } = {}) {
    seconds += dt;
    const ease = 1 - Math.exp(-16 * dt);
    celebration = carrying && !held ? celebration + dt : 0;
    const happy = celebration > 0;
    const sway = Math.sin(celebration * 6);
    const twist = held ? Math.sin(seconds * 15) * (.75 + .25 * Math.sin(seconds * 6)) : 0;
    grip.position.y += (.8 + (held ? .1 * Math.sin(seconds * 17) : 0) - grip.position.y) * ease;
    grip.rotation.x += ((held ? .45 * Math.sin(seconds * 19) : 0) - grip.rotation.x) * ease;
    grip.rotation.y += (.65 * twist - grip.rotation.y) * ease;
    grip.rotation.z += ((held ? .8 * twist : -.12 * turn) - grip.rotation.z) * ease;
    moving += ((distance > 0 ? 1 : 0) - moving) * ease;
    cycle = (cycle + distance / 1.45) % 1;
    const bounce = moving * .026 * Math.cos(cycle * Math.PI * 4);
    torso.position.y += (bounce - (sleeping ? .32 : 0) - torso.position.y) * ease;
    torso.scale.y = 1 + .012 * Math.sin(seconds * 3);
    const yaw = held ? -.65 * twist : happy ? sway * .53 : turn + look * .32;
    catHead.rotation.y += (yaw - catHead.rotation.y) * ease;
    catHead.rotation.z += ((happy ? .16 * sway : .08 * look) - catHead.rotation.z) * ease;
    catHead.position.x += ((happy ? .12 * sway : .16 * yaw) - catHead.position.x) * ease;
    const headHeight = happy ? 1.24 + .04 * sway * sway : sleeping ? .42 : drinking ? .51 + .025 * Math.sin(seconds * 13) : 1.02 + bounce * .55;
    catHead.position.y += (headHeight - catHead.position.y) * ease;
    catHead.rotation.x += ((happy ? -.38 : drinking ? .83 : sleeping ? .32 : 0) - catHead.rotation.x) * ease;
    tail.rotation.y = held ? -1.45 * twist : sleeping ? 1.6 : Math.sin(seconds * 2) * (.32 + .16 * moving) - turn;
    tail.rotation.x = sleeping ? -.83 : -.53 * moving + .08 * Math.sin(seconds * 3);
    const blink = sleeping || seconds % 4.7 > 4.58;
    for (const eye of open) eye.visible = !blink;
    for (const eye of closed) eye.visible = blink;
    for (const [i, ear] of ears.entries()) {
      ear.rotation.x = held ? -.8 : -.23 * Math.pow(Math.max(0, Math.cos(seconds * 1.7 + i)), 38);
    }
    for (const [i, { hip, upper, lower, paw, front, side }] of legs.entries()) {
      // Four beats, hind paw first. During stance the paw travels back at ground speed.
      const phase = (cycle + (side > 0 ? .5 : 0) + (front ? .25 : 0)) % 1;
      const swing = Math.max(0, (phase - .55) / .45);
      const lift = Math.sin(Math.PI * swing) * moving;
      const step = (phase < .55 ? .275 - phase : -.275 * Math.cos(Math.PI * swing)) * 1.45 * moving;
      hip.rotation.x = held ? heldCatPose(seconds, i).leg : 0;
      hip.position.y = .76 + torso.position.y;
      const z = airborne ? (front ? .4 : -.35) : sleeping ? .23 : step;
      const y = .09 - hip.position.y + (airborne ? .24 : .16 * lift);
      paw.position.set(0, y, z + .05);
      const bend = (front ? -1 : 1) * (.1 + .11 * lift);
      const knee = z * .5 + bend;
      upper.position.set(0, y * .25, knee * .5);
      upper.rotation.x = Math.atan2(-knee, -y * .5);
      lower.position.set(0, y * .75, (knee + z) * .5);
      lower.rotation.x = Math.atan2(knee - z, -y * .5);
      lower.scale.y = Math.hypot(y * .5, z - knee) * .5 + .06;
    }
  }
  animate(0, 0, false, false, false, false);
  return { cat, catHead, mouth, animate };
}
