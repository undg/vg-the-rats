import * as THREE from "three";

type Effect = "bonus" | "loss";
type Indicator = { sprite: THREE.Sprite; texture: THREE.CanvasTexture; canvas: HTMLCanvasElement; effect?: Effect };
const indicators = new WeakMap<THREE.Group, Indicator>();

export function updateScoreIndicator(rat: THREE.Group, effect?: Effect) {
  let indicator = indicators.get(rat);
  if (!effect) {
    if (indicator) indicator.sprite.visible = false;
    return;
  }
  if (!indicator) {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    sprite.renderOrder = 2;
    rat.add(sprite);
    indicator = { sprite, texture, canvas };
    indicators.set(rat, indicator);
  }
  indicator.sprite.visible = true;
  if (indicator.effect === effect) return;
  indicator.effect = effect;
  const context = indicator.canvas.getContext("2d")!;
  context.clearRect(0, 0, 256, 128);
  context.beginPath();
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12 - Math.PI / 2;
    const radius = i % 2 ? .78 : 1;
    const x = 128 + Math.cos(angle) * 121 * radius;
    const y = 64 + Math.sin(angle) * 58 * radius;
    if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
  }
  context.closePath();
  context.fillStyle = effect === "bonus" ? "#ffb62d" : "#de4c68";
  context.fill();
  context.lineWidth = 5; context.strokeStyle = "#fff4d6"; context.stroke();
  context.font = "900 32px system-ui, sans-serif";
  context.textAlign = "center"; context.textBaseline = "middle";
  context.lineWidth = 6; context.strokeStyle = "#502b38";
  const text = effect === "bonus" ? "+ BONUS!" : "− POINTS";
  context.strokeText(text, 128, 64);
  context.fillStyle = "#ffffff"; context.fillText(text, 128, 64);
  indicator.texture.needsUpdate = true;
}

export function animateScoreIndicator(rat: THREE.Group, seconds: number) {
  const indicator = indicators.get(rat);
  if (!indicator || !indicator.sprite.visible) return false;
  const pulse = 1 + .1 * Math.sin(seconds * 7);
  indicator.sprite.position.set(0, 1.95 + .13 * Math.sin(seconds * 4), 0);
  indicator.sprite.scale.set(1.7 * pulse, .85 * pulse, 1);
  indicator.sprite.material.rotation = .09 * Math.sin(seconds * 5);
  return true;
}

export function disposeScoreIndicator(rat: THREE.Group) {
  const indicator = indicators.get(rat);
  if (!indicator) return;
  indicator.texture.dispose();
  indicator.sprite.material.dispose();
  rat.remove(indicator.sprite);
  indicators.delete(rat);
}
