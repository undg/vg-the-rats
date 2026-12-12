import { LevelStore } from "./level-store";
import { LevelEdits } from "./level-edits";

export const levels = new LevelStore(process.env.LEVEL_DATA_DIR || "data/levels");
export const levelEdits = new LevelEdits();
