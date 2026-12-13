import type { SoundEvent } from "../shared/sounds";

type Carrier = { x: number; z: number; carrying: string | null };
type Child = Carrier & { playRemaining: number };
type Snapshot = { cat: Carrier; children: Child[] };

export function catchSounds(before: Snapshot, after: Snapshot): SoundEvent[] {
  const sounds: SoundEvent[] = [];
  if (after.cat.carrying && after.cat.carrying !== before.cat.carrying) {
    sounds.push({ sound: "catCatchesRat", x: after.cat.x, z: after.cat.z });
  }
  after.children.forEach((child, index) => {
    const previous = before.children[index];
    if (child.carrying && child.carrying !== previous.carrying) {
      sounds.push({ sound: "humanCatchesRat", x: child.x, z: child.z });
    }
    if (child.playRemaining > 0 && previous.playRemaining <= 0) {
      sounds.push({ sound: "humanCatchesCat", x: child.x, z: child.z });
    }
  });
  return sounds;
}

export function cageSound(carriedId: string | null, rats: Map<string, { state: string; x: number; z: number }>): SoundEvent | undefined {
  const rat = carriedId && rats.get(carriedId);
  if (rat && rat.state === "caged") return { sound: "ratCaged", x: rat.x, z: rat.z };
}

export function captureCarriers(cat: Carrier, children: Child[]): Snapshot {
  return { cat: { ...cat }, children: children.map((child) => ({ ...child })) };
}
