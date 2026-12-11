import * as THREE from "three";

type Label = { sprite: THREE.Sprite; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; text: string };
const labels = new WeakMap<THREE.Group, Label>();

export function updateEscapeLabel(rat: THREE.Group, progress?: { solved: number; total: number }) {
  let label = labels.get(rat);
  if (!progress) {
    if (label) label.sprite.visible = false;
    return;
  }
  if (!label) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 64;
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
    sprite.position.set(0, 1.35, 0);
    sprite.scale.set(1.1, .55, 1);
    sprite.renderOrder = 1;
    rat.add(sprite);
    label = { sprite, canvas, texture, text: "" };
    labels.set(rat, label);
  }
  label.sprite.visible = true;
  const text = `${progress.solved} / ${progress.total}`;
  if (label.text === text) return;
  label.text = text;
  const context = label.canvas.getContext("2d")!;
  context.clearRect(0, 0, 128, 64);
  context.fillStyle = "rgba(25, 25, 25, .85)";
  context.beginPath();
  context.roundRect(6, 8, 116, 48, 12);
  context.fill();
  context.fillStyle = "white";
  context.font = "bold 30px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 64, 32);
  label.texture.needsUpdate = true;
}

export function disposeEscapeLabel(rat: THREE.Group) {
  const label = labels.get(rat);
  if (!label) return;
  label.texture.dispose();
  label.sprite.material.dispose();
  rat.remove(label.sprite);
  labels.delete(rat);
}
