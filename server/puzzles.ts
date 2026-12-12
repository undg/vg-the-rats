type Question = { prompt: string; choices: string[]; answer: number };

export function mathQuestion(operation: "+" | "−" | "×" | "÷"): Question {
  const a = 2 + Math.floor(Math.random() * 9);
  const b = 2 + Math.floor(Math.random() * 9);
  const left = operation === "−" ? a + b : operation === "÷" ? a * b : a;
  const answer = operation === "+" ? a + b : operation === "−" ? a : operation === "×" ? a * b : a;
  return { prompt: `${left} ${operation} ${b} = ?`, choices: [answer, answer + 1, answer + 2, answer + 3].map(String), answer: 0 };
}

// Questions are deliberately separate from the escape rules so they can be replaced later.
const questions: (Question | (() => Question))[] = [
  { prompt: "Which is a verb?", choices: ["to run", "the chair", "blue", "quickly"], answer: 0 },
  { prompt: "Which is a verb?", choices: ["the window", "quietly", "to swim", "yellow"], answer: 2 },
  { prompt: "Which is a verb?", choices: ["happy", "the mountain", "slowly", "to sleep"], answer: 3 },
  { prompt: "Which is a verb?", choices: ["the garden", "to think", "purple", "carefully"], answer: 1 },
  { prompt: "Which is a verb?", choices: ["to listen", "the pencil", "green", "gently"], answer: 0 },
  { prompt: "Which is an adjective?", choices: ["bright", "the river", "to swim", "slowly"], answer: 0 },
  { prompt: "Which is an adjective?", choices: ["the apple", "to listen", "carefully", "tiny"], answer: 3 },
  { prompt: "Which is an adjective?", choices: ["quietly", "the mountain", "friendly", "to sleep"], answer: 2 },
  { prompt: "Which is a noun?", choices: ["quickly", "the elephant", "to think", "happy"], answer: 1 },
  { prompt: "Which is a noun?", choices: ["the bicycle", "gently", "to run", "purple"], answer: 0 },
  { prompt: "Which is a noun?", choices: ["carefully", "to swim", "bright", "the garden"], answer: 3 },
  () => mathQuestion("+"),
  () => mathQuestion("−"),
  () => mathQuestion("×"),
  { prompt: "Opposite of big?", choices: ["tall", "small", "long", "wide"], answer: 1 },
  { prompt: "Opposite of hot?", choices: ["warm", "cold", "dry", "sunny"], answer: 1 },
  { prompt: "Rhymes with cat?", choices: ["dog", "cup", "hat", "bed"], answer: 2 },
  () => mathQuestion("+"),
  () => mathQuestion("−"),
  () => mathQuestion("×"),
  () => mathQuestion("÷"),
  () => mathQuestion("+"),
  () => mathQuestion("−"),
  () => mathQuestion("÷"),
  { prompt: "Opposite of slow?", choices: ["fast", "late", "soft", "low"], answer: 0 },
  { prompt: "Opposite of dark?", choices: ["black", "night", "light", "deep"], answer: 2 },
  { prompt: "Opposite of happy?", choices: ["glad", "sad", "kind", "fun"], answer: 1 },
  { prompt: "Rhymes with dog?", choices: ["pig", "log", "duck", "fox"], answer: 1 },
  { prompt: "Rhymes with sun?", choices: ["moon", "sky", "rain", "fun"], answer: 3 },
  { prompt: "Which is a colour?", choices: ["jump", "blue", "tree", "soft"], answer: 1 },
  { prompt: "Which is an animal?", choices: ["frog", "rock", "leaf", "rain"], answer: 0 },
  { prompt: "Next: 2, 4, 6, ?", choices: ["7", "8", "9", "10"], answer: 1 },
  { prompt: "Next: 5, 10, 15, ?", choices: ["16", "18", "20", "25"], answer: 2 },
  { prompt: "Next: 10, 9, 8, ?", choices: ["6", "7", "9", "11"], answer: 1 },
  { prompt: "Next: A, B, C, ?", choices: ["D", "E", "F", "A"], answer: 0 },
  { prompt: "Which is not an animal?", choices: ["cat", "dog", "chair", "fox"], answer: 2 },
  { prompt: "Which is not a fruit?", choices: ["apple", "pear", "shoe", "plum"], answer: 2 },
  { prompt: "Which is heaviest?", choices: ["a feather", "a car", "a leaf", "a coin"], answer: 1 },
  { prompt: "Which comes first?", choices: ["night", "evening", "morning", "afternoon"], answer: 2 },
  { prompt: "Next: 3, 6, 9, ?", choices: ["10", "11", "12", "13"], answer: 2 },
  { prompt: "Next: 20, 18, 16, ?", choices: ["12", "14", "15", "17"], answer: 1 },
  { prompt: "Sides on a triangle?", choices: ["2", "3", "4", "5"], answer: 1 },
  { prompt: "Sides on a square?", choices: ["3", "4", "5", "6"], answer: 1 },
  { prompt: "Corners on a rectangle?", choices: ["3", "4", "5", "6"], answer: 1 },
  { prompt: "Which shape is round?", choices: ["square", "triangle", "circle", "rectangle"], answer: 2 },
  { prompt: "Sides on a pentagon?", choices: ["3", "4", "5", "6"], answer: 2 },
  { prompt: "Sides on a hexagon?", choices: ["4", "5", "6", "7"], answer: 2 },
  { prompt: "Which shape has 3 sides?", choices: ["circle", "square", "triangle", "rectangle"], answer: 2 },
  { prompt: "Corners on a triangle?", choices: ["2", "3", "4", "5"], answer: 1 },
  { prompt: "Which shape has no corners?", choices: ["circle", "square", "triangle", "rectangle"], answer: 0 },
  { prompt: "Which shape is like a ball?", choices: ["cube", "sphere", "pyramid", "cone"], answer: 1 },
];

export class EscapePuzzles {
  private remaining: Question[];
  private current: Question;
  private version = 0;
  solved = 0;
  private total = 3;

  constructor() {
    this.remaining = questions.map((item) => {
      const question = typeof item === "function" ? item() : item;
      const choices = [...question.choices];
      const correct = choices[question.answer];
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      return { ...question, choices, answer: choices.indexOf(correct) };
    });
    for (let i = this.remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.remaining[i], this.remaining[j]] = [this.remaining[j], this.remaining[i]];
    }
    this.current = this.remaining.pop()!;
  }

  view() {
    return { id: this.version, prompt: this.current.prompt, choices: this.current.choices, solved: this.solved, total: this.total };
  }

  answer(id: unknown, choice: unknown): "wrong" | "next" | "escaped" | "invalid" {
    if (id !== this.version || !Number.isInteger(choice) || typeof choice !== "number" || choice < 0 || choice >= this.current.choices.length) return "invalid";
    if (choice !== this.current.answer) {
      this.total = Math.min(10, this.total + 1);
      return "wrong";
    }
    this.solved++;
    if (this.solved === this.total) return "escaped";
    this.current = this.remaining.pop()!;
    this.version++;
    return "next";
  }
}
