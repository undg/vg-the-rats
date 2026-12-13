export const soundFiles = {
  catCatchesRat: "cat-catches-rat-once.ogg",
  humanCatchesRat: "human-catches-rat-once.ogg",
  humanCatchesCat: "human-catches-cat-once.ogg",
  catMeow: "cat-meow-once.ogg",
  catNoticesRat: "cat-notices-rat-once.ogg",
  ratCaged: "rat-caged-once.ogg",
  ratEscapes: "rat-escapes-once.ogg",
  ratFootsteps: "rat-footsteps-loop.ogg",
  catSleeping: "cat-sleeping-loop.ogg",
  catDrinking: "cat-drinking-loop.ogg",
  ratDrinking: "rat-drinking-loop.ogg",
} as const;

export type OneShotSound = "catCatchesRat" | "humanCatchesRat" | "humanCatchesCat" | "catMeow" | "catNoticesRat" | "ratCaged" | "ratEscapes";
export type LoopSound = "ratFootsteps" | "catSleeping" | "catDrinking" | "ratDrinking";
export type SoundEvent = { sound: OneShotSound; x: number; z: number };
export type SoundLoop = { id: string; sound: LoopSound; x: number; z: number };
