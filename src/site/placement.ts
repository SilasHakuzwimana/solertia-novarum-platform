export interface Question {
  stage: "basics" | "core" | "advanced";
  prompt: string;
  code?: string;
  options: string[];
  answer: number;
  why: string;
}

export const QUESTIONS: Question[] = [
  {
    stage: "basics",
    prompt: "What does this print?",
    code: "int x = 7 / 2;\nSystem.out.println(x);",
    options: ["3.5", "3", "4"],
    answer: 1,
    why: "Dividing two whole numbers in Java drops the decimal part.",
  },
  {
    stage: "basics",
    prompt: "How many times does this loop run?",
    code: "for (int i = 0; i < 5; i++) {\n    System.out.println(i);\n}",
    options: ["4", "5", "6"],
    answer: 1,
    why: "It runs for i = 0, 1, 2, 3 and 4.",
  },
  {
    stage: "basics",
    prompt: "Which one checks that two Strings contain the same text?",
    options: ["a == b", "a = b", "a.equals(b)"],
    answer: 2,
    why: "== asks whether they are the same object. equals() compares the text.",
  },
  {
    stage: "core",
    prompt: "Dog extends Animal and overrides speak(). Which version runs?",
    code: "Animal a = new Dog();\na.speak();",
    options: ["The one in Animal", "The one in Dog", "It does not compile"],
    answer: 1,
    why: "Java picks the method from the actual object, which is a Dog.",
  },
  {
    stage: "core",
    prompt: "Which collection refuses duplicate values?",
    options: ["List", "Set", "Queue"],
    answer: 1,
    why: "A Set holds each value at most once.",
  },
  {
    stage: "core",
    prompt: "A method throws a checked exception that is neither caught nor declared. What happens?",
    options: [
      "The code does not compile",
      "The program crashes when it starts",
      "Java ignores the exception",
    ],
    answer: 0,
    why: "The compiler makes you catch checked exceptions or declare them with throws.",
  },
  {
    stage: "advanced",
    prompt: "What happens when this line runs?",
    code: "names.stream().filter(n -> check(n));",
    options: [
      "check() runs for every name",
      "check() never runs",
      "check() runs until the first match",
    ],
    answer: 1,
    why: "Streams are lazy. Without a final step such as toList(), nothing runs.",
  },
  {
    stage: "advanced",
    prompt: "Two threads each add 1 to the same plain int 1,000 times. What can the total be?",
    options: ["Always 2,000", "2,000 or less", "Always 1,000"],
    answer: 1,
    why: "Both threads can read the same value and overwrite each other, so additions can be lost.",
  },
  {
    stage: "advanced",
    prompt: "By default, how many instances of a Spring bean does the application context create?",
    options: ["One shared instance", "One per request", "One per injection"],
    answer: 0,
    why: "The default scope is singleton: one instance for each bean in the context.",
  },
];

export const LEVELS = {
  Foundation: "Start with the basics and build good habits from the first line of code.",
  Intermediate: "You know the basics. Object-oriented design, collections and databases come next.",
  Advanced: "You have a solid core. You are ready for Spring Boot, concurrency and deployment.",
} as const;
export type Level = keyof typeof LEVELS;

export function suggestLevel(answers: number[]): Level {
  const score = (stage: Question["stage"]) =>
    QUESTIONS.filter((q, i) => q.stage === stage && answers[i] === q.answer).length;
  if (score("basics") < 2) return "Foundation";
  return score("core") < 2 ? "Intermediate" : "Advanced";
}
