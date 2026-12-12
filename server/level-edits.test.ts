import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LevelEdits } from "./level-edits";
import { defaultLevelDesign } from "../shared/level-design";

test("only the editor can save or finish, and finishing publishes the last saved design once", async () => {
  const edits = new LevelEdits();
  const events: unknown[] = [];
  edits.subscribe(1, (event) => events.push(event));
  const session = edits.begin(1, "Bartek")!;
  assert.equal(edits.begin(1, "Paola"), undefined);
  assert.equal(edits.finish(1, "wrong"), false);
  assert.equal(await edits.save(1, "wrong", async () => { throw new Error("must not write"); }), undefined);
  const level = { revision: 1, design: defaultLevelDesign() };
  assert.equal(await edits.save(1, session.token, async () => level), level);
  assert.deepEqual(events, [{ editor: "Bartek" }]);
  assert.equal(edits.finish(1, session.token), true);
  assert.deepEqual(events, [{ editor: "Bartek" }, { editor: null, level }]);
  assert.equal(edits.finish(1, session.token), false);
});

test("a save in progress cannot be finished or replaced by another save", async () => {
  const edits = new LevelEdits();
  const session = edits.begin(1, "Bartek")!;
  let complete!: (value: { revision: number; design: ReturnType<typeof defaultLevelDesign> }) => void;
  const writing = edits.save(1, session.token, () => new Promise((resolve) => { complete = resolve; }));
  assert.equal(edits.finish(1, session.token), false);
  assert.equal(await edits.save(1, session.token, async () => { throw new Error("must not write"); }), undefined);
  complete({ revision: 1, design: defaultLevelDesign() });
  await writing;
  assert.equal(edits.finish(1, session.token), true);
});

test("an abandoned lease releases the level and applies the last completed save", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const edits = new LevelEdits(1000);
  const events: unknown[] = [];
  edits.subscribe(1, (event) => events.push(event));
  const session = edits.begin(1, "Paola")!;
  const level = { revision: 1, design: defaultLevelDesign() };
  await edits.save(1, session.token, async () => level);
  context.mock.timers.tick(500);
  assert.equal(edits.heartbeat(1, session.token), true);
  context.mock.timers.tick(999);
  assert.equal(edits.status(1).editor, "Paola");
  context.mock.timers.tick(1);
  assert.deepEqual(events.at(-1), { editor: null, level });
  assert.equal(edits.status(1).editor, null);
});
