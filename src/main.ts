import * as THREE from "three";
import { childBodyPose, childLegPose, CHILD_STRIDE_LENGTH } from "./child-gait";
import { createRatTail, dragRatTail, RAT_TAIL_SEGMENTS } from "./rat-tail";
import { ratLegPose, RAT_STRIDE_LENGTH, RAT_UPPER_LEG, RAT_LOWER_LEG } from "./rat-gait";
import { Client } from "@colyseus/sdk";
import { joinOrReconnect, resumeAfterReconnect } from "./reconnection";
import { isRatColor, RAT_COLORS, type RatCoatColors } from "../shared/rat-colors";
import { createRatCoat } from "./rat-coat";
import { LEVEL } from "../shared/level";
import { defaultLevelDesign, LEVEL_SLOT_COUNT, type LevelDesign } from "../shared/level-design";
import { openDesigner } from "./designer";
import type { CatRelaxation } from "../shared/cat-activity";
import { createLevelObjects } from "./cat-items";
import { Fireplace } from "./fireplace";
import { clampZoomLevel, pinchZoomLevel, savedZoomLevel, zoomLevels } from "./camera-zoom";
import { joystickMovement } from "./joystick";
import { createCageMovement, moveCagedRat, type CageMovement } from "./cage-movement";
import { updateEscapeLabel, disposeEscapeLabel } from "./escape-label";
import { updateScoreIndicator, animateScoreIndicator, disposeScoreIndicator } from "./score-indicator";
import { updateHiddenIndicator, animateHiddenIndicator, disposeHiddenIndicator } from "./hidden-indicator";
import { updateCarryHearts, animateCarryHearts, disposeCarryHearts } from "./carry-hearts";
import { createSleepLetters } from "./cat-sleep";
import { knit, hairStrands, fur } from "./character-textures";
import { catTurn, createCat } from "./cat-model";
import { heldCatPose } from "./cat-held";
import { createDrinkSign, isCatDrinking } from "./cat-drink";
import { createLeaderboard } from "./leaderboard";
import type { SoundEvent, SoundLoop } from "../shared/sounds";
import { createSounds } from "./sounds";
import "./style.css";

type Rat = { id: string; name: string; color: string; colors: RatCoatColors; x: number; z: number; y: number; surface?: "cage" | "fireplace" | "sofa" | "fridge" | "sink" | "dishwasher" | "washing-machine"; state: "free" | "carried" | "caged" | "roof" | "jumping"; carrier?: "cat" | "kid" | "girl"; score: number; scoreEffect?: "bonus" | "loss"; hidden?: boolean; jumpProgress?: number; climbing?: boolean; escapeProgress?: { solved: number; total: number } };
type ChildState = { x: number; z: number; carrying: string | null; playing: boolean };
type World = { sounds: SoundLoop[]; rats: Rat[]; cat: { x: number; z: number; y: number; carrying: string | null; heldByKid?: boolean; jumpProgress?: number; relax?: CatRelaxation }; kid: ChildState; girl: ChildState };
type PuzzleMessage = { result: "start" | "wrong" | "next" | "escaped"; question?: { id: number; prompt: string; choices: string[]; solved: number; total: number } };
const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = '<div id="game"></div><div id="score" hidden>Score: 0</div><div class="panel"><details><summary aria-label="Game menu" title="Game menu">☰</summary><div class="menu"><label for="name">Name (optional)</label><input id="name" maxlength="20" placeholder="Your name"><div id="colors"></div><label for="zoom">Camera zoom</label><select id="zoom"></select><button id="restart" type="button" disabled>Restart</button><p id="status" role="status">Connecting…</p><div id="players"></div><p>Hold the mouse button to steer toward a point. Drag the joystick to move on touch devices.</p></div></details></div><section id="puzzle" hidden aria-label="Cage escape puzzle"><div id="puzzle-progress"></div><div class="escape-track" aria-hidden="true"><span id="escape-rat">🐀</span><span>🚪</span></div><h2 id="puzzle-question"></h2><div id="puzzle-choices"></div><p id="puzzle-feedback" role="status"></p></section><div id="game-hint" hidden></div>';
const requestedLevel = Number(new URLSearchParams(location.search).get("level") ?? 1);
const levelSlot = Number.isInteger(requestedLevel) && requestedLevel >= 1 && requestedLevel <= LEVEL_SLOT_COUNT ? requestedLevel : 1;
const levelList = document.createElement("div");
levelList.className = "level-list";
const heading = document.createElement("strong");
heading.textContent = "Levels";
levelList.append(heading);
const designerButtons = new Map<number, HTMLButtonElement>();
for (let slot = 1; slot <= LEVEL_SLOT_COUNT; slot++) {
  const row = document.createElement("div");
  const play = document.createElement("a");
  play.href = `?level=${slot}`;
  play.textContent = `Level ${slot}${slot === levelSlot ? " (current)" : ""}`;
  const edit = document.createElement("button");
  edit.type = "button";
  edit.textContent = "Design";
  designerButtons.set(slot, edit);
  edit.addEventListener("click", () => {
    edit.disabled = true;
    void openDesigner(slot, nameInput.value.trim()).catch((error: unknown) => { status.textContent = error instanceof Error ? error.message : "Could not open level designer"; }).finally(() => { void refreshEditing(); });
  });
  row.append(play, edit);
  levelList.append(row);
}
document.querySelector(".menu")!.append(levelList);
async function refreshEditing() {
  try {
    const response = await fetch("/api/levels");
    if (!response.ok) return;
    const { editing } = await response.json() as { editing: Record<string, string | null> };
    for (const [slot, button] of designerButtons) {
      const editor = editing[slot];
      button.disabled = Boolean(editor);
      button.textContent = editor ? `Editing: ${editor}` : "Design";
    }
  } catch { /* The server will still reject conflicting edit attempts. */ }
}
const menuDetails = document.querySelector<HTMLDetailsElement>(".panel details")!;
menuDetails.addEventListener("toggle", () => { if (menuDetails.open) void refreshEditing(); });
setInterval(() => { if (menuDetails.open) void refreshEditing(); }, 5000);
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
nameInput.value = localStorage.getItem("rat-name") || "";
const colorKeys = ["rat-color", "rat-color-2", "rat-color-3"];
const defaults = [RAT_COLORS[0].value, "#ffffff", "#9b6b49"];
const savedColors = colorKeys.map((key) => localStorage.getItem(key));
const selectedColors: RatCoatColors = [
  isRatColor(savedColors[0]) ? savedColors[0] : defaults[0],
  isRatColor(savedColors[1]) ? savedColors[1] : defaults[1],
  isRatColor(savedColors[2]) ? savedColors[2] : defaults[2],
];
let sendColors = (_colors: RatCoatColors) => {};
const colors = document.querySelector<HTMLElement>("#colors")!;
for (const [index, title] of ["Base coat", "Patches", "Accent patches"].entries()) {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "coat-colors";
  const legend = document.createElement("legend");
  legend.textContent = title;
  fieldset.append(legend);
  for (const color of RAT_COLORS) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = colorKeys[index];
    input.value = color.value;
    input.checked = color.value === selectedColors[index];
    input.setAttribute("aria-label", color.name);
    input.addEventListener("change", () => {
      selectedColors[index] = color.value;
      localStorage.setItem(colorKeys[index], color.value);
      sendColors(selectedColors);
    });
    const swatch = document.createElement("span");
    swatch.style.backgroundColor = color.value;
    label.title = color.name;
    label.append(input, swatch);
    fieldset.append(label);
  }
  colors.append(fieldset);
}
const status = document.querySelector<HTMLElement>("#status")!;
const score = document.querySelector<HTMLElement>("#score")!;
const players = document.querySelector<HTMLElement>("#players")!;
const restart = document.querySelector<HTMLButtonElement>("#restart")!;
const gameHint = document.querySelector<HTMLElement>("#game-hint")!;
const freezeNotice = document.createElement("div");
freezeNotice.id = "edit-freeze"; freezeNotice.hidden = true; freezeNotice.setAttribute("role", "status");
document.body.append(freezeNotice);
let gamePaused = false;
const updateLeaderboard = createLeaderboard();
const zoom = document.querySelector<HTMLSelectElement>("#zoom")!;
for (const [index] of zoomLevels.entries()) {
  const level = String(index + 1);
  zoom.add(new Option(level, level));
}
zoom.value = String(savedZoomLevel(localStorage.getItem("camera-zoom")));
zoom.addEventListener("change", () => localStorage.setItem("camera-zoom", zoom.value));
const soundLabel = document.createElement("label");
soundLabel.className = "sound-toggle";
const soundEnabled = document.createElement("input");
soundEnabled.type = "checkbox";
soundEnabled.checked = localStorage.getItem("sound-muted") !== "true";
soundLabel.append(soundEnabled, " Sound effects");
zoom.after(soundLabel);
let setSoundMuted = (_muted: boolean) => {};
soundEnabled.addEventListener("change", () => {
  const muted = !soundEnabled.checked;
  localStorage.setItem("sound-muted", String(muted));
  setSoundMuted(muted);
});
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
let cagePosition = { x: 0, z: 0 };
let levelObjects = createLevelObjects(defaultLevelDesign());
scene.add(levelObjects);
function displayLevel(design: LevelDesign) {
  const cage = design.objects.find((object) => object.type === "cage")!;
  const catMarker = design.objects.find((object) => object.type === "cat")!;
  cagePosition = { x: cage.x, z: cage.z };
  catHeading = cat.rotation.y = catMarker.rotation * Math.PI / 180;
  scene.remove(levelObjects);
  levelObjects.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
  levelObjects = createLevelObjects(design);
  scene.add(levelObjects);
}
const pink = new THREE.MeshStandardMaterial({ color: 0xe99c9e });
const dark = new THREE.MeshStandardMaterial({ color: 0x302b31 });
const cream = new THREE.MeshStandardMaterial({ color: 0xffe4bf });
const sphere = new THREE.SphereGeometry(1, 32, 24);
function oval(group: THREE.Group, material: THREE.Material, position: [number, number, number], scale: [number, number, number]) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  group.add(mesh);
  return mesh;
}
const eyeHighlight = new THREE.MeshStandardMaterial({ color: 0xffffff });
const { cat, catHead, mouth, animate: animateCat } = createCat();
let catHeading = 0, turnVelocity = 0;
const mouthRotation = new THREE.Quaternion();
const mouthAngles = new THREE.Euler(0, 0, 0, "YXZ");
let mouthPassenger: THREE.Group | undefined;
let headLookTime = 0;
let nextHeadLook = 3;
let headLookDirection = 1;
const animateSleepLetters = createSleepLetters(catHead);
const animateDrinkSign = createDrinkSign(cat);
const meowCanvas = document.createElement("canvas");
meowCanvas.width = 256; meowCanvas.height = 96;
const meowContext = meowCanvas.getContext("2d")!;
meowContext.font = "bold 52px sans-serif";
meowContext.lineWidth = 7; meowContext.strokeStyle = "#453b39"; meowContext.fillStyle = "white";
meowContext.strokeText("MEOW!", 10, 65); meowContext.fillText("MEOW!", 10, 65);
const meowSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(meowCanvas), transparent: true, depthWrite: false }));
meowSign.position.set(0, 3, 0); meowSign.scale.set(2.8, 1.05, 1); meowSign.visible = false;
cat.add(meowSign);
scene.add(cat);
function createChild(isGirl: boolean) {
  const kid = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xe8b493 });
  const shirt = new THREE.MeshStandardMaterial({ map: knit, color: isGirl ? 0xb484d6 : 0x60a9eb });
  const trousers = new THREE.MeshStandardMaterial({ map: knit, color: 0x4c5d80 });
  const hair = new THREE.MeshStandardMaterial({ map: hairStrands, color: isGirl ? 0xffda77 : 0x795039 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xb74f3e });
  const sole = new THREE.MeshStandardMaterial({ color: 0xf3e9d5 });
  const shirtTrim = new THREE.MeshStandardMaterial({ color: isGirl ? 0x684d87 : 0x386798 });
  oval(kid, shirt, [0, 1.55, 0], [isGirl ? .43 : .55, isGirl ? .64 : .7, isGirl ? .28 : .35]);
  if (isGirl) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.34, .64, .75, 24), shirt);
    skirt.position.y = 1.07;
    skirt.scale.z = .8;
    kid.add(skirt);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(.62, .64, .065, 24), sole);
    hem.position.y = .72;
    hem.scale.z = .8;
    kid.add(hem);
    oval(kid, sole, [0, 1.45, 0], [.36, .055, .27]);
    for (const side of [-1, 1]) {
      const ribbon = oval(kid, sole, [side * .1, 1.46, .28], [.12, .075, .045]);
      ribbon.rotation.z = side * .3;
    }
    oval(kid, shirtTrim, [0, 1.46, .32], [.055, .055, .035]);
  } else {
    oval(kid, shirtTrim, [0, 1.05, 0], [.51, .09, .34]);
  }
  oval(kid, skin, [0, 2.12, 0], [.19, .24, .19]);
  oval(kid, shirtTrim, [0, 2.08, .02], [.25, .07, .23]);
  oval(kid, skin, [0, 2.55, 0], [.48, .53, .43]);
  oval(kid, hair, [0, 2.76, -.13], [.52, .44, .435]);
  const blush = new THREE.MeshStandardMaterial({ color: 0xe68e7c });
  const iris = new THREE.MeshStandardMaterial({ color: isGirl ? 0x407b83 : 0x895431 });
  for (let i = -3; i <= 3; i++) {
    const x = i * .124;
    const lock = oval(kid, hair, [x, 2.98 - x * x, .265 - x * x], [.155, .19 + .035 * Math.sin(i), .17]);
    lock.rotation.z = (isGirl ? .55 : -.55) - x;
  }
  oval(kid, skin, [0, 2.49, .43], [.075, .068, .074]);
  const smile = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.13, 2.32, .36), new THREE.Vector3(0, 2.29, .4), new THREE.Vector3(.13, 2.32, .36),
  ]), 12, .015, 4, false), dark);
  kid.add(smile);
  oval(kid, sole, [isGirl ? -.17 : -.22, 1.68, isGirl ? .26 : .33], [.1, .13, .025]);
  const elbows: THREE.Group[] = [];
  const kidLegs: THREE.Group[] = [], kidKnees: THREE.Group[] = [], kidFeet: THREE.Group[] = [], kidArms: THREE.Group[] = [];
  for (const x of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(x * .2, 1.03, 0);
    const legMaterial = isGirl ? sole : trousers;
    oval(leg, legMaterial, [0, -.21, 0], [isGirl ? .13 : .18, .26, isGirl ? .14 : .2]);
    const knee = new THREE.Group();
    knee.position.y = -.42;
    oval(knee, legMaterial, [0, -.17, 0], [isGirl ? .12 : .16, .25, isGirl ? .13 : .18]);
    const foot = new THREE.Group();
    foot.position.y = -.43;
    oval(foot, shoe, [0, 0, .08], [.17, .15, .27]);
    oval(foot, sole, [0, -.11, .08], [.18, .045, .28]);
    for (const z of [.1, .18]) oval(foot, sole, [0, .12, z], [.1, .018, .025]);
    knee.add(foot);
    kidFeet.push(foot);
    leg.add(knee);
    kidKnees.push(knee);
    kid.add(leg);
    kidLegs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(x * (isGirl ? .45 : .57), 1.94, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(.115, .12, 6, 12), shirt);
    sleeve.position.set(x * .04, -.14, 0);
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .29, 8, 20), skin);
    forearm.position.set(x * .06, -.45, 0);
    arm.add(forearm);
    oval(arm, skin, [x * .06, -.7, .015], [.12, .14, .1]);
    oval(arm, skin, [x * -.025, -.66, .07], [.05, .08, .06]);
    const elbow = new THREE.Group();
    elbow.position.set(x * .06, -.3, 0);
    for (const part of [...arm.children]) {
      if (part === sleeve) continue;
      part.position.sub(elbow.position);
      elbow.add(part);
    }
    arm.add(elbow);
    elbows.push(elbow);
    kid.add(arm);
    kidArms.push(arm);
    oval(kid, skin, [x * .46, 2.53, 0], [.13, .18, .12]);
    oval(kid, pink, [x * .52, 2.53, .07], [.05, .1, .035]);
    oval(kid, sole, [x * .17, 2.6, .39], [.1, .12, .045]);
    oval(kid, iris, [x * .17, 2.59, .425], [.069, .085, .025]);
    oval(kid, dark, [x * .17, 2.59, .444], [.041, .058, .016]);
    oval(kid, blush, [x * .273, 2.46, .343], [.076, .037, .018]).rotation.y = x * .55;
    const sideburn = oval(kid, hair, [x * .43, 2.76, .035], [.084, .21, .16]);
    sideburn.rotation.z = x * .16;
    oval(kid, eyeHighlight, [x * .17 - .018, 2.62, .45], [.02, .025, .012]);
    const brow = oval(kid, hair, [x * .17, 2.77, .36], [.11, .025, .035]);
    brow.rotation.z = x * -.12;
  }
  if (isGirl) {
    oval(kid, hair, [0, 2.3, -.32], [.48, .67, .24]);
    for (const side of [-1, 1]) {
      const lock = oval(kid, hair, [side * .42, 2.36, -.04], [.15, .59, .2]);
      lock.rotation.z = side * -.08;
    }
  }
  const torso = new THREE.Group(), neck = new THREE.Group();
  torso.position.y = 1.02;
  neck.position.y = 2.13;
  // Keep the legs on their existing ground-relative gait while the spine moves.
  for (const part of [...kid.children]) {
    if (part instanceof THREE.Group && kidLegs.includes(part)) continue;
    if (part.position.y > 2.15) neck.attach(part);
    else torso.attach(part);
  }
  torso.attach(neck);
  kid.add(torso);
  kid.visible = false;
  scene.add(kid);
  return { mesh: kid, torso, neck, elbows, legs: kidLegs, knees: kidKnees, feet: kidFeet, arms: kidArms, playing: false, carrying: false, heading: 0, stride: 0, walkWeight: 0 };
}
const boy = createChild(false);
const girl = createChild(true);
const childCatHearts = [boy, girl].map((child) => {
  const group = new THREE.Group();
  group.position.y = 2.3;
  child.mesh.add(group);
  return group;
});
const kid = boy.mesh;
let catRelaxation: CatRelaxation | undefined;
let catAirborne = false;
const meshes = new Map<string, THREE.Group>();
const ratMaterials = new WeakMap<THREE.Group, THREE.MeshStandardMaterial>();
const ratHolders = new WeakMap<THREE.Group, typeof boy>();
const ratHeads = new WeakMap<THREE.Group, THREE.Group>();
const ratEyes = new WeakMap<THREE.Group, THREE.Mesh[]>();
const ratCoats = new WeakMap<THREE.Group, ReturnType<typeof createRatCoat>>();
const ratGaits = new WeakMap<THREE.Group, { legs: { hip: THREE.Group; knee: THREE.Group; foot: THREE.Group }[]; phase: number; weight: number; grounded: boolean; climbing?: boolean; previous?: { x: number; y: number; z: number } }>();
const ratTails = new WeakMap<THREE.Group, { segments: THREE.Mesh[]; points: ReturnType<typeof createRatTail>; height: number }>();
const tailUp = new THREE.Vector3(0, 1, 0);
const tailRoot = new THREE.Vector3(), tailStart = new THREE.Vector3(), tailEnd = new THREE.Vector3();
function createRat(color: string, colors: RatCoatColors, id: string) {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const material = new THREE.MeshStandardMaterial({ color, map: fur, roughness: 1 });
  ratMaterials.set(group, material);
  oval(group, material, [0, .365, -.16], [.425, .35, .67]);
  // Taper a continuous cheek-to-nose profile rather than stacking a snout on the face.
  const head: THREE.Mesh = oval(group, material, [0, .405, .393], [.32, .285, .448]);
  head.geometry = new THREE.BufferGeometry().copy(new THREE.SphereGeometry(1, 48, 32));
  const points = head.geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const z = points.getZ(i);
    points.setX(i, points.getX(i) * (1 - .48 * z));
    points.setY(i, points.getY(i) * (1 - .37 * z) - .18 * z);
  }
  head.geometry.computeVertexNormals();
  oval(group, pink, [0, .35, .83], [.068, .052, .055]);
  oval(group, eyeHighlight, [-.018, .373, .874], [.016, .009, .009]);
  const eyes: THREE.Mesh[] = [];
  ratEyes.set(group, eyes);
  const legs: { hip: THREE.Group; knee: THREE.Group; foot: THREE.Group }[] = [];
  ratGaits.set(group, { legs, phase: 0, weight: 0, grounded: true });
  for (const x of [-1, 1]) {
    oval(group, material, [x * .265, .64, .25], [.158, .176, .075]).rotation.z = -x * .38;
    oval(group, pink, [x * .265, .65, .303], [.122, .14, .032]).rotation.z = -x * .38;
    oval(group, cream, [x * .237, .604, .329], [.072, .047, .018]);
    eyes.push(oval(group, color === "#000000" ? cream : dark, [x * .19, .492, .584], [.069, .077, .059]));
    oval(group, dark, [x * .194, .493, .608], [.057, .066, .047]);
    oval(group, eyeHighlight, [x * .194 - .013, .522, .647], [.018, .021, .012]);
    for (const z of [-.5, .35]) {
      const leg = new THREE.Group();
      leg.position.set(x * (z < 0 ? .35 : .27), .25, z);
      const upperRadius = z < 0 ? .045 : .035;
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(upperRadius, RAT_UPPER_LEG - upperRadius * 2, 4, 8), material);
      upper.position.y = -RAT_UPPER_LEG / 2;
      leg.add(upper);
      const knee = new THREE.Group();
      knee.position.y = -RAT_UPPER_LEG;
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(.027, RAT_LOWER_LEG - .054, 4, 8), pink);
      lower.position.y = -RAT_LOWER_LEG / 2;
      knee.add(lower);
      const foot = new THREE.Group();
      foot.position.y = -RAT_LOWER_LEG;
      oval(foot, pink, [0, 0, .025], [.085, .05, .13]);
      for (const toe of [-1, 0, 1]) oval(foot, cream, [toe * .03, -.01, .14], [.014, .02, .03]);
      knee.add(foot);
      leg.add(knee);
      group.add(leg);
      legs.push({ hip: leg, knee, foot });
    }
    for (const y of [.32, .39, .46]) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .35, 4), cream);
      whisker.position.set(x * .23, y, .7);
      whisker.rotation.z = x * (Math.PI / 2 + (y - .39) * 3);
      group.add(whisker);
    }
  }
  const segments: THREE.Mesh[] = [];
  for (let index = 0; index < RAT_TAIL_SEGMENTS; index++) {
    const radius = (step: number) => .045 * (1 - step / RAT_TAIL_SEGMENTS) + .008;
    const segment = new THREE.Mesh(new THREE.CylinderGeometry(radius(index + 1), radius(index), 1, 8), pink);
    group.add(segment);
    segments.push(segment);
  }
  ratTails.set(group, { segments, points: createRatTail({ x: 0, z: -.75 }, 0), height: 0 });
  ratCoats.set(group, createRatCoat(group, material, colors, id));
  const neck = new THREE.Group();
  neck.position.set(0, .37, .19);
  for (const part of [...group.children]) {
    if (part instanceof THREE.Mesh && part.position.z >= .2) neck.attach(part);
  }
  group.add(neck);
  ratHeads.set(group, neck);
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
let catHeldByChild = false;
let lastFrame = 0;
renderer.setAnimationLoop((time) => {
  for (const object of levelObjects.children) {
    if (object instanceof Fireplace) object.updateFlames(time / 1000);
  }
  const dt = lastFrame ? Math.min((time - lastFrame) / 1000, .05) : 0;
  lastFrame = time;
  const smoothing = 1 - Math.exp(-12 * dt);
  for (const hearts of childCatHearts) animateCarryHearts(hearts, time / 1000);
  for (const child of [boy, girl]) {
    const target = positionTargets.get(child.mesh);
    const oldX = child.mesh.position.x, oldZ = child.mesh.position.z;
    if (target) child.mesh.position.lerp(target, smoothing);
    const distance = Math.hypot(child.mesh.position.x - oldX, child.mesh.position.z - oldZ);
    const speed = dt > 0 && !gamePaused ? distance / dt : 0;
    const ease = 1 - Math.exp(-8 * dt);
    child.walkWeight += (Math.min(speed / 2.6, 1) - child.walkWeight) * ease;
    child.stride += gamePaused ? 0 : distance * 2 * Math.PI / CHILD_STRIDE_LENGTH;
    const turn = Math.atan2(Math.sin(child.heading - child.mesh.rotation.y), Math.cos(child.heading - child.mesh.rotation.y));
    child.mesh.rotation.y += turn * ease;
    if (!gamePaused) {
      child.mesh.position.y = -.15 * child.walkWeight;
      const body = childBodyPose(child.stride, child.walkWeight, child.carrying);
      child.torso.position.set(body.sway, 1.02 + body.rise, 0);
      child.torso.rotation.set(body.pitch, body.shoulders, body.lean);
      child.neck.rotation.set(-body.pitch + (child.carrying ? .37 : 0) + .045 * Math.sin(child.stride * 2) * child.walkWeight,
        -.72 * body.shoulders, -body.lean * .75);
      child.neck.position.y = 1.11 - body.rise * .4;
      for (let index = 0; index < 2; index++) {
        const swing = Math.sin(child.stride) * .35 * child.walkWeight * (index ? 1 : -1);
        const pose = childLegPose(child.stride + index * Math.PI, child.walkWeight);
        child.legs[index].rotation.x = pose.hip;
        child.knees[index].rotation.x = pose.knee;
        child.feet[index].rotation.x = pose.ankle;
        const armPose = child.carrying ? -.8 : child.playing ? -1 : -swing;
        const elbow = child.elbows[index];
        const bend = child.carrying ? -1.02 : child.playing ? 0 : -.24 + .28 * armPose;
        elbow.rotation.x += (bend - elbow.rotation.x) * ease;
        const tuck = child.carrying ? (index ? -.42 : .42) : 0;
        child.arms[index].rotation.z += (tuck - child.arms[index].rotation.z) * ease;
        child.arms[index].rotation.x += (armPose - child.arms[index].rotation.x) * ease;
      }
    }
  }
  const catTarget = positionTargets.get(cat);
  const resting = catRelaxation?.phase === "rest";
  const sleeping = resting && catRelaxation?.activity === "sleep" && !catAirborne;
  const drinking = isCatDrinking(catRelaxation, catAirborne, catHeldByChild);
  animateDrinkSign(drinking, time / 1000);
  updateCarryHearts(cat, drinking);
  animateCarryHearts(cat, time / 1000);
  const catDistance = catTarget && !catHeldByChild && !catAirborne && !resting
    ? Math.hypot(catTarget.x - cat.position.x, catTarget.z - cat.position.z) * smoothing : 0;
  if (catTarget) {
    cat.position.x += (catTarget.x - cat.position.x) * smoothing;
    cat.position.z += (catTarget.z - cat.position.z) * smoothing;
    catHeight += (catTarget.y - catHeight) * smoothing;
    cat.position.y = catHeight;
  }
  if (!gamePaused) {
    const turn = catTurn(cat.rotation.y, catHeading, dt, turnVelocity);
    turnVelocity = turn.velocity;
    cat.rotation.y = turn.heading;
    headLookTime += dt;
    if (headLookTime >= nextHeadLook + 2) {
      headLookTime = 0;
      nextHeadLook = 3 + Math.random() * 5;
      headLookDirection = Math.random() < .5 ? -1 : 1;
    }
    const glance = Math.max(0, Math.min(1, (headLookTime - nextHeadLook) / 2));
    const look = !resting && !catAirborne && !catHeldByChild && Math.abs(turn.lead) < .05 ? Math.sin(glance * Math.PI) : 0;
    animateCat(dt, catDistance > .1 * dt ? catDistance : 0, catHeldByChild, catAirborne, sleeping, drinking,
      { carrying: !!mouthPassenger, turn: turn.lead, look: look * headLookDirection });
  }
  if (catHeldByChild && !gamePaused) {
    const pose = heldCatPose(time / 1000, 0);
    meowSign.position.y = pose.meowHeight;
    meowSign.scale.set(2.8 * pose.meowScale, 1.05 * pose.meowScale, 1);
    meowSign.material.rotation = pose.meowTilt;
  }
  animateSleepLetters(sleeping, time / 1000);
  for (const [id, mesh] of meshes) {
    const holder = ratHolders.get(mesh);
    const neck = ratHeads.get(mesh)!;
    if (holder) {
      if (!gamePaused) {
        const breath = Math.sin(time * .005);
        holder.elbows[0].localToWorld(mesh.position.set(0, -.4, .015));
        holder.elbows[1].localToWorld(tailStart.set(0, -.4, .015));
        mesh.position.lerp(tailStart, .5);
        mesh.position.y -= .09 - .015 * breath;
        mesh.rotation.y = holder.mesh.rotation.y + holder.torso.rotation.y + Math.PI / 2;
        neck.rotation.set(-.12 + .075 * breath, .2 * Math.sin(time * .002), .09 * Math.sin(time * .003));
      }
      continue;
    }
    neck.rotation.set(0, 0, 0);
    if (mesh === mouthPassenger) {
      mouth.getWorldPosition(mesh.position);
      mesh.position.y -= .34;
      mouth.getWorldQuaternion(mouthRotation);
      mesh.rotation.y = mouthAngles.setFromQuaternion(mouthRotation).y + Math.PI / 2;
      continue;
    }
    const target = positionTargets.get(mesh);
    if (target && !cagedMovement.has(id)) mesh.position.lerp(target, smoothing);
  }
  for (const [id, movement] of cagedMovement) {
    const mesh = meshes.get(id);
    if (!mesh) continue;
    if (!gamePaused) moveCagedRat(movement, dt);
    mesh.position.set(cagePosition.x + movement.x, .2, cagePosition.z + movement.z);
    mesh.rotation.y = movement.angle;
  }
  for (const mesh of meshes.values()) {
    const hasScoreIndicator = animateScoreIndicator(mesh, time / 1000);
    animateHiddenIndicator(mesh, time / 1000, hasScoreIndicator);
    animateCarryHearts(mesh, time / 1000);
    const gait = ratGaits.get(mesh)!;
    const distance = gait.previous ? Math.hypot(mesh.position.x - gait.previous.x, gait.climbing ? mesh.position.y - gait.previous.y : 0, mesh.position.z - gait.previous.z) : 0;
    gait.previous = { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z };
    if (!gamePaused) {
      const moving = (gait.grounded || gait.climbing) && distance < 3;
      const speed = moving && dt > 0 ? distance / dt : 0;
      gait.weight += (Math.min(speed / 2, 1) - gait.weight) * (1 - Math.exp(-20 * dt));
      if (moving) gait.phase = (gait.phase + distance * 2 * Math.PI / RAT_STRIDE_LENGTH) % (2 * Math.PI);
      for (const [index, leg] of gait.legs.entries()) {
        const pose = ratLegPose(gait.phase, index, gait.weight);
        const nestled = ratHolders.has(mesh);
        leg.hip.rotation.x = nestled ? -.9 : pose.hip;
        leg.knee.rotation.x = nestled ? 1.55 : pose.knee;
        leg.foot.rotation.x = nestled ? -.65 : pose.ankle;
      }
    }
    const tail = ratTails.get(mesh)!;
    if (gamePaused && ratHolders.has(mesh)) continue;
    mesh.updateWorldMatrix(true, false);
    tailRoot.set(0, .2, -.75).applyMatrix4(mesh.matrixWorld);
    const previousRoot = tail.points[0];
    if (Math.hypot(tailRoot.x - previousRoot.x, tailRoot.z - previousRoot.z) > 3 || Math.abs(mesh.position.y - tail.height) > .5) {
      tail.points = createRatTail(tailRoot, mesh.rotation.y);
    } else {
      dragRatTail(tail.points, tailRoot);
    }
    tail.height = mesh.position.y;
    for (const [index, segment] of tail.segments.entries()) {
      const start = tail.points[index], end = tail.points[index + 1];
      const height = (step: number) => mesh.position.y + .045 + .155 * Math.exp(-step);
      tailStart.set(start.x, height(index), start.z);
      tailEnd.set(end.x, height(index + 1), end.z);
      if (ratHolders.has(mesh)) {
        const drape = (point: THREE.Vector3, t: number) => point.set(
          .14 * t * Math.sin(time * .003 - t * 3), .2 - .88 * t * t, -.75 - .34 * Math.sin(t * 2.7));
        drape(tailStart, index / RAT_TAIL_SEGMENTS);
        drape(tailEnd, (index + 1) / RAT_TAIL_SEGMENTS);
      } else {
        mesh.worldToLocal(tailStart);
        mesh.worldToLocal(tailEnd);
      }
      segment.position.copy(tailStart).add(tailEnd).multiplyScalar(.5);
      tailEnd.sub(tailStart);
      segment.scale.y = tailEnd.length();
      if (segment.scale.y > 0) segment.quaternion.setFromUnitVectors(tailUp, tailEnd.normalize());
    }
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

const touchControls = document.createElement("select");
touchControls.id = "touch-controls";
touchControls.add(new Option("Floating joystick", "joystick"));
touchControls.add(new Option("Touch to steer", "pointer"));
touchControls.value = localStorage.getItem("touch-controls") === "pointer" ? "pointer" : "joystick";
const touchLabel = document.createElement("label");
touchLabel.htmlFor = touchControls.id;
touchLabel.textContent = "Touch controls";
zoom.after(touchLabel, touchControls);
touchControls.addEventListener("change", () => {
  localStorage.setItem("touch-controls", touchControls.value);
  activePointer = undefined;
  pointerTarget = undefined;
  pointerScreen = undefined;
  hideJoystick();
  sendMove();
});
const joystick = document.createElement("div");
joystick.className = "joystick";
joystick.hidden = true;
joystick.setAttribute("aria-hidden", "true");
const joystickKnob = document.createElement("div");
joystickKnob.className = "joystick-knob";
joystick.append(joystickKnob);
app.append(joystick);
let joystickOrigin: { x: number; y: number } | undefined;
let joystickDirection = { x: 0, z: 0 };
function hideJoystick() {
  joystickOrigin = undefined;
  joystickDirection = { x: 0, z: 0 };
  joystick.hidden = true;
}
let pointerTarget: THREE.Vector3 | undefined;
let pointerScreen: { clientX: number; clientY: number } | undefined;
let ownRat: THREE.Group | undefined;
let followCat = false;
let ownRatState: Rat["state"] | undefined;
let ownRoofHeight = 2;
let started = false;
let sendMoveWith = (_x: number, _z: number) => {};
function sendMove() {
  let x = 0, z = 0;
  if (joystickOrigin) {
    ({ x, z } = joystickDirection);
  } else if (pointerTarget && ownRat) {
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
window.addEventListener("blur", () => { activePointer = undefined; pointerTarget = undefined; pointerScreen = undefined; touches.clear(); pinch = undefined; pinching = false; hideJoystick(); sendMove(); });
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
  if (joystickOrigin) {
    const movement = joystickMovement(event.clientX - joystickOrigin.x, event.clientY - joystickOrigin.y);
    joystickDirection = movement;
    joystickKnob.style.transform = `translate(${movement.knobX}px, ${movement.knobY}px)`;
    sendMove();
    return;
  }
  pointerScreen = { clientX: event.clientX, clientY: event.clientY };
  pointerTarget = pointOnFloor(pointerScreen);
  sendMove();
}
renderer.domElement.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") {
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    renderer.domElement.setPointerCapture(event.pointerId);
    if (touches.size >= 2) {
      hideJoystick();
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
  if (!started || gamePaused) return;
  gameHint.hidden = true;
  activePointer = event.pointerId;
  if (event.pointerType === "touch" && touchControls.value === "joystick") {
    joystickOrigin = { x: event.clientX, y: event.clientY };
    joystick.style.left = `${event.clientX}px`;
    joystick.style.top = `${event.clientY}px`;
    joystick.hidden = false;
  }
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
  hideJoystick();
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
    const tokenKey = `rat-reconnection-token-${levelSlot}`;
    const token = localStorage.getItem(tokenKey) ?? (levelSlot === 1 ? localStorage.getItem("rat-reconnection-token") : null);
    const room = await joinOrReconnect(client, token, { name: nameInput.value.trim(), color: selectedColors[0], colors: selectedColors, level: levelSlot });
    localStorage.setItem(tokenKey, room.reconnectionToken);
    if (levelSlot === 1) localStorage.removeItem("rat-reconnection-token");
    status.textContent = "Connecting…";
    const saveName = () => {
      const name = nameInput.value.trim();
      localStorage.setItem("rat-name", name);
      room.send("profile", { name });
    };
    nameInput.addEventListener("change", saveName);
    sendMoveWith = (x, z) => room.send("move", { x, z });
    sendColors = (colors) => room.send("profile", { colors });
    sendColors(selectedColors);
    const puzzle = document.querySelector<HTMLElement>("#puzzle")!;
    const progress = document.querySelector<HTMLElement>("#puzzle-progress")!;
    const escapeRat = document.querySelector<HTMLElement>("#escape-rat")!;
    const questionText = document.querySelector<HTMLElement>("#puzzle-question")!;
    const choices = document.querySelector<HTMLElement>("#puzzle-choices")!;
    const feedback = document.querySelector<HTMLElement>("#puzzle-feedback")!;
    let selectedAnswer: HTMLButtonElement | undefined;
    let answerTimer: ReturnType<typeof setTimeout> | undefined;
    const sounds = createSounds(() => meshes.get(room.sessionId)?.position ?? camera.position, !soundEnabled.checked);
    setSoundMuted = sounds.setMuted;
    room.onMessage("sound", (event: SoundEvent) => sounds.oneShot(event));
    room.onMessage("level", ({ design }: { design: LevelDesign }) => displayLevel(design));
    room.onMessage("editing", ({ editor }: { editor: string | null }) => {
      const wasPaused = gamePaused;
      gamePaused = Boolean(editor);
      freezeNotice.hidden = !editor;
      freezeNotice.textContent = editor ? `${editor} is editing this level. Game paused.` : "";
      document.body.classList.toggle("game-paused", gamePaused);
      restart.disabled = gamePaused;
      if (editor) {
        sounds.stop();
        hideJoystick();
        activePointer = undefined; pointerTarget = undefined; pointerScreen = undefined;
        clearTimeout(answerTimer); selectedAnswer = undefined;
      } else if (wasPaused) room.send("resume");
      void refreshEditing();
    });
    room.onMessage("resume", ({ state, y, surface }: { state: Rat["state"] | null; y: number; surface?: Rat["surface"] }) => {
      started = state !== null;
      status.textContent = state === null ? "Waiting for your rat…" : "Connected";
      gameHint.hidden = state !== "roof";
      gameHint.textContent = state === "roof" ? surface === "sofa" ? "Hold to walk off the sofa or cat bed" : surface === "cage" || !surface ? "Hold to walk off the cage" : "Hold to walk off the safe surface" : "";
      ownRatState = state ?? undefined;
      ownRoofHeight = y;
    });
    room.onDrop(() => {
      sounds.stop();
      hideJoystick();
      clearTimeout(answerTimer);
      selectedAnswer = undefined;
      activePointer = undefined;
      pointerTarget = undefined;
      started = false;
      ownRatState = undefined;
      puzzle.hidden = true;
      gameHint.hidden = true;
      status.textContent = "Reconnecting…";
    });
    room.onReconnect(() => resumeAfterReconnect(room, (token) => localStorage.setItem(tokenKey, token)));
    restart.addEventListener("click", () => {
      restart.disabled = true;
      room.send("reset");
    });
    room.onMessage("reset", () => {
      sounds.stop();
      hideJoystick();
      clearTimeout(answerTimer);
      selectedAnswer = undefined;
      restart.disabled = gamePaused;
      activePointer = undefined;
      pointerTarget = undefined;
      ownRat = undefined;
      followCat = false;
      score.hidden = false;
      score.textContent = "Score: 0";
      started = true;
      const mesh = meshes.get(room.sessionId);
      if (mesh) { scene.remove(mesh); disposeEscapeLabel(mesh); disposeScoreIndicator(mesh); disposeHiddenIndicator(mesh); disposeCarryHearts(mesh); ratMaterials.get(mesh)?.dispose(); ratCoats.get(mesh)?.dispose(); meshes.delete(room.sessionId); }
      cagedMovement.delete(room.sessionId);
      puzzle.hidden = true;
      ownRatState = "roof";
      ownRoofHeight = 2;
      gameHint.textContent = "Hold to walk off the cage";
      gameHint.hidden = false;
      choices.replaceChildren();
      progress.classList.remove("solved");
      status.textContent = "Hold to walk off the cage.";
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
    room.onMessage("world", ({ sounds: activeSounds, rats, cat: catState, kid: kidState, girl: girlState }: World) => {
      sounds.update(activeSounds);
      for (const [child, state] of [[boy, kidState], [girl, girlState]] as const) {
        child.mesh.visible = true;
        child.playing = state.playing;
        child.carrying = Boolean(state.carrying);
        const dx = state.x - child.mesh.position.x, dz = state.z - child.mesh.position.z;
        if (Math.hypot(dx, dz) > .01) child.heading = Math.atan2(dx, dz);
        else if (state.playing) child.heading = Math.atan2(catState.x - state.x, catState.z - state.z);
        setPositionTarget(child.mesh, state.x, 0, state.z);
      }
      updateCarryHearts(childCatHearts[0], boy.playing && Boolean(catState.heldByKid));
      updateCarryHearts(childCatHearts[1], girl.playing && Boolean(catState.heldByKid));
      const catHolder = girlState.playing ? girl.mesh : kid;
      catHeldByChild = Boolean(catState.heldByKid);
      meowSign.visible = catHeldByChild;
      catRelaxation = catState.relax;
      catAirborne = catState.jumpProgress !== undefined;
      const resting = catRelaxation?.phase === "rest";
      const catX = catState.x - cat.position.x, catZ = catState.z - cat.position.z;
      mouthPassenger = undefined;
      if (catState.heldByKid) catHeading = catHolder.rotation.y + Math.PI / 2;
      else if (resting && !catAirborne && catRelaxation?.activity !== "walk") catHeading = Math.PI;
      else if (Math.hypot(catX, catZ) > .02) catHeading = Math.atan2(catX, catZ);
      const heldOffset = catState.heldByKid ? .65 : 0;
      setPositionTarget(cat, catState.x + Math.sin(catHolder.rotation.y) * heldOffset, catState.y, catState.z + Math.cos(catHolder.rotation.y) * heldOffset);
      const ids = new Set(rats.map((rat) => rat.id));
      const cagedIds = rats.filter((rat) => rat.state === "caged").map((rat) => rat.id).sort();
      for (const [id, mesh] of meshes) if (!ids.has(id)) { scene.remove(mesh); disposeEscapeLabel(mesh); disposeScoreIndicator(mesh); disposeHiddenIndicator(mesh); disposeCarryHearts(mesh); ratMaterials.get(mesh)?.dispose(); ratCoats.get(mesh)?.dispose(); ratTails.get(mesh)?.segments.forEach((segment) => segment.geometry.dispose()); meshes.delete(id); cagedMovement.delete(id); }
      for (const rat of rats) {
        let mesh = meshes.get(rat.id);
        if (!mesh) { mesh = createRat(rat.color, rat.colors, rat.id); meshes.set(rat.id, mesh); scene.add(mesh); }
        else if (rat.state !== "caged") {
          const x = rat.x - mesh.position.x, z = rat.z - mesh.position.z;
          if (Math.hypot(x, z) > .001) mesh.rotation.y = Math.atan2(x, z);
        }
        ratGaits.get(mesh)!.grounded = rat.state !== "carried" && rat.state !== "jumping";
        ratGaits.get(mesh)!.climbing = rat.climbing;
        mesh.rotation.x = rat.climbing ? -Math.PI / 3 : 0;
        ratCoats.get(mesh)!.update(rat.colors);
        for (const eye of ratEyes.get(mesh)!) eye.material = rat.color === "#000000" ? cream : dark;
        updateEscapeLabel(mesh, rat.state === "caged" ? rat.escapeProgress : undefined);
        updateScoreIndicator(mesh, rat.scoreEffect);
        updateHiddenIndicator(mesh, !!rat.hidden);
        ratHolders.delete(mesh);
        updateCarryHearts(mesh, rat.state === "carried" && (rat.carrier === "kid" || rat.carrier === "girl"));
        if (rat.state === "caged") {
          const index = cagedIds.indexOf(rat.id);
          if (!cagedMovement.has(rat.id)) cagedMovement.set(rat.id, createCageMovement((index % 4 - 1.5) * .85, (Math.floor(index / 4) - 1) * 1.1));
        } else if (rat.state === "carried") {
          cagedMovement.delete(rat.id);
          if (rat.carrier === "kid" || rat.carrier === "girl") {
            ratHolders.set(mesh, rat.carrier === "girl" ? girl : boy);
          } else {
            mouthPassenger = mesh;
          }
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
          restart.disabled = gamePaused;
          status.textContent = rat.state === "caged" ? "Solve the puzzles to escape!" : rat.state === "carried" ? rat.carrier === "kid" || rat.carrier === "girl" ? "The child is carrying you to the cage roof." : "The cat caught you!" : rat.state === "roof" ? rat.surface === "sofa" ? "Sofa or cat-bed bonus! The cat can jump up here." : rat.surface === "cage" || !rat.surface ? "Hold to walk off the cage." : "Safe here. Score decreases while resting." : "Connected";
        }
      }
      if (pointerTarget) sendMove();
      players.textContent = "Rats: " + rats.map((rat) => rat.name + (rat.id === room.sessionId ? " (you)" : "")).join(", ");
      updateLeaderboard(rats);
    });
    room.send("resume");
    room.onLeave(() => { sounds.dispose(); setSoundMuted = () => {}; hideJoystick(); activePointer = undefined; pointerTarget = undefined; pointerScreen = undefined; nameInput.removeEventListener("change", saveName); updateLeaderboard([]); clearTimeout(answerTimer); status.textContent = "Disconnected. Refresh to rejoin."; score.hidden = true; restart.disabled = true; puzzle.hidden = true; gameHint.hidden = true; ownRatState = undefined; started = false; sendMoveWith = () => {}; sendColors = () => {}; });
  } catch {
    status.textContent = "Could not connect. Check the server and refresh.";
  }
}
void connect();
