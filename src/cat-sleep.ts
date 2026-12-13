import * as THREE from "three";

export function sleepLetterPose(seconds: number, index: number) {
  const phase = (seconds * .4 + index / 4) % 1;
  return {
    x: .35 + phase * .7 + .1 * Math.sin(phase * Math.PI * 2 + index),
    y: .45 + phase * 1.5,
    scale: .3 + phase * .3,
    opacity: Math.min(1, phase * 6, (1 - phase) * 4),
    rotation: .15 * Math.sin(phase * Math.PI * 2 + index),
  };
}

export function createSleepLetters(head: THREE.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const context = canvas.getContext("2d")!;
  context.font = "900 76px system-ui, sans-serif";
  context.textAlign = "center"; context.textBaseline = "middle";
  context.lineWidth = 7; context.strokeStyle = "#51456f";
  context.strokeText("Z", 48, 50);
  context.fillStyle = "#e5e4ff"; context.fillText("Z", 48, 50);
  const texture = new THREE.CanvasTexture(canvas);
  const letters = Array.from({ length: 4 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.visible = false;
    head.add(sprite);
    return sprite;
  });
  return (sleeping: boolean, seconds: number) => {
    for (const [index, sprite] of letters.entries()) {
      sprite.visible = sleeping;
      if (!sleeping) continue;
      const pose = sleepLetterPose(seconds, index);
      sprite.position.set(pose.x, pose.y, 0);
      sprite.scale.set(pose.scale, pose.scale, 1);
      sprite.material.opacity = pose.opacity;
      sprite.material.rotation = pose.rotation;
    }
  };
}
