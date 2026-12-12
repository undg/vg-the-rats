import express, { type Router } from "express";
import { LevelConflictError, LevelStore, type StoredLevel } from "./level-store";
import { LEVEL_SLOT_COUNT } from "../shared/level-design";

export function levelApi(store: LevelStore, onSave: (slot: number, level: StoredLevel) => void = () => {}): Router {
  const router = express.Router();
  router.use(express.json({ limit: "128kb" }));
  router.get("/", (_request, response) => {
    response.json({ levels: Array.from({ length: LEVEL_SLOT_COUNT }, (_, index) => index + 1) });
  });
  router.get("/:slot", async (request, response) => {
    const slot = Number(request.params.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) {
      response.status(404).json({ error: "Level not found" });
      return;
    }
    try {
      response.json(await store.read(slot));
    } catch {
      response.status(500).json({ error: "Could not read level" });
    }
  });
  router.put("/:slot", async (request, response) => {
    const slot = Number(request.params.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) {
      response.status(404).json({ error: "Level not found" });
      return;
    }
    const { revision, design } = request.body ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0) {
      response.status(400).json({ error: "Invalid level revision" });
      return;
    }
    try {
      const level = await store.save(slot, revision, design);
      onSave(slot, level);
      response.json(level);
    } catch (error) {
      if (error instanceof LevelConflictError) response.status(409).json({ error: error.message });
      else if (error instanceof Error && /^(Level |Invalid |Unknown |Object |Only )/.test(error.message)) response.status(400).json({ error: error.message });
      else response.status(500).json({ error: "Could not save level" });
    }
  });
  return router;
}
