import { Room, Client } from "colyseus";
import { CAT_START_SPEED, catHeight, placeRatOnRoof, ratHeight, releaseCarriedRat, removeRat, updateGame, type Rat, type Cat } from "./game";
import { EscapePuzzles } from "./puzzles";
import { isRatColor, RAT_COLORS } from "../shared/rat-colors";
import { defaultLevelDesign, LEVEL_SLOT_COUNT, type LevelDesign } from "../shared/level-design";
import { levels, onLevelSaved } from "./levels";
import { createLevelRuntime } from "./level-runtime";
import type { StoredLevel } from "./level-store";
type PlayerRat = Rat & { color: string };
export class GameRoom extends Room {
  maxClients = 10;
  protected rats = new Map<string, PlayerRat>();
  private puzzles = new Map<string, EscapePuzzles>();
  private disconnected = new Map<string, PlayerRat>();
  private cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };
  private levelSlot = 1;
  private design: LevelDesign = defaultLevelDesign();
  private geometry = createLevelRuntime(this.design);
  private revision = 0;
  private stopLevelUpdates?: () => void;

  async onCreate(options: { level?: number } = {}) {
    const slot = options.level ?? 1;
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) throw new Error("Invalid level slot");
    this.levelSlot = slot;
    let updated: StoredLevel | undefined;
    this.stopLevelUpdates = onLevelSaved(slot, (level) => { updated = level; this.applyLevel(level); });
    try {
      const stored = await levels.read(slot);
      this.applyLevel(updated && updated.revision > stored.revision ? updated : stored);
    } catch (error) {
      this.stopLevelUpdates();
      throw error;
    }
    this.onMessage("resume", (client) => {
      const rat = this.rats.get(client.sessionId);
      client.send("level", { slot: this.levelSlot, revision: this.revision, design: this.design });
      client.send("resume", { state: rat?.state ?? null, y: rat ? ratHeight(rat) : 0, surface: rat?.surface });
      const puzzles = this.puzzles.get(client.sessionId);
      if (rat?.state === "caged" && puzzles) client.send("puzzle", { result: "start", question: puzzles.view() });
      else if (rat?.state === "roof" && (!rat.surface || rat.surface === "cage")) client.send("puzzle", { result: "escaped" });
    });
    this.onMessage("reset", (client) => {
      const rat = this.rats.get(client.sessionId);
      this.removePlayer(client.sessionId);
      this.spawnOnRoof(client, rat);
      client.send("reset");
    });
    this.onMessage("profile", (client, input: unknown) => {
      const rat = this.rats.get(client.sessionId);
      if (!rat || typeof input !== "object" || input === null) return;
      const { name, color } = input as Record<string, unknown>;
      if (typeof name === "string") rat.name = name.trim().slice(0, 20) || "Rat";
      if (isRatColor(color)) rat.color = color;
    });
    this.onMessage("color", (client, color: unknown) => {
      const rat = this.rats.get(client.sessionId);
      if (rat && isRatColor(color)) rat.color = color;
    });
    this.onMessage("move", (client, input: unknown) => {
      const rat = this.rats.get(client.sessionId);
      if (!rat || !["free", "roof", "jumping"].includes(rat.state) || typeof input !== "object" || input === null) return;
      const { x, z } = input as Record<string, unknown>;
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return;
      const length = Math.hypot(x, z);
      rat.dx = length > 1 ? x / length : x;
      rat.dz = length > 1 ? z / length : z;
    });
    this.onMessage("answer", (client, input: unknown) => {
      const rat = this.rats.get(client.sessionId);
      const puzzles = this.puzzles.get(client.sessionId);
      if (!rat || rat.state !== "caged" || !puzzles || typeof input !== "object" || input === null) return;
      const { id, choice } = input as Record<string, unknown>;
      const result = puzzles.answer(id, choice);
      if (result === "invalid") return;
      if (result === "escaped") {
        this.puzzles.delete(client.sessionId);
        placeRatOnRoof(rat, [...this.rats.values(), ...this.disconnected.values()], this.geometry.cage);
        client.send("puzzle", { result });
      } else {
        client.send("puzzle", { result, question: puzzles.view() });
      }
    });
    this.setSimulationInterval((milliseconds) => {
      const dt = Math.min(milliseconds / 1000, 0.1);
      updateGame(this.rats, this.cat, dt, this.geometry);
      for (const client of this.clients) {
        if (this.rats.get(client.sessionId)?.state === "caged" && !this.puzzles.has(client.sessionId)) {
          const puzzles = new EscapePuzzles();
          this.puzzles.set(client.sessionId, puzzles);
          client.send("puzzle", { result: "start", question: puzzles.view() });
        }
      }
      this.broadcast("world", { rats: [...this.rats.values()].map((rat) => {
        const { id, name, color, x, z, state, score, jumpProgress, surface } = rat;
        const puzzle = state === "caged" ? this.puzzles.get(id)?.view() : undefined;
        return { id, name, color, x, z, y: ratHeight(rat), state, surface, score: Math.floor(score), jumpProgress, escapeProgress: puzzle && { solved: puzzle.solved, total: puzzle.total } };
      }), cat: { ...this.cat, y: catHeight(this.cat) } });
    }, 50);
  }

  onJoin(client: Client, options: unknown = {}) { this.spawnOnRoof(client, options); }

  private spawnOnRoof(client: Client, input: unknown) {
    const options = typeof input === "object" && input !== null ? input as Record<string, unknown> : {};
    const name = typeof options.name === "string" ? options.name.trim().slice(0, 20) : "";
    const rat: PlayerRat = { id: client.sessionId, name: name || "Rat", color: isRatColor(options.color) ? options.color : RAT_COLORS[0].value,
      x: this.geometry.cage.x, z: this.geometry.cage.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof" };
    placeRatOnRoof(rat, [...this.rats.values(), ...this.disconnected.values()], this.geometry.cage);
    this.rats.set(client.sessionId, rat);
  }

  private applyLevel(level: StoredLevel) {
    this.design = level.design;
    this.revision = level.revision;
    this.geometry = createLevelRuntime(level.design);
    this.cat = { x: this.geometry.cat.x, z: this.geometry.cat.z, carrying: null, speed: CAT_START_SPEED };
    this.puzzles.clear();
    const all = [...this.rats.values(), ...this.disconnected.values()];
    for (const rat of all) {
      Object.assign(rat, { x: this.geometry.cage.x, z: this.geometry.cage.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof", surface: "cage" });
      delete rat.jumpProgress; delete rat.jumpStart; delete rat.jumpEnd; delete rat.jumpStartY; delete rat.jumpEndY; delete rat.jumpEndSurface;
    }
    for (const rat of all) placeRatOnRoof(rat, all, this.geometry.cage);
    this.broadcast("level", { slot: this.levelSlot, revision: this.revision, design: this.design });
    this.broadcast("reset");
  }

  onDispose() { this.stopLevelUpdates?.(); }

  private removePlayer(id: string) { removeRat(this.rats, this.cat, id); this.disconnected.delete(id); this.puzzles.delete(id); }

  onDrop(client: Client) {
    const rat = this.rats.get(client.sessionId);
    if (rat) {
      this.disconnected.set(client.sessionId, rat);
      removeRat(this.rats, this.cat, client.sessionId);
      rat.dx = rat.dz = rat.vx = rat.vz = 0;
      if (rat.state === "carried") releaseCarriedRat(rat, this.cat);
    }
    this.allowReconnection(client, 120).catch(() => {});
  }

  onReconnect(client: Client) {
    const rat = this.disconnected.get(client.sessionId);
    if (rat) {
      this.disconnected.delete(client.sessionId);
      this.rats.set(client.sessionId, rat);
    }
  }

  onLeave(client: Client) { this.removePlayer(client.sessionId); }
}
