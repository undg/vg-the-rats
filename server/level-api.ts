import express, { type Router } from "express";
import { LevelConflictError, LevelStore } from "./level-store";
import { LevelEdits } from "./level-edits";
import { LEVEL_SLOT_COUNT } from "../shared/level-design";

export function levelApi(store: LevelStore, edits: LevelEdits): Router {
  const router = express.Router();
  router.use(express.json({ limit: "128kb" }));
  router.get("/", (_request, response) => {
    response.json({ levels: Array.from({ length: LEVEL_SLOT_COUNT }, (_, index) => index + 1), editing: Object.fromEntries(Array.from({ length: LEVEL_SLOT_COUNT }, (_, index) => [index + 1, edits.status(index + 1).editor])) });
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
  router.post("/:slot/edit", (request, response) => {
    const slot = Number(request.params.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) { response.status(404).json({ error: "Level not found" }); return; }
    const session = edits.begin(slot, request.body?.name);
    if (!session) { response.status(409).json({ error: "Level is being edited", editor: edits.status(slot).editor }); return; }
    response.status(201).json(session);
  });
  router.patch("/:slot/edit", (request, response) => {
    if (!edits.heartbeat(Number(request.params.slot), request.body?.token)) { response.status(409).json({ error: "Editor lease expired" }); return; }
    response.sendStatus(204);
  });
  router.delete("/:slot/edit", (request, response) => {
    if (!edits.finish(Number(request.params.slot), request.body?.token)) { response.status(409).json({ error: "Editor lease expired or save in progress" }); return; }
    response.sendStatus(204);
  });
  router.put("/:slot", async (request, response) => {
    const slot = Number(request.params.slot);
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) {
      response.status(404).json({ error: "Level not found" });
      return;
    }
    const { revision, design, token } = request.body ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0) {
      response.status(400).json({ error: "Invalid level revision" });
      return;
    }
    try {
      const level = await edits.save(slot, token, () => store.save(slot, revision, design));
      if (!level) { response.status(409).json({ error: "Editor lease expired or save in progress" }); return; }
      response.json(level);
    } catch (error) {
      if (error instanceof LevelConflictError) response.status(409).json({ error: error.message });
      else if (error instanceof Error && /^(Level |Invalid |Unknown |Object |Only )/.test(error.message)) response.status(400).json({ error: error.message });
      else response.status(500).json({ error: "Could not save level" });
    }
  });
  return router;
}
