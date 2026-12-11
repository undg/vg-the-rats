type Question = { prompt: string; choices: string[]; answer: number };

// Questions are deliberately separate from the escape rules so they can be replaced later.
const questions: Question[] = [
  { prompt: "12 + 7 = ?", choices: ["17", "19", "21", "20"], answer: 1 },
  { prompt: "25 − 8 = ?", choices: ["17", "18", "13", "16"], answer: 0 },
  { prompt: "6 × 3 = ?", choices: ["12", "15", "18", "21"], answer: 2 },
  { prompt: "Opposite of big?", choices: ["tall", "small", "long", "wide"], answer: 1 },
  { prompt: "Opposite of hot?", choices: ["warm", "cold", "dry", "sunny"], answer: 1 },
  { prompt: "Rhymes with cat?", choices: ["dog", "cup", "hat", "bed"], answer: 2 },
];

export class EscapePuzzles {
  private remaining = [...questions];
  private current: Question;
  private version = 0;
  solved = 0;

  constructor() {
    for (let i = this.remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.remaining[i], this.remaining[j]] = [this.remaining[j], this.remaining[i]];
    }
    this.current = this.remaining.pop()!;
  }

  view() {
    return { id: this.version, prompt: this.current.prompt, choices: this.current.choices, solved: this.solved, total: 3 };
  }

  answer(id: unknown, choice: unknown): "wrong" | "next" | "escaped" | "invalid" {
    if (id !== this.version || !Number.isInteger(choice) || typeof choice !== "number" || choice < 0 || choice >= this.current.choices.length) return "invalid";
    if (choice !== this.current.answer) return "wrong";
    this.solved++;
    if (this.solved === 3) return "escaped";
    this.current = this.remaining.pop()!;
    this.version++;
    return "next";
  }
}
