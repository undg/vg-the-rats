import * as THREE from "three";

type Indicator = { sprite: THREE.Sprite; texture: THREE.CanvasTexture };
const indicators = new WeakMap<THREE.Group, Indicator>();

export function updateHiddenIndicator(rat: THREE.Group, hidden: boolean) {
  let indicator = indicators.get(rat);
  if (!hidden) {
    if (indicator) indicator.sprite.visible = false;
    return;
  }
  if (!indicator) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    // A little masked ninja, with a bright headband and narrowed eyes.
    ctx.fillStyle = "#18253b"; ctx.strokeStyle = "#a8f0e3"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(64, 64, 49, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#55d6c2";
    ctx.beginPath(); ctx.roundRect(23, 44, 82, 27, 12); ctx.fill();
    ctx.fillStyle = "#17223a";
    ctx.beginPath(); ctx.moveTo(35, 51); ctx.lineTo(57, 57); ctx.lineTo(42, 62); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(93, 51); ctx.lineTo(71, 57); ctx.lineTo(86, 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f5d776"; ctx.fillRect(28, 30, 72, 7);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    sprite.renderOrder = 2;
    rat.add(sprite);
    indicator = { sprite, texture };
    indicators.set(rat, indicator);
  }
  indicator.sprite.visible = true;
}

export function animateHiddenIndicator(rat: THREE.Group, seconds: number, hasScoreIndicator: boolean) {
  const indicator = indicators.get(rat);
  if (!indicator || !indicator.sprite.visible) return;
  const pulse = 1 + .07 * Math.sin(seconds * 5);
  indicator.sprite.position.set(hasScoreIndicator ? -1.15 : 0, 1.95 + .1 * Math.sin(seconds * 3), 0);
  indicator.sprite.scale.set(.8 * pulse, .8 * pulse, 1);
  indicator.sprite.material.rotation = .08 * Math.sin(seconds * 4);
}

export function disposeHiddenIndicator(rat: THREE.Group) {
  const indicator = indicators.get(rat);
  if (!indicator) return;
  indicator.texture.dispose();
  indicator.sprite.material.dispose();
  rat.remove(indicator.sprite);
  indicators.delete(rat);
}
