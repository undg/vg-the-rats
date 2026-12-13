import { test } from "node:test";
import assert from "node:assert/strict";
import { createSounds } from "./sounds";

test("footsteps can start again after stopping without reporting a missing file", () => {
  const originalAudio = Object.getOwnPropertyDescriptor(globalThis, "Audio");
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const instances: FakeAudio[] = [];
  class FakeAudio extends EventTarget {
    paused = true;
    loop = false;
    volume = 1;
    muted = false;
    error = null;
    private url: string;
    constructor(url: string) { super(); this.url = url; instances.push(this); }
    get src() { return this.url; }
    set src(value: string) { this.url = value; if (!value) this.dispatchEvent(new Event("error")); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  Object.defineProperty(globalThis, "Audio", { configurable: true, value: FakeAudio });
  Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
  try {
    const sounds = createSounds(() => ({ x: 0, z: 0 }));
    const steps = [{ id: "rat:a:steps", sound: "ratFootsteps" as const, x: 0, z: 0 }];
    sounds.update(steps);
    assert.equal(instances[0].loop, true);
    assert.equal(instances[0].paused, false);
    sounds.update([]);
    assert.equal(instances[0].paused, true);
    sounds.update(steps);
    assert.equal(instances.length, 2);
    assert.equal(instances[1].paused, false);
    sounds.oneShot({ sound: "catMeow", x: 0, z: 0 });
    assert.equal(instances[2].muted, false);
    sounds.setMuted(true);
    assert.equal(instances[1].muted, true);
    assert.equal(instances[2].muted, true);
    sounds.oneShot({ sound: "catMeow", x: 0, z: 0 });
    assert.equal(instances.length, 3);
    sounds.update([{ id: "cat:sleep", sound: "catSleeping", x: 0, z: 0 }]);
    assert.equal(instances[3].muted, true);
    sounds.setMuted(false);
    assert.equal(instances[3].muted, false);
    sounds.oneShot({ sound: "catMeow", x: 0, z: 0 });
    assert.equal(instances[4].muted, false);
    sounds.dispose();
  } finally {
    if (originalAudio) Object.defineProperty(globalThis, "Audio", originalAudio); else Reflect.deleteProperty(globalThis, "Audio");
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow); else Reflect.deleteProperty(globalThis, "window");
  }
});
