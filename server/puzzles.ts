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
  { prompt: "Opposite of empty?", choices: ["full", "wide", "open", "thin"], answer: 0 },
  { prompt: "Opposite of noisy?", choices: ["busy", "quiet", "bright", "quick"], answer: 1 },
  { prompt: "Opposite of early?", choices: ["soon", "first", "late", "fast"], answer: 2 },
  { prompt: "Opposite of rough?", choices: ["hard", "heavy", "thick", "smooth"], answer: 3 },
  { prompt: "Opposite of shallow?", choices: ["deep", "wide", "wet", "long"], answer: 0 },
  { prompt: "Opposite of narrow?", choices: ["short", "wide", "small", "low"], answer: 1 },
  { prompt: "Rhymes with tree?", choices: ["try", "train", "bee", "star"], answer: 2 },
  { prompt: "Rhymes with boat?", choices: ["boot", "bat", "bite", "goat"], answer: 3 },
  { prompt: "Rhymes with light?", choices: ["night", "late", "leaf", "little"], answer: 0 },
  { prompt: "Rhymes with cake?", choices: ["cook", "snake", "cat", "kite"], answer: 1 },
  { prompt: "Rhymes with moon?", choices: ["man", "mouse", "spoon", "milk"], answer: 2 },
  { prompt: "Rhymes with chair?", choices: ["cheer", "car", "chin", "bear"], answer: 3 },
  { prompt: "Plural of child?", choices: ["children", "childs", "childes", "child"], answer: 0 },
  { prompt: "Plural of mouse?", choices: ["mouses", "mice", "mousen", "mouse"], answer: 1 },
  { prompt: "Plural of tooth?", choices: ["tooths", "toothes", "teeth", "tooth"], answer: 2 },
  { prompt: "Past tense of go?", choices: ["goed", "going", "goes", "went"], answer: 3 },
  { prompt: "Past tense of eat?", choices: ["ate", "eated", "eating", "eats"], answer: 0 },
  { prompt: "Which word means the same as glad?", choices: ["tired", "happy", "angry", "afraid"], answer: 1 },
  { prompt: "Which word means the same as tiny?", choices: ["huge", "tall", "small", "wide"], answer: 2 },
  { prompt: "Which word means the same as quick?", choices: ["quiet", "slow", "late", "fast"], answer: 3 },
  { prompt: "How many days are in a week?", choices: ["7", "5", "6", "8"], answer: 0 },
  { prompt: "How many months are in a year?", choices: ["10", "12", "7", "24"], answer: 1 },
  { prompt: "How many minutes are in an hour?", choices: ["30", "100", "60", "24"], answer: 2 },
  { prompt: "How many hours are in a day?", choices: ["12", "60", "20", "24"], answer: 3 },
  { prompt: "Which day comes after Tuesday?", choices: ["Wednesday", "Monday", "Friday", "Sunday"], answer: 0 },
  { prompt: "Which month comes after April?", choices: ["March", "May", "June", "August"], answer: 1 },
  { prompt: "Which season comes after spring?", choices: ["winter", "autumn", "summer", "spring"], answer: 2 },
  { prompt: "Half of 10?", choices: ["2", "4", "10", "5"], answer: 3 },
  { prompt: "A quarter of 12?", choices: ["3", "4", "6", "2"], answer: 0 },
  { prompt: "How many eggs are in a dozen?", choices: ["6", "12", "10", "20"], answer: 1 },
  { prompt: "Which number is even?", choices: ["7", "9", "12", "15"], answer: 2 },
  { prompt: "Which number is odd?", choices: ["4", "8", "10", "13"], answer: 3 },
  { prompt: "Next: 1, 3, 5, ?", choices: ["7", "6", "8", "9"], answer: 0 },
  { prompt: "Next: 4, 8, 12, ?", choices: ["14", "16", "18", "20"], answer: 1 },
  { prompt: "Next: 30, 25, 20, ?", choices: ["10", "12", "15", "18"], answer: 2 },
  { prompt: "Next: Z, Y, X, ?", choices: ["V", "U", "T", "W"], answer: 3 },
  { prompt: "Which planet do we live on?", choices: ["Earth", "Mars", "Venus", "Jupiter"], answer: 0 },
  { prompt: "Which is a star?", choices: ["the Moon", "the Sun", "Earth", "Mars"], answer: 1 },
  { prompt: "What do caterpillars become?", choices: ["beetles", "bees", "butterflies or moths", "spiders"], answer: 2 },
  { prompt: "How many legs does an insect have?", choices: ["4", "8", "10", "6"], answer: 3 },
  { prompt: "How many legs does a spider have?", choices: ["8", "6", "4", "10"], answer: 0 },
  { prompt: "Which animal is a mammal?", choices: ["shark", "dolphin", "trout", "octopus"], answer: 1 },
  { prompt: "Which part of a plant takes in water from soil?", choices: ["flower", "fruit", "roots", "seeds"], answer: 2 },
  { prompt: "What does water become when it freezes?", choices: ["steam", "sand", "air", "ice"], answer: 3 },
  { prompt: "Which material is usually transparent?", choices: ["glass", "wood", "brick", "cardboard"], answer: 0 },
  { prompt: "Which tool measures temperature?", choices: ["ruler", "thermometer", "clock", "scales"], answer: 1 },
  { prompt: "Which sense do we use with our ears?", choices: ["sight", "taste", "hearing", "smell"], answer: 2 },
  { prompt: "Which animal has feathers?", choices: ["rabbit", "lizard", "frog", "duck"], answer: 3 },
  { prompt: "What is a baby frog called?", choices: ["tadpole", "cub", "calf", "chick"], answer: 0 },
  { prompt: "Which animal makes honey?", choices: ["ant", "honeybee", "butterfly", "ladybird"], answer: 1 },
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
