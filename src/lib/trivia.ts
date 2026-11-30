export const TRIVIA_LEVELS = [
  { difficulty: 1, name: "ARMY in training", desc: "Warm-up facts every ARMY knows.", pts: 10 },
  { difficulty: 2, name: "Purple Ocean", desc: "Eras, debut details and fandom lore.", pts: 20 },
  { difficulty: 3, name: "Golden ARMY", desc: "Deep cuts on albums and history.", pts: 30 },
] as const;

export function levelName(difficulty: number) {
  return TRIVIA_LEVELS.find((l) => l.difficulty === difficulty)?.name ?? `Level ${difficulty}`;
}

export const SECONDS_PER_QUESTION = 15;

export type AttemptView = {
  id: string;
  difficulty: number;
  scored: boolean;
  finished: boolean;
  /** Left unfinished on an earlier day: no Stardust, not on the chart. */
  abandoned?: boolean;
  index: number;
  score: number;
  correct: number;
  stardust: number;
  history: boolean[];
  question: {
    text: string;
    options: string[];
    image_path: string | null;
    image_alt: string;
    time_left: number;
  } | null;
  result: {
    picked: number | null;
    is_correct: boolean;
    points: number;
    answer_index: number;
    explanation: string;
  } | null;
  streak?: number;
};

export type BoardRow = {
  rank: number;
  move: number | null;
  nickname: string;
  level: number;
  avatar_path: string | null;
  points: number;
  me: boolean;
};

export type TriviaToday = {
  day: string;
  streak: number;
  played_today: { difficulty: number; scored: boolean; finished: boolean; score: number; correct: number; stardust: number }[];
  paused: boolean;
  available: number[] | null;
  active: AttemptView | null;
  board: BoardRow[];
};

export type Question = {
  id: string;
  difficulty: number;
  category_id: string | null;
  text: string;
  options: string[];
  answer_index: number;
  explanation: string;
  image_path: string | null;
  image_alt: string;
  status: "draft" | "published" | "archived";
};
