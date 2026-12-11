const LIMIT = 1.4;
const SPEED = .8;

export type CageMovement = { x: number; z: number; angle: number; curve: number };

export function createCageMovement(x: number, z: number): CageMovement {
  return { x, z, angle: Math.random() * Math.PI * 2, curve: (Math.random() - .5) * .5 };
}

export function moveCagedRat(rat: CageMovement, dt: number) {
  rat.angle += rat.curve * dt;
  let dx = Math.sin(rat.angle);
  let dz = Math.cos(rat.angle);
  rat.x += dx * SPEED * dt;
  rat.z += dz * SPEED * dt;
  let bounced = false;
  if (Math.abs(rat.x) > LIMIT) {
    rat.x = Math.max(-LIMIT, Math.min(LIMIT, rat.x));
    dx = -dx;
    bounced = true;
  }
  if (Math.abs(rat.z) > LIMIT) {
    rat.z = Math.max(-LIMIT, Math.min(LIMIT, rat.z));
    dz = -dz;
    bounced = true;
  }
  if (bounced) {
    rat.angle = Math.atan2(dx, dz);
    rat.curve = (Math.random() - .5) * .5;
  }
}
