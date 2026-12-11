export type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; score: number; state: "free" | "carried" | "caged" | "roof" | "jumping"; jumpProgress?: number; jumpStartX?: number };
export type Cat = { x: number; z: number; carrying: string | null; speed: number };
export const CAT_START_SPEED = 3.5;
export const CAGE = { x: -7, z: -5 };
const SCORE_RATE = 17;
const FREE_MULTIPLIER = 67;
const CAGED_MULTIPLIER = 7;

export function placeRatOnRoof(rat: Rat, rats: Iterable<Rat>) {
  const occupied = new Set([...rats].filter((other) => other !== rat && other.state === "roof").map((other) => `${other.x},${other.z}`));
  for (let index = 0; index < 10; index++) {
    const x = CAGE.x + (index % 4 - 1.5) * .85;
    const z = CAGE.z + (Math.floor(index / 4) - 1) * 1.1;
    if (!occupied.has(`${x},${z}`)) { rat.x = x; rat.z = z; rat.state = "roof"; return; }
  }
}

export function removeRat(rats: Map<string, Rat>, cat: Cat, id: string) {
  rats.delete(id);
  if (cat.carrying === id) cat.carrying = null;
}

export function updateGame(rats: Map<string, Rat>, cat: Cat, dt: number) {
  for (const rat of rats.values()) {
    if (rat.state === "free") rat.score += SCORE_RATE * FREE_MULTIPLIER * dt;
    else if (rat.state === "caged") rat.score = Math.max(0, rat.score - SCORE_RATE * CAGED_MULTIPLIER * dt);
    if (rat.state === "jumping") {
      rat.jumpProgress = Math.min(1, (rat.jumpProgress ?? 0) + dt / .8);
      rat.jumpStartX ??= rat.x;
      rat.x = rat.jumpStartX + (CAGE.x + 3 - rat.jumpStartX) * rat.jumpProgress;
      if (rat.jumpProgress === 1) { rat.state = "free"; delete rat.jumpProgress; delete rat.jumpStartX; }
      continue;
    }
    if (rat.state !== "free") continue;
    const targetX = rat.dx * 5, targetZ = rat.dz * 5;
    const changeX = targetX - rat.vx, changeZ = targetZ - rat.vz;
    const change = Math.hypot(changeX, changeZ);
    const factor = change > 0 ? Math.min(1, 20 * dt / change) : 0;
    rat.vx += changeX * factor;
    rat.vz += changeZ * factor;
    rat.x = Math.max(-9, Math.min(9, rat.x + rat.vx * dt));
    rat.z = Math.max(-7, Math.min(7, rat.z + rat.vz * dt));
  }

  let carried = cat.carrying ? rats.get(cat.carrying) : undefined;
  if (cat.carrying && !carried) cat.carrying = null;
  const cageX = cat.x - CAGE.x, cageZ = cat.z - CAGE.z;
  const cageDistance = Math.max(Math.abs(cageX), Math.abs(cageZ));
  const cageTarget = cageDistance > 0
    ? { x: CAGE.x + cageX / cageDistance * 3.2, z: CAGE.z + cageZ / cageDistance * 3.2 }
    : { x: CAGE.x + 3.2, z: CAGE.z };
  const target = carried ? cageTarget : [...rats.values()]
    .filter((rat) => rat.state === "free")
    .sort((a, b) => Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z))[0];
  if (!target) {
    const x = 5 - cat.x, z = 4 - cat.z;
    const distance = Math.hypot(x, z);
    const step = Math.min(distance, CAT_START_SPEED * dt);
    if (distance > 0) { cat.x += x / distance * step; cat.z += z / distance * step; }
    return;
  }

  const x = target.x - cat.x, z = target.z - cat.z;
  const distance = Math.hypot(x, z);
  cat.speed += .15 * dt;
  const step = Math.min(distance, cat.speed * dt);
  if (distance > 0) { cat.x += x / distance * step; cat.z += z / distance * step; }
  if (!carried && distance - step <= .75) {
    carried = target as Rat;
    carried.state = "carried";
    carried.dx = carried.dz = carried.vx = carried.vz = 0;
    cat.carrying = carried.id;
  }
  if (carried) {
    carried.x = cat.x;
    carried.z = cat.z;
    if (target === cageTarget && distance - step < .1) {
      carried.state = "caged";
      carried.x = CAGE.x;
      carried.z = CAGE.z;
      cat.carrying = null;
      cat.speed = CAT_START_SPEED;
    }
  }
}
