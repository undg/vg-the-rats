import * as THREE from "three";

// Neutral maps keep the cloth dyes and player-selected coat colours intact.
function texture(kind: "knit" | "hair" | "fur") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#eee";
  ctx.fillRect(0, 0, 256, 256);
  if (kind === "knit") {
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.strokeStyle = "#bbb";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 4, y + 6);
        ctx.lineTo(x + 8, y);
        ctx.stroke();
        ctx.fillStyle = "white";
        ctx.fillRect(x + 2, y + 1, 4, 2);
      }
    }
  } else {
    const hair = kind === "hair";
    for (let i = 0; i < 6000; i++) {
      const x = Math.random() * 256, y = Math.random() * 320 - 64;
      ctx.strokeStyle = Math.random() < .5 ? "#62473733" : "#ffffffaa";
      ctx.beginPath();
      ctx.moveTo(x, y);
      if (hair) ctx.quadraticCurveTo(x + 4, y + 24, x, y + 60);
      else ctx.lineTo(x + 6, y + 2 * Math.sin(x / 20) + Math.random());
      ctx.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

export const knit = texture("knit");
export const hairStrands = texture("hair");
export const fur = texture("fur");
