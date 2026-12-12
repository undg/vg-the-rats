import { Room, Client } from "colyseus";
import { CAT_START_SPEED, catHeight, placeRatOnRoof, ratHeight, releaseCarriedRat, removeRat, updateGame, type Rat, type Cat } from "./game";
import { EscapePuzzles } from "./puzzles";
import { isRatColor, RAT_COLORS } from "../shared/rat-colors";
import { OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import { isBlocked } from "../shared/collision";
type PlayerRat = Rat & { color: string };
export class GameRoom extends Room {
  maxClients = 10;
  private rats = new Map<string, PlayerRat>();
  private puzzles = new Map<string, EscapePuzzles>();
  private disconnected = new Map<string, PlayerRat>();
  private cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };

  onCreate() {
    this.onMessage("resume", (client) => {
      const rat = this.rats.get(client.sessionId);
      client.send("resume", { state: rat?.state ?? null, y: rat ? ratHeight(rat) : 0, surface: rat?.surface });
      const puzzles = this.puzzles.get(client.sessionId);
      if (rat?.state === "caged" && puzzles) client.send("puzzle", { result: "start", question: puzzles.view() });
      else if (rat?.state === "roof" && (!rat.surface || rat.surface === "cage")) client.send("puzzle", { result: "escaped" });
    });
    this.onMessage("reset", (client) => {
      this.removePlayer(client.sessionId);
      client.send("reset");
    });
    this.onMessage("start", (client, input: unknown) => {
      if (this.rats.has(client.sessionId)) return;
      if (typeof input !== "object" || input === null) return;
      const { name, color, x, z } = input as Record<string, unknown>;
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > RAT_LIMIT_X || Math.abs(z) > RAT_LIMIT_Z || isBlocked({ x, z }, OBSTACLES, RAT_RADIUS)) return;
      const playerName = typeof name === "string" ? name.trim().slice(0, 20) : "";
      this.rats.set(client.sessionId, { id: client.sessionId, name: playerName || "Rat", color: isRatColor(color) ? color : RAT_COLORS[0].value, x, z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" });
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
        placeRatOnRoof(rat, [...this.rats.values(), ...this.disconnected.values()]);
        client.send("puzzle", { result });
      } else {
        client.send("puzzle", { result, question: puzzles.view() });
      }
    });
    this.setSimulationInterval((milliseconds) => {
      const dt = Math.min(milliseconds / 1000, 0.1);
      updateGame(this.rats, this.cat, dt);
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
