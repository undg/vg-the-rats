import { isNearMilkBowl, type Cat, type Rat } from "./game";
import type { LevelRuntime } from "./level-runtime";
import type { SoundLoop } from "../shared/sounds";

export function soundLoops(rats: Iterable<Rat>, cat: Cat, previous: Map<string, { x: number; z: number }>, level: LevelRuntime): SoundLoop[] {
  const loops: SoundLoop[] = [];
  for (const rat of rats) {
    const before = previous.get(rat.id);
    const moving = before && Math.hypot(rat.x - before.x, rat.z - before.z) > .001;
    if ((rat.state === "free" || rat.state === "roof") && moving) {
      loops.push({ id: `rat:${rat.id}:steps`, sound: "ratFootsteps", x: rat.x, z: rat.z });
    } else if (rat.state === "free" && !moving && isNearMilkBowl(rat, level.milkBowls)) {
      loops.push({ id: `rat:${rat.id}:drink`, sound: "ratDrinking", x: rat.x, z: rat.z });
    }
  }
  if (!cat.heldByKid && cat.relax?.phase === "rest") {
    if (cat.relax.activity === "sleep") loops.push({ id: "cat:sleep", sound: "catSleeping", x: cat.x, z: cat.z });
    if (cat.relax.activity === "drink") loops.push({ id: "cat:drink", sound: "catDrinking", x: cat.x, z: cat.z });
  }
  return loops;
}
