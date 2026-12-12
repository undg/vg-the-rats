import { EventEmitter } from "node:events";
import { LevelStore, type StoredLevel } from "./level-store";

export const levels = new LevelStore(process.env.LEVEL_DATA_DIR || "data/levels");
const changes = new EventEmitter();
changes.setMaxListeners(0);

export function levelSaved(slot: number, level: StoredLevel) {
  changes.emit(String(slot), level);
}

export function onLevelSaved(slot: number, listener: (level: StoredLevel) => void) {
  changes.on(String(slot), listener);
  return () => changes.off(String(slot), listener);
}
