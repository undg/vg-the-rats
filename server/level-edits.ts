import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import type { StoredLevel } from "./level-store";

export type EditingStatus = { editor: string | null; level?: StoredLevel };
type Session = { token: string; editor: string; timer?: ReturnType<typeof setTimeout>; busy: boolean; saved?: StoredLevel };

/** One expiring editor lease per slot. Only the lease holder can save or finish. */
export class LevelEdits {
  private sessions = new Map<number, Session>();
  private events = new EventEmitter();
  constructor(private readonly leaseMs = 90_000) { this.events.setMaxListeners(0); }

  status(slot: number): EditingStatus { return { editor: this.sessions.get(slot)?.editor ?? null }; }
  subscribe(slot: number, listener: (status: EditingStatus) => void) {
    this.events.on(String(slot), listener);
    return () => this.events.off(String(slot), listener);
  }
  begin(slot: number, name: unknown) {
    if (this.sessions.has(slot)) return undefined;
    const editor = typeof name === "string" ? name.trim().slice(0, 20) || "Rat" : "Rat";
    const session: Session = { token: randomUUID(), editor, busy: false };
    this.sessions.set(slot, session);
    this.renew(slot, session);
    this.events.emit(String(slot), { editor });
    return { token: session.token, editor };
  }
  heartbeat(slot: number, token: unknown) {
    const session = this.sessions.get(slot);
    if (!session || session.token !== token) return false;
    this.renew(slot, session);
    return true;
  }
  async save(slot: number, token: unknown, write: () => Promise<StoredLevel>) {
    const session = this.sessions.get(slot);
    if (!session || session.token !== token || session.busy) return undefined;
    session.busy = true;
    clearTimeout(session.timer);
    try {
      const saved = await write();
      session.saved = saved;
      return saved;
    } finally {
      session.busy = false;
      if (this.sessions.get(slot) === session) this.renew(slot, session);
    }
  }
  finish(slot: number, token: unknown) {
    const session = this.sessions.get(slot);
    if (!session || session.token !== token || session.busy) return false;
    this.end(slot, session);
    return true;
  }
  private renew(slot: number, session: Session) {
    clearTimeout(session.timer);
    if (session.busy) return;
    session.timer = setTimeout(() => this.end(slot, session), this.leaseMs);
    session.timer.unref();
  }
  private end(slot: number, session: Session) {
    if (this.sessions.get(slot) !== session) return;
    clearTimeout(session.timer);
    this.sessions.delete(slot);
    this.events.emit(String(slot), { editor: null, level: session.saved } satisfies EditingStatus);
  }
}
