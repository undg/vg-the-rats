import * as THREE from "three";
import type { CatRelaxation } from "../shared/cat-activity";

export function isCatDrinking(relax: CatRelaxation | undefined, airborne: boolean, held: boolean) {
  return !airborne && !held && relax?.activity === "drink" && relax.phase === "rest";
}

export function createDrinkSign(cat: THREE.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.textAlign = "center"; context.textBaseline = "middle";
  context.font = "900 56px system-ui, sans-serif";
  context.lineWidth = 9; context.strokeStyle = "#755043";
  context.strokeText("YUM!", 128, 64);
  context.fillStyle = "#fff2ba"; context.fillText("YUM!", 128, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  sprite.visible = false;
  cat.add(sprite);
  return (drinking: boolean, seconds: number) => {
    sprite.visible = drinking;
    if (!drinking) return;
    const pulse = 1 + .12 * Math.sin(seconds * 6);
    sprite.position.set(.45, 2.65 + .12 * Math.sin(seconds * 4), 0);
    sprite.scale.set(1.8 * pulse, .9 * pulse, 1);
    sprite.material.rotation = .1 * Math.sin(seconds * 5);
  };
}
