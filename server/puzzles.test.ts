import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EscapePuzzles, mathQuestion } from "./puzzles";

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

test("generated maths questions have varying operands and one correct answer", () => {
  const random = Math.random;
  try {
    for (const operation of ["+", "−", "×", "÷"] as const) {
      Math.random = () => 0;
      const low = mathQuestion(operation);
      Math.random = () => .999999;
      const high = mathQuestion(operation);
      assert.notEqual(low.prompt, high.prompt);
      for (const question of [low, high]) {
        const [, left, op, right] = question.prompt.match(/^(\d+) ([+−×÷]) (\d+) = \?$/)!;
        const a = Number(left), b = Number(right);
        const answer = op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b;
        assert.equal(question.choices[question.answer], String(answer));
        assert.equal(new Set(question.choices).size, 4);
      }
    }
  } finally { Math.random = random; }
});

test("verb puzzles accept the verb and reject a non-verb", () => {
  const random = Math.random;
  Math.random = () => 0;
  let puzzles: EscapePuzzles;
  try { puzzles = new EscapePuzzles(); } finally { Math.random = random; }
  const question = puzzles.view();
  assert.equal(question.prompt, "Which is a verb?");
  assert.deepEqual(question.choices, ["the chair", "blue", "quickly", "to run"]);
  assert.equal(puzzles.answer(question.id, 0), "wrong");
  assert.deepEqual(puzzles.view().choices, question.choices);
  assert.equal(puzzles.answer(question.id, 3), "next");
  assert.equal(puzzles.view().solved, 1);
});

test("adjective and noun questions accept the matching word", () => {
  const random = Math.random;
  const found = new Set<string>();
  try {
    for (let i = 0; i < 100; i++) {
      Math.random = () => i / 100;
      const puzzles = new EscapePuzzles();
      const question = puzzles.view();
      if (question.prompt !== "Which is an adjective?" && question.prompt !== "Which is a noun?") continue;
      const correct = question.choices.findIndex((choice) => question.prompt === "Which is a noun?"
        ? choice.startsWith("the ") : ["bright", "tiny", "friendly"].includes(choice));
      assert.notEqual(correct, -1);
      assert.equal(puzzles.answer(question.id, correct), "next");
      found.add(question.prompt);
    }
  } finally { Math.random = random; }
  assert.deepEqual([...found].sort(), ["Which is a noun?", "Which is an adjective?"].sort());
});

test("expanded puzzles are reachable and keep their answers when choices are shuffled", () => {
  const expected = new Map([
    ["Opposite of shallow?", "deep"],
    ["Rhymes with boat?", "goat"],
    ["Plural of tooth?", "teeth"],
    ["How many minutes are in an hour?", "60"],
    ["A quarter of 12?", "3"],
    ["Next: 30, 25, 20, ?", "15"],
    ["Which animal is a mammal?", "dolphin"],
    ["Which tool measures temperature?", "thermometer"],
  ]);
  const found = new Set<string>();
  const random = Math.random;
  try {
    for (let i = 0; i < 1000; i++) {
      Math.random = () => i / 1000;
      const puzzles = new EscapePuzzles();
      const question = puzzles.view();
      const answer = expected.get(question.prompt);
      if (answer === undefined) continue;
      assert.equal(question.choices.length, 4);
      assert.equal(new Set(question.choices).size, 4);
      const correct = question.choices.indexOf(answer);
      assert.notEqual(correct, -1, question.prompt);
      assert.equal(puzzles.answer(question.id, (correct + 1) % 4), "wrong", question.prompt);
      assert.equal(puzzles.answer(question.id, correct), "next", question.prompt);
      found.add(question.prompt);
    }
  } finally { Math.random = random; }
  assert.deepEqual([...found].sort(), [...expected.keys()].sort());
});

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
