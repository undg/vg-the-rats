import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EscapePuzzles } from "./puzzles";

const answers: Record<string, number> = {
  "12 + 7 = ?": 1,
  "25 − 8 = ?": 0,
  "6 × 3 = ?": 2,
  "Opposite of big?": 1,
  "Opposite of hot?": 1,
  "Rhymes with cat?": 2,
};

test("three correct answers escape; wrong and stale answers do not advance", () => {
  const puzzles = new EscapePuzzles();
  const first = puzzles.view();
  const correct = answers[first.prompt];
  assert.equal(puzzles.answer(first.id, (correct + 1) % first.choices.length), "wrong");
  assert.equal(puzzles.view().solved, 0);
  assert.equal(puzzles.answer(first.id, correct), "next");
  assert.equal(puzzles.answer(first.id, correct), "invalid");
  const second = puzzles.view();
  assert.notEqual(second.prompt, first.prompt);
  assert.equal(puzzles.answer(second.id, answers[second.prompt]), "next");
  const third = puzzles.view();
  assert.notEqual(third.prompt, second.prompt);
  assert.equal(puzzles.answer(third.id, answers[third.prompt]), "escaped");
  assert.equal(puzzles.solved, 3);
});
