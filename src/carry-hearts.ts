import * as THREE from "three";

type Hearts = { sprites: THREE.Sprite[]; texture: THREE.CanvasTexture };
const hearts = new WeakMap<THREE.Group, Hearts>();

export function heartPose(seconds: number, index: number) {
  const phase = (seconds * .55 + index / 3) % 1;
  return { x: (index - 1) * .35 + Math.sin(phase * Math.PI * 2 + index) * .12, y: .75 + phase * 1.2, scale: .28 + .12 * Math.sin(Math.PI * phase), opacity: Math.min(1, phase * 6, (1 - phase) * 5) };
}

export function updateCarryHearts(rat: THREE.Group, carriedByChild: boolean) {
  let effect = hearts.get(rat);
  if (!carriedByChild) {
    if (effect) for (const sprite of effect.sprites) sprite.visible = false;
    return;
  }
  if (!effect) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d")!;
    context.beginPath();
    context.moveTo(32, 56);
    context.bezierCurveTo(24, 48, 5, 37, 5, 22);
    context.bezierCurveTo(5, 6, 23, 4, 32, 17);
    context.bezierCurveTo(41, 4, 59, 6, 59, 22);
    context.bezierCurveTo(59, 37, 40, 48, 32, 56);
    context.closePath(); context.fillStyle = "#ff668d"; context.fill();
    context.lineWidth = 3; context.strokeStyle = "#ffe3eb"; context.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    const sprites = Array.from({ length: 3 }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false }));
      sprite.renderOrder = 2;
      rat.add(sprite);
      return sprite;
    });
    effect = { sprites, texture };
    hearts.set(rat, effect);
  }
  for (const sprite of effect.sprites) sprite.visible = true;
}

export function animateCarryHearts(rat: THREE.Group, seconds: number) {
  const effect = hearts.get(rat);
  if (!effect) return;
  for (const [index, sprite] of effect.sprites.entries()) {
    if (!sprite.visible) continue;
    const pose = heartPose(seconds, index);
    sprite.position.set(pose.x, pose.y, 0);
    sprite.scale.set(pose.scale, pose.scale, 1);
    sprite.material.opacity = pose.opacity;
  }
}

export function disposeCarryHearts(rat: THREE.Group) {
  const effect = hearts.get(rat);
  if (!effect) return;
  effect.texture.dispose();
  for (const sprite of effect.sprites) { sprite.material.dispose(); rat.remove(sprite); }
  hearts.delete(rat);
}
