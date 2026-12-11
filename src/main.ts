import * as THREE from "three";
import { Client } from "@colyseus/sdk";
import "./style.css";

type Rat = { id: string; name: string; x: number; z: number };
const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = '<div id="game"></div><div class="panel"><h1>Cat & Rats</h1><form id="join"><input id="name" maxlength="20" placeholder="Your name" required aria-label="Your name"> <button>Join</button></form><p id="status">Enter your name to join.</p><div id="players"></div><p><label>Movement: <select id="controls"><option value="esdf">ESDF</option><option value="wasd">WASD</option></select></label></p><p>Arrow keys also move. On touchscreens, drag to steer.</p></div>';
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

const controls = document.querySelector<HTMLSelectElement>("#controls")!;
controls.value = localStorage.getItem("rat-controls") === "wasd" ? "wasd" : "esdf";
controls.addEventListener("change", () => { localStorage.setItem("rat-controls", controls.value); keys.clear(); sendMove(); });
const keys = new Set<string>();
let touchX = 0, touchZ = 0;
let sendMove = () => {};
function updateMove() {
  const esdf = controls.value === "esdf";
  let x = Number(keys.has(esdf ? "f" : "d") || keys.has("arrowright")) - Number(keys.has(esdf ? "s" : "a") || keys.has("arrowleft"));
  let z = Number(keys.has(esdf ? "d" : "s") || keys.has("arrowdown")) - Number(keys.has(esdf ? "e" : "w") || keys.has("arrowup"));
  if (touchX || touchZ) { x = touchX; z = touchZ; }
  sendMove = currentSend;
  sendMoveWith(x, z);
}
let sendMoveWith = (_x: number, _z: number) => {};
const currentSend = () => updateMove();
window.addEventListener("keydown", (event) => { if (event.target instanceof HTMLInputElement) return; keys.add(event.key.toLowerCase()); sendMove(); });
window.addEventListener("keyup", (event) => { keys.delete(event.key.toLowerCase()); sendMove(); });
window.addEventListener("blur", () => { keys.clear(); touchX = touchZ = 0; sendMove(); });
let start: { x: number; y: number } | undefined;
renderer.domElement.addEventListener("pointerdown", (event) => { start = { x: event.clientX, y: event.clientY }; renderer.domElement.setPointerCapture(event.pointerId); });
renderer.domElement.addEventListener("pointermove", (event) => {
  if (!start) return;
  const x = event.clientX - start.x, z = event.clientY - start.y;
  const length = Math.hypot(x, z);
  touchX = length > 8 ? x / Math.max(length, 60) : 0; touchZ = length > 8 ? z / Math.max(length, 60) : 0;
  sendMove();
});
function stopTouch() { start = undefined; touchX = touchZ = 0; sendMove(); }
renderer.domElement.addEventListener("pointerup", stopTouch);
renderer.domElement.addEventListener("pointercancel", stopTouch);

document.querySelector<HTMLFormElement>("#join")!.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  localStorage.setItem("rat-name", name);
  const button = document.querySelector<HTMLButtonElement>("button")!;
  button.disabled = true;
  status.textContent = "Connecting…";
  try {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const client = new Client(`${protocol}//${location.host}/colyseus`);
    const room = await client.joinOrCreate("game", { name });
    document.querySelector<HTMLFormElement>("#join")!.hidden = true;
    status.textContent = "Connected";
    sendMoveWith = (x, z) => room.send("move", { x, z });
    sendMove = currentSend;
    room.onMessage("rats", (rats: Rat[]) => {
      const ids = new Set(rats.map((rat) => rat.id));
      for (const [id, mesh] of meshes) if (!ids.has(id)) { scene.remove(mesh); meshes.delete(id); }
      for (const rat of rats) {
        let mesh = meshes.get(rat.id);
        if (!mesh) { mesh = createRat(rat.id === room.sessionId); meshes.set(rat.id, mesh); scene.add(mesh); }
        mesh.position.set(rat.x, 0, rat.z);
      }
      players.textContent = "Rats: " + rats.map((rat) => rat.name + (rat.id === room.sessionId ? " (you)" : "")).join(", ");
    });
    room.onLeave(() => { status.textContent = "Disconnected. Refresh to rejoin."; sendMoveWith = () => {}; });
  } catch {
    status.textContent = "Could not join the game. Check the server and try again.";
    button.disabled = false;
  }
});
