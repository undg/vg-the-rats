import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { defaultLevelDesign, LEVEL_SLOT_COUNT, parseLevelDesign, type LevelDesign } from "../shared/level-design";

export type StoredLevel = { revision: number; design: LevelDesign };
export class LevelConflictError extends Error {
  constructor() { super("Level has changed since it was opened"); }
}

// Serialize writes in this server process, including writes through separate store instances.
const pending = new Map<string, Promise<void>>();

export class LevelStore {
  constructor(private readonly directory: string) {}

  private path(slot: number) {
    if (!Number.isInteger(slot) || slot < 1 || slot > LEVEL_SLOT_COUNT) throw new Error("Invalid level slot");
    return join(resolve(this.directory), `${slot}.json`);
  }

  async read(slot: number): Promise<StoredLevel> {
    const path = this.path(slot);
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { revision: 0, design: defaultLevelDesign() };
      throw error;
    }
    const data: unknown = JSON.parse(text);
    if (!data || typeof data !== "object" || !Number.isSafeInteger((data as StoredLevel).revision) || (data as StoredLevel).revision < 1) throw new Error("Invalid stored level revision");
    return { revision: (data as StoredLevel).revision, design: parseLevelDesign((data as StoredLevel).design) };
  }

  async save(slot: number, expectedRevision: number, value: unknown): Promise<StoredLevel> {
    const path = this.path(slot);
    const design = parseLevelDesign(value);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Error("Invalid level revision");
    const previous = pending.get(path) ?? Promise.resolve();
    let unlock!: () => void;
    const lock = new Promise<void>((resolve) => { unlock = resolve; });
    const tail = previous.then(() => lock);
    pending.set(path, tail);
    await previous;
    try {
      const current = await this.read(slot);
      if (current.revision !== expectedRevision) throw new LevelConflictError();
      const next = { revision: current.revision + 1, design };
      await mkdir(resolve(this.directory), { recursive: true });
      const temporary = `${path}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, JSON.stringify(next), { flag: "wx" });
        await rename(temporary, path);
      } finally {
        await unlink(temporary).catch((error: NodeJS.ErrnoException) => { if (error.code !== "ENOENT") throw error; });
      }
      return next;
    } finally {
      unlock();
      if (pending.get(path) === tail) pending.delete(path);
    }
  }
}
