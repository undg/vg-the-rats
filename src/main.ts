import * as THREE from "three";
import { Client } from "@colyseus/sdk";
import { joinOrReconnect, resumeAfterReconnect } from "./reconnection";
import { isRatColor, RAT_COLORS } from "../shared/rat-colors";
import { CAGE, CAT_ITEMS, LEVEL, OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import type { CatRelaxation } from "../shared/cat-activity";
import { isBlocked } from "../shared/collision";
import { createCage } from "./cage";
import { createCatItems } from "./cat-items";
import { clampZoomLevel, pinchZoomLevel, savedZoomLevel, zoomLevels } from "./camera-zoom";
import { createCageMovement, moveCagedRat, type CageMovement } from "./cage-movement";
import { updateEscapeLabel, disposeEscapeLabel } from "./escape-label";
import { createLeaderboard } from "./leaderboard";
import "./style.css";

type Rat = { id: string; name: string; color: string; x: number; z: number; y: number; surface?: "cage" | "fireplace"; state: "free" | "carried" | "caged" | "roof" | "jumping"; score: number; jumpProgress?: number; escapeProgress?: { solved: number; total: number } };
type World = { rats: Rat[]; cat: { x: number; z: number; carrying: string | null; relax?: CatRelaxation } };
type PuzzleMessage = { result: "start" | "wrong" | "next" | "escaped"; question?: { id: number; prompt: string; choices: string[]; solved: number; total: number } };
const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = '<div id="game"></div><div id="score" hidden>Score: 0</div><div class="panel"><details><summary aria-label="Game menu" title="Game menu">☰</summary><div class="menu"><label for="name">Name (optional)</label><input id="name" maxlength="20" placeholder="Your name"><fieldset id="colors"><legend>Rat color</legend></fieldset><label for="zoom">Camera zoom</label><select id="zoom"></select><button id="restart" type="button" disabled>Restart</button><p id="status" role="status">Connecting…</p><div id="players"></div><p>Hold the mouse button or touch the room to steer toward that point.</p></div></details></div><section id="puzzle" hidden aria-label="Cage escape puzzle"><div id="puzzle-progress"></div><div class="escape-track" aria-hidden="true"><span id="escape-rat">🐀</span><span>🚪</span></div><h2 id="puzzle-question"></h2><div id="puzzle-choices"></div><p id="puzzle-feedback" role="status"></p></section><div id="game-hint" hidden></div>';
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
nameInput.value = localStorage.getItem("rat-name") || "";
const savedColor = localStorage.getItem("rat-color");
let selectedColor: string = isRatColor(savedColor) ? savedColor : RAT_COLORS[0].value;
let sendColor = (_color: string) => {};
const colors = document.querySelector<HTMLFieldSetElement>("#colors")!;
for (const color of RAT_COLORS) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "rat-color";
  input.value = color.value;
  input.checked = color.value === selectedColor;
  input.setAttribute("aria-label", color.name);
  input.addEventListener("change", () => {
    selectedColor = color.value;
    localStorage.setItem("rat-color", selectedColor);
    sendColor(selectedColor);
  });
  const swatch = document.createElement("span");
  swatch.style.backgroundColor = color.value;
  label.title = color.name;
  label.append(input, swatch);
  colors.appendChild(label);
}
const status = document.querySelector<HTMLElement>("#status")!;
const score = document.querySelector<HTMLElement>("#score")!;
const players = document.querySelector<HTMLElement>("#players")!;
const restart = document.querySelector<HTMLButtonElement>("#restart")!;
const gameHint = document.querySelector<HTMLElement>("#game-hint")!;
const updateLeaderboard = createLeaderboard();
const zoom = document.querySelector<HTMLSelectElement>("#zoom")!;
for (const [index] of zoomLevels.entries()) {
  const level = String(index + 1);
  zoom.add(new Option(level, level));
}
zoom.value = String(savedZoomLevel(localStorage.getItem("camera-zoom")));
zoom.addEventListener("change", () => localStorage.setItem("camera-zoom", zoom.value));
function setZoomLevel(level: number) {
  zoom.value = String(clampZoomLevel(level));
  localStorage.setItem("camera-zoom", zoom.value);
}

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
const floor = new THREE.Mesh(new THREE.BoxGeometry(LEVEL.width, 0.3, LEVEL.depth), new THREE.MeshStandardMaterial({ color: 0xd8bd88 }));
floor.position.y = -0.15;
scene.add(floor);
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xedd8ac });
for (const [x, z, w, d] of [[0, -LEVEL.depth / 2, LEVEL.width, .3], [0, LEVEL.depth / 2, LEVEL.width, .3], [-LEVEL.width / 2, 0, .3, LEVEL.depth], [LEVEL.width / 2, 0, .3, LEVEL.depth]]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), wallMaterial);
  wall.position.set(x, .5, z);
  scene.add(wall);
}
scene.add(createCage(), createCatItems());
const pink = new THREE.MeshStandardMaterial({ color: 0xe99c9e });
const dark = new THREE.MeshStandardMaterial({ color: 0x302b31 });
const cream = new THREE.MeshStandardMaterial({ color: 0xffe4bf });
const sphere = new THREE.SphereGeometry(1, 16, 12);
function oval(group: THREE.Group, material: THREE.Material, position: [number, number, number], scale: [number, number, number]) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  group.add(mesh);
  return mesh;
}
const cat = new THREE.Group();
const catMaterial = new THREE.MeshStandardMaterial({ color: 0xe49a4b });
oval(cat, catMaterial, [0, .65, -.15], [.75, .6, .95]);
oval(cat, catMaterial, [0, .9, .65], [.65, .57, .55]);
oval(cat, cream, [0, .68, 1.12], [.36, .24, .17]);
oval(cat, pink, [0, .82, 1.25], [.1, .07, .07]);
for (const x of [-1, 1]) {
  const ear = new THREE.Mesh(new THREE.ConeGeometry(.27, .55, 4), catMaterial);
  ear.position.set(x * .43, 1.48, .55); ear.rotation.y = Math.PI / 4; cat.add(ear);
  oval(cat, pink, [x * .43, 1.42, .72], [.12, .17, .05]);
  oval(cat, dark, [x * .26, 1.02, 1.11], [.08, .11, .06]);
  for (const z of [-.65, .5]) oval(cat, catMaterial, [x * .55, .25, z], [.23, .25, .3]);
}
const catTail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, .65, -.95), new THREE.Vector3(.2, .75, -1.4), new THREE.Vector3(.55, 1.1, -1.6), new THREE.Vector3(.5, 1.4, -1.45),
]), 16, .13, 8, false), catMaterial);
cat.add(catTail);
const sleepCanvas = document.createElement("canvas");
sleepCanvas.width = 128; sleepCanvas.height = 96;
const sleepContext = sleepCanvas.getContext("2d")!;
sleepContext.font = "bold 60px sans-serif";
sleepContext.lineWidth = 6;
sleepContext.strokeStyle = "#453b39";
sleepContext.fillStyle = "white";
sleepContext.strokeText("Zz", 8, 66);
sleepContext.fillText("Zz", 8, 66);
const sleepSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sleepCanvas), transparent: true, depthWrite: false }));
sleepSign.position.set(0, 3, 0);
sleepSign.scale.set(1.4, 1.05, 1);
sleepSign.visible = false;
cat.add(sleepSign);
scene.add(cat);
let catRelaxation: CatRelaxation | undefined;
const meshes = new Map<string, THREE.Group>();
const ratMaterials = new WeakMap<THREE.Group, THREE.MeshStandardMaterial>();
function createRat(color: string) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color });
  ratMaterials.set(group, material);
  oval(group, material, [0, .35, -.1], [.46, .34, .58]);
  oval(group, material, [0, .4, .36], [.35, .29, .38]);
  oval(group, pink, [0, .38, .73], [.09, .07, .07]);
  for (const x of [-1, 1]) {
    oval(group, material, [x * .29, .67, .25], [.22, .24, .12]);
    oval(group, pink, [x * .29, .68, .35], [.14, .16, .04]);
    oval(group, dark, [x * .17, .48, .65], [.055, .065, .045]);
    for (const z of [-.4, .35]) oval(group, pink, [x * .3, .1, z], [.12, .08, .16]);
  }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .25, -.6), new THREE.Vector3(.05, .2, -.95), new THREE.Vector3(.3, .18, -1.25), new THREE.Vector3(.5, .2, -1.22),
  ]), 12, .045, 6, false), pink);
  group.add(tail);
  return group;
}
window.addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const cagedMovement = new Map<string, CageMovement>();
const positionTargets = new WeakMap<THREE.Group, THREE.Vector3>();
function setPositionTarget(mesh: THREE.Group, x: number, y: number, z: number) {
  const target = positionTargets.get(mesh);
  if (target) target.set(x, y, z);
  else {
    mesh.position.set(x, y, z);
    positionTargets.set(mesh, new THREE.Vector3(x, y, z));
  }
}
const cameraTarget = new THREE.Vector3();
let catHeight = 0;
let sleepJump = 1;
let wasSleeping = false;
let lastFrame = 0;
renderer.setAnimationLoop((time) => {
  const dt = lastFrame ? Math.min((time - lastFrame) / 1000, .05) : 0;
  lastFrame = time;
  const smoothing = 1 - Math.exp(-12 * dt);
  const catTarget = positionTargets.get(cat);
  const resting = catRelaxation?.phase === "rest";
  const sleeping = resting && catRelaxation?.activity === "sleep";
  if (sleeping !== wasSleeping) { sleepJump = 0; wasSleeping = sleeping; }
  sleepJump = Math.min(1, sleepJump + dt / .6);
  if (catTarget) {
    cat.position.x += (catTarget.x - cat.position.x) * smoothing;
    cat.position.z += (catTarget.z - cat.position.z) * smoothing;
    catHeight += (catTarget.y - catHeight) * smoothing;
    cat.position.y = catHeight + Math.sin(Math.PI * sleepJump) * .5;
  }
  sleepSign.visible = sleeping && sleepJump === 1;
  const height = sleeping ? .65 : 1;
  cat.scale.y += (height - cat.scale.y) * smoothing;
  const tilt = resting && catRelaxation?.activity === "drink" ? .15 + Math.sin(time / 180) * .05 : 0;
  cat.rotation.x += (tilt - cat.rotation.x) * smoothing;
  for (const [id, mesh] of meshes) {
    const target = positionTargets.get(mesh);
    if (target && !cagedMovement.has(id)) mesh.position.lerp(target, smoothing);
  }
  for (const [id, movement] of cagedMovement) {
    const mesh = meshes.get(id);
    if (!mesh) continue;
    moveCagedRat(movement, dt);
    mesh.position.set(CAGE.x + movement.x, .2, CAGE.z + movement.z);
    mesh.rotation.y = movement.angle;
  }
  const follow = followCat ? cat.position : started && ownRat ? ownRat.position : scene.position;
  cameraTarget.lerp(new THREE.Vector3(follow.x, 0, follow.z), 1 - Math.exp(-5 * dt));
  const distance = zoomLevels[Number(zoom.value) - 1];
  camera.position.set(cameraTarget.x, 20 * distance, cameraTarget.z + 18 * distance);
  camera.lookAt(cameraTarget);
  camera.updateMatrixWorld();
  if (activePointer !== undefined && pointerScreen) pointerTarget = pointOnFloor(pointerScreen);
  renderer.render(scene, camera);
});

let pointerTarget: THREE.Vector3 | undefined;
let pointerScreen: { clientX: number; clientY: number } | undefined;
let ownRat: THREE.Group | undefined;
let followCat = false;
let spawn: ((x: number, z: number) => void) | undefined;
let ownRatState: Rat["state"] | undefined;
let ownRoofHeight = 2;
let started = false;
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
window.addEventListener("blur", () => { activePointer = undefined; pointerTarget = undefined; pointerScreen = undefined; touches.clear(); pinch = undefined; pinching = false; sendMove(); });
const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let activePointer: number | undefined;
const touches = new Map<number, { x: number; y: number }>();
let pinching = false;
let pinch: { distance: number; level: number } | undefined;
function touchDistance() {
  const [a, b] = touches.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
renderer.domElement.addEventListener("wheel", (event) => {
  if (!event.deltaY) return;
  event.preventDefault();
  setZoomLevel(Number(zoom.value) + Math.sign(event.deltaY));
}, { passive: false });
function pointOnFloor(event: { clientX: number; clientY: number }) {
  const bounds = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  ground.constant = ownRatState === "roof" ? -ownRoofHeight : 0;
  return raycaster.ray.intersectPlane(ground, new THREE.Vector3()) ?? undefined;
}
function steer(event: PointerEvent) {
  pointerScreen = { clientX: event.clientX, clientY: event.clientY };
  pointerTarget = pointOnFloor(pointerScreen);
  sendMove();
}
renderer.domElement.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") {
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    renderer.domElement.setPointerCapture(event.pointerId);
    if (touches.size >= 2) {
      pinching = true;
      if (touches.size === 2) pinch = { distance: touchDistance(), level: Number(zoom.value) };
      activePointer = undefined;
      pointerTarget = undefined;
      pointerScreen = undefined;
      sendMove();
      return;
    }
    if (pinching) return;
  }
  if (activePointer !== undefined || (event.pointerType === "mouse" && event.button !== 0)) return;
  if (!started) {
    const point = pointOnFloor(event);
    if (!spawn || !point || Math.abs(point.x) > RAT_LIMIT_X || Math.abs(point.z) > RAT_LIMIT_Z || isBlocked(point, OBSTACLES, RAT_RADIUS)) return;
    spawn(point.x, point.z);
    started = true;
    gameHint.hidden = true;
  }
  gameHint.hidden = true;
  activePointer = event.pointerId;
  renderer.domElement.setPointerCapture(event.pointerId);
  steer(event);
});
renderer.domElement.addEventListener("pointermove", (event) => {
  if (touches.has(event.pointerId)) {
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinching) {
      if (pinch && touches.size === 2) setZoomLevel(pinchZoomLevel(pinch.level, pinch.distance, touchDistance()));
      return;
    }
  }
  if (event.pointerId === activePointer) steer(event);
});
function stopPointer(event: PointerEvent) {
  if (touches.delete(event.pointerId) && pinching) {
    pinch = touches.size === 2 ? { distance: touchDistance(), level: Number(zoom.value) } : undefined;
    if (touches.size === 0) pinching = false;
    return;
  }
  if (event.pointerId !== activePointer) return;
  activePointer = undefined;
  pointerTarget = undefined;
  pointerScreen = undefined;
  sendMove();
}
renderer.domElement.addEventListener("pointerup", stopPointer);
renderer.domElement.addEventListener("pointercancel", stopPointer);
renderer.domElement.addEventListener("lostpointercapture", stopPointer);

async function connect() {
  try {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const client = new Client(`${protocol}//${location.host}/colyseus`);
    const token = localStorage.getItem("rat-reconnection-token");
    const room = await joinOrReconnect(client, token);
    localStorage.setItem("rat-reconnection-token", room.reconnectionToken);
    status.textContent = "Connecting…";
    const spawnPlayer = (x: number, z: number) => {
      const name = nameInput.value.trim();
      localStorage.setItem("rat-name", name);
      room.send("start", { name, color: selectedColor, x, z });
      document.querySelector<HTMLDetailsElement>(".panel details")!.open = false;
    };
    sendMoveWith = (x, z) => room.send("move", { x, z });
    sendColor = (color) => room.send("color", color);
    const puzzle = document.querySelector<HTMLElement>("#puzzle")!;
    const progress = document.querySelector<HTMLElement>("#puzzle-progress")!;
    const escapeRat = document.querySelector<HTMLElement>("#escape-rat")!;
    const questionText = document.querySelector<HTMLElement>("#puzzle-question")!;
    const choices = document.querySelector<HTMLElement>("#puzzle-choices")!;
    const feedback = document.querySelector<HTMLElement>("#puzzle-feedback")!;
    let selectedAnswer: HTMLButtonElement | undefined;
    let answerTimer: ReturnType<typeof setTimeout> | undefined;
    room.onMessage("resume", ({ state, y, surface }: { state: Rat["state"] | null; y: number; surface?: "fireplace" }) => {
      started = state !== null;
      if (started) sendColor(selectedColor);
      spawn = state === null ? spawnPlayer : undefined;
      status.textContent = state === null ? "Watching. Tap or click the room to spawn." : "Connected";
      gameHint.hidden = state !== null && state !== "roof";
      gameHint.textContent = state === "roof" ? surface === "fireplace" ? "Hold to walk off the fireplace" : "Hold to walk off the cage" : "Tap or click to start";
      ownRatState = state ?? undefined;
      ownRoofHeight = y;
    });
    room.onDrop(() => {
      clearTimeout(answerTimer);
      selectedAnswer = undefined;
      activePointer = undefined;
      pointerTarget = undefined;
      spawn = undefined;
      ownRatState = undefined;
      puzzle.hidden = true;
      gameHint.hidden = true;
      status.textContent = "Reconnecting…";
    });
    room.onReconnect(() => resumeAfterReconnect(room, (token) => localStorage.setItem("rat-reconnection-token", token)));
    restart.addEventListener("click", () => {
      restart.disabled = true;
      room.send("reset");
    });
    room.onMessage("reset", () => {
      clearTimeout(answerTimer);
      selectedAnswer = undefined;
      restart.disabled = true;
      activePointer = undefined;
      pointerTarget = undefined;
      ownRat = undefined;
      followCat = false;
      score.hidden = true;
      started = false;
      spawn = spawnPlayer;
      const mesh = meshes.get(room.sessionId);
      if (mesh) { scene.remove(mesh); disposeEscapeLabel(mesh); ratMaterials.get(mesh)?.dispose(); meshes.delete(room.sessionId); }
      cagedMovement.delete(room.sessionId);
      puzzle.hidden = true;
      ownRatState = undefined;
      gameHint.textContent = "Tap or click to start";
      gameHint.hidden = false;
      choices.replaceChildren();
      progress.classList.remove("solved");
      status.textContent = "Watching. Tap or click the room to spawn.";
      document.querySelector<HTMLDetailsElement>(".panel details")!.open = false;
    });
    room.onMessage("puzzle", (message: PuzzleMessage) => {
      const showResult = () => {
      const { result, question } = message;
      selectedAnswer = undefined;
      if (result === "escaped") {
        puzzle.hidden = true;
        ownRatState = "roof";
        ownRoofHeight = 2;
        gameHint.textContent = "Hold to walk off the cage";
        gameHint.hidden = false;
        return;
      }
      if (!question) return;
      puzzle.hidden = false;
      ownRatState = undefined;
      gameHint.hidden = true;
      progress.textContent = `Escape progress: ${question.solved} / ${question.total}`;
      escapeRat.style.left = `calc((100% - 2rem) * ${question.solved / question.total})`;
      if (result === "next") {
        progress.classList.remove("solved");
        void progress.offsetWidth;
        progress.classList.add("solved");
      }
      questionText.textContent = question.prompt;
      feedback.textContent = result === "wrong" ? (question.total < 10 ? "Try again. One extra puzzle!" : "Try again. Maximum 10 puzzles.") : result === "next" ? "Correct! One step closer." : "Solve the puzzles to escape.";
      choices.replaceChildren();
      question.choices.forEach((choice, index) => {
        const button = document.createElement("button");
        button.textContent = choice;
        button.addEventListener("click", () => {
          selectedAnswer = button;
          for (const item of choices.querySelectorAll("button")) item.disabled = true;
          room.send("answer", { id: question.id, choice: index });
        });
        choices.appendChild(button);
      });
      };
      if (message.result !== "start" && selectedAnswer) {
        const wrong = message.result === "wrong";
        selectedAnswer.classList.add(wrong ? "answer-wrong" : "answer-correct");
        const face = document.createElement("span");
        face.className = `answer-face ${wrong ? "wrong" : "correct"}`;
        face.textContent = wrong ? "😠" : "😄";
        face.setAttribute("aria-hidden", "true");
        selectedAnswer.appendChild(face);
        answerTimer = setTimeout(showResult, 350);
      } else showResult();
    });
    room.onMessage("world", ({ rats, cat: catState }: World) => {
      catRelaxation = catState.relax;
      const resting = catRelaxation?.phase === "rest";
      const sleeping = resting && catRelaxation?.activity === "sleep";
      const bed = CAT_ITEMS.find((item) => item.type === "cat-bed")!;
      const catX = catState.x - cat.position.x, catZ = catState.z - cat.position.z;
      if (resting && catRelaxation?.activity !== "walk") cat.rotation.y = Math.PI;
      else if (Math.hypot(catX, catZ) > .001) cat.rotation.y = Math.atan2(catX, catZ);
      setPositionTarget(cat, sleeping ? bed.x : catState.x, sleeping ? .8 : 0, sleeping ? bed.z : catState.z);
      const ids = new Set(rats.map((rat) => rat.id));
      const cagedIds = rats.filter((rat) => rat.state === "caged").map((rat) => rat.id).sort();
      for (const [id, mesh] of meshes) if (!ids.has(id)) { scene.remove(mesh); disposeEscapeLabel(mesh); ratMaterials.get(mesh)?.dispose(); meshes.delete(id); cagedMovement.delete(id); }
      for (const rat of rats) {
        let mesh = meshes.get(rat.id);
        if (!mesh) { mesh = createRat(rat.color); meshes.set(rat.id, mesh); scene.add(mesh); }
        else if (rat.state !== "caged") {
          const x = rat.x - mesh.position.x, z = rat.z - mesh.position.z;
          if (Math.hypot(x, z) > .001) mesh.rotation.y = Math.atan2(x, z);
        }
        ratMaterials.get(mesh)!.color.set(rat.color);
        updateEscapeLabel(mesh, rat.state === "caged" ? rat.escapeProgress : undefined);
        if (rat.state === "caged") {
          const index = cagedIds.indexOf(rat.id);
          if (!cagedMovement.has(rat.id)) cagedMovement.set(rat.id, createCageMovement((index % 4 - 1.5) * .85, (Math.floor(index / 4) - 1) * 1.1));
        } else if (rat.state === "carried") {
          cagedMovement.delete(rat.id);
          setPositionTarget(mesh, catState.x + Math.sin(cat.rotation.y) * 1.25, .55, catState.z + Math.cos(cat.rotation.y) * 1.25);
          mesh.rotation.y = cat.rotation.y + Math.PI / 2;
        } else {
          cagedMovement.delete(rat.id);
          setPositionTarget(mesh, rat.x, rat.y, rat.z);
        }
        if (rat.id === room.sessionId) {
          ownRat = mesh;
          ownRatState = rat.state;
          ownRoofHeight = rat.y;
          followCat = rat.state === "caged";
          score.hidden = false;
          score.textContent = `Score: ${rat.score}`;
          restart.disabled = false;
          status.textContent = rat.state === "caged" ? "Solve the puzzles to escape!" : rat.state === "carried" ? "The cat caught you!" : rat.state === "roof" ? rat.surface === "fireplace" ? "Safe on the fireplace. Score decreases while resting." : "Hold to walk off the cage." : "Connected";
        }
      }
      if (pointerTarget) sendMove();
      players.textContent = "Rats: " + rats.map((rat) => rat.name + (rat.id === room.sessionId ? " (you)" : "")).join(", ");
      updateLeaderboard(rats);
    });
    room.send("resume");
    room.onLeave(() => { updateLeaderboard([]); clearTimeout(answerTimer); status.textContent = "Disconnected. Refresh to rejoin."; score.hidden = true; restart.disabled = true; puzzle.hidden = true; gameHint.hidden = true; ownRatState = undefined; spawn = undefined; sendMoveWith = () => {}; sendColor = () => {}; });
  } catch {
    status.textContent = "Could not connect. Check the server and refresh.";
  }
}
void connect();
