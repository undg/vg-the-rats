import * as THREE from "three";
import { Client } from "@colyseus/sdk";
import "./style.css";

type Rat = { id: string; name: string; x: number; z: number; state: "free" | "carried" | "caged" };
type World = { rats: Rat[]; cat: { x: number; z: number; carrying: string | null } };
const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = '<div id="game"></div><div class="panel"><details><summary aria-label="Game menu" title="Game menu">☰</summary><div class="menu"><label for="name">Name (optional)</label><input id="name" maxlength="20" placeholder="Your name"><p id="status" role="status">Connecting…</p><div id="players"></div><p>Hold the mouse button or touch the room to steer toward that point.</p></div></details><button id="start" disabled>Start</button></div>';
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
nameInput.value = localStorage.getItem("rat-name") || "";
const status = document.querySelector<HTMLElement>("#status")!;
const players = document.querySelector<HTMLElement>("#players")!;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x92c8d1);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 20, 18);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.querySelector("#game")!.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x625b4a, 2));
const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xd8bd88 }));
floor.position.y = -0.15;
scene.add(floor);
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xedd8ac });
for (const [x, z, w, d] of [[0,-8,20,0.3], [0,8,20,0.3], [-10,0,0.3,16], [10,0,0.3,16]]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), wallMaterial);
  wall.position.set(x, .5, z);
  scene.add(wall);
}
const cage = new THREE.Group();
const cageMaterial = new THREE.MeshStandardMaterial({ color: 0x6d7882 });
for (let i = -2; i <= 2; i++) {
  for (const side of [-1, 1]) {
    for (const [x, z] of [[i * .5, side], [side, i * .5]]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2, 8), cageMaterial);
      bar.position.set(x, 1, z);
      cage.add(bar);
    }
  }
}
cage.position.set(-7, 0, -5);
scene.add(cage);
const cat = new THREE.Group();
const catMaterial = new THREE.MeshStandardMaterial({ color: 0xd88641 });
const catBody = new THREE.Mesh(new THREE.SphereGeometry(.8, 16, 12), catMaterial);
catBody.scale.set(1, .8, 1.2); catBody.position.y = .65; cat.add(catBody);
for (const x of [-.45, .45]) {
  const ear = new THREE.Mesh(new THREE.ConeGeometry(.25, .55, 4), catMaterial);
  ear.position.set(x, 1.4, -.4); cat.add(ear);
}
scene.add(cat);
const meshes = new Map<string, THREE.Group>();
function createRat(own: boolean) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: own ? 0xeaa36c : 0x9996a4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.48, 16, 12), material);
  body.scale.set(1, .7, 1.3); body.position.y = .35; group.add(body);
  for (const x of [-.27, .27]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 8), material);
    ear.position.set(x, .7, -.3); group.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.04, .08, .8, 8), new THREE.MeshStandardMaterial({ color: 0xdc9f9c }));
  tail.rotation.x = Math.PI / 2; tail.position.set(0, .18, .8); group.add(tail);
  return group;
}
window.addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
renderer.setAnimationLoop(() => renderer.render(scene, camera));

let pointerTarget: THREE.Vector3 | undefined;
let ownRat: THREE.Group | undefined;
let sendMoveWith = (_x: number, _z: number) => {};
function sendMove() {
  let x = 0, z = 0;
  if (pointerTarget && ownRat) {
    x = pointerTarget.x - ownRat.position.x;
    z = pointerTarget.z - ownRat.position.z;
    const distance = Math.hypot(x, z);
    if (distance <= .1) { x = 0; z = 0; }
    else {
      const speed = Math.min(1, distance / 2);
      x = x / distance * speed;
      z = z / distance * speed;
    }
  }
  sendMoveWith(x, z);
}
window.addEventListener("blur", () => { activePointer = undefined; pointerTarget = undefined; sendMove(); });
const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let activePointer: number | undefined;
function steer(event: PointerEvent) {
  const bounds = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  pointerTarget = raycaster.ray.intersectPlane(ground, new THREE.Vector3()) ?? undefined;
  sendMove();
}
renderer.domElement.addEventListener("pointerdown", (event) => {
  if (activePointer !== undefined || (event.pointerType === "mouse" && event.button !== 0)) return;
  activePointer = event.pointerId;
  renderer.domElement.setPointerCapture(event.pointerId);
  steer(event);
});
renderer.domElement.addEventListener("pointermove", (event) => { if (event.pointerId === activePointer) steer(event); });
function stopPointer(event: PointerEvent) {
  if (event.pointerId !== activePointer) return;
  activePointer = undefined;
  pointerTarget = undefined;
  sendMove();
}
renderer.domElement.addEventListener("pointerup", stopPointer);
renderer.domElement.addEventListener("pointercancel", stopPointer);
renderer.domElement.addEventListener("lostpointercapture", stopPointer);

async function connect() {
  const button = document.querySelector<HTMLButtonElement>("#start")!;
  try {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const client = new Client(`${protocol}//${location.host}/colyseus`);
    const room = await client.joinOrCreate("game");
    status.textContent = "Watching. Press Start to play.";
    button.disabled = false;
    button.addEventListener("click", () => {
      const name = nameInput.value.trim();
      localStorage.setItem("rat-name", name);
      room.send("start", name);
      button.disabled = true;
      button.hidden = true;
      document.querySelector<HTMLDetailsElement>(".panel details")!.open = false;
    });
    sendMoveWith = (x, z) => room.send("move", { x, z });
    room.onMessage("world", ({ rats, cat: catState }: World) => {
      cat.position.set(catState.x, 0, catState.z);
      const ids = new Set(rats.map((rat) => rat.id));
      for (const [id, mesh] of meshes) if (!ids.has(id)) { scene.remove(mesh); meshes.delete(id); }
      for (const rat of rats) {
        let mesh = meshes.get(rat.id);
        if (!mesh) { mesh = createRat(rat.id === room.sessionId); meshes.set(rat.id, mesh); scene.add(mesh); }
        mesh.position.set(rat.x, rat.state === "carried" ? .8 : 0, rat.z);
        if (rat.id === room.sessionId) {
          ownRat = mesh;
          status.textContent = rat.state === "caged" ? "Caught! Escape puzzles are coming later." : rat.state === "carried" ? "The cat caught you!" : "Connected";
        }
      }
      if (pointerTarget) sendMove();
      players.textContent = "Rats: " + rats.map((rat) => rat.name + (rat.id === room.sessionId ? " (you)" : "")).join(", ");
    });
    room.onLeave(() => { status.textContent = "Disconnected. Refresh to rejoin."; button.disabled = true; sendMoveWith = () => {}; });
  } catch {
    status.textContent = "Could not connect. Check the server and refresh.";
  }
}
void connect();
