export type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; state: "free" | "carried" | "caged" };
export type Cat = { x: number; z: number; carrying: string | null; speed: number };
export const CAT_START_SPEED = 3.5;
export const CAGE = { x: -7, z: -5 };

export function updateGame(rats: Map<string, Rat>, cat: Cat, dt: number) {
  for (const rat of rats.values()) {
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
  const target = carried ? CAGE : [...rats.values()]
    .filter((rat) => rat.state === "free")
    .sort((a, b) => Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z))[0];
  if (!target) return;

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
    if (target === CAGE && distance - step < .1) {
      carried.state = "caged";
      carried.x = CAGE.x;
      carried.z = CAGE.z;
      cat.carrying = null;
      cat.speed = CAT_START_SPEED;
    }
  }
}
