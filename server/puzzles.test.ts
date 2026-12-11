import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EscapePuzzles } from "./puzzles";

function solve(puzzles: EscapePuzzles) {
  const question = puzzles.view();
  for (let choice = 0; choice < question.choices.length; choice++) {
    const result = puzzles.answer(question.id, choice);
    if (result !== "wrong") return { result, choice };
    assert.equal(puzzles.view().solved, question.solved);
  }
  assert.fail("Question has no correct answer");
}

test("three correct answers escape; wrong and stale answers do not advance", () => {
  const puzzles = new EscapePuzzles();
  const first = puzzles.view();
  const firstAnswer = solve(puzzles);
  assert.equal(firstAnswer.result, "next");
  assert.equal(puzzles.answer(first.id, firstAnswer.choice), "invalid");
  const second = puzzles.view();
  assert.notEqual(second.prompt, first.prompt);
  const secondAnswer = solve(puzzles);
  assert.equal(secondAnswer.result, "next");
  const third = puzzles.view();
  assert.notEqual(third.prompt, second.prompt);
  assert.notEqual(third.prompt, first.prompt);
  const thirdAnswer = solve(puzzles);
  assert.equal(thirdAnswer.result, "escaped");
  assert.equal(puzzles.solved, 3);
});
