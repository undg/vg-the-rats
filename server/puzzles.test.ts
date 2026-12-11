import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EscapePuzzles } from "./puzzles";

// Keep the question order predictable without depending on random draws.
function puzzlesInOrder() {
  const random = Math.random;
  Math.random = () => .999999;
  try { return new EscapePuzzles(); } finally { Math.random = random; }
}

const answers: Record<string, number> = {
  "Which shape is like a ball?": 1,
  "Which shape has no corners?": 0,
  "Corners on a triangle?": 1,
  "Which shape has 3 sides?": 2,
  "Sides on a hexagon?": 2,
  "Sides on a pentagon?": 2,
  "Which shape is round?": 2,
  "Corners on a rectangle?": 1,
  "Sides on a square?": 1,
  "Sides on a triangle?": 1,
};

function correctAnswer(puzzles: EscapePuzzles) {
  const question = puzzles.view();
  const answer = answers[question.prompt];
  assert.notEqual(answer, undefined, `Unexpected question: ${question.prompt}`);
  return puzzles.answer(question.id, answer);
}

test("three correct answers escape without repeating a question", () => {
  const puzzles = puzzlesInOrder();
  const prompts = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const question = puzzles.view();
    prompts.add(question.prompt);
    assert.equal(question.total, 3);
    assert.equal(correctAnswer(puzzles), i === 2 ? "escaped" : "next");
    if (i === 0) assert.equal(puzzles.answer(question.id, 1), "invalid");
  }
  assert.equal(prompts.size, 3);
});

test("wrong answers add puzzles up to ten without changing the question", () => {
  const puzzles = puzzlesInOrder();
  const first = puzzles.view();
  assert.equal(puzzles.answer(first.id, 0), "wrong");
  assert.equal(puzzles.view().total, 4);
  assert.equal(puzzles.view().prompt, first.prompt);
  assert.equal(puzzles.view().solved, 0);
  assert.equal(puzzles.answer(first.id, 99), "invalid");
  assert.equal(puzzles.view().total, 4);
  for (let i = 0; i < 10; i++) assert.equal(puzzles.answer(first.id, 0), "wrong");
  assert.equal(puzzles.view().total, 10);
  for (let i = 0; i < 10; i++) {
    assert.equal(puzzles.view().solved, i);
    assert.equal(correctAnswer(puzzles), i === 9 ? "escaped" : "next");
  }
});
