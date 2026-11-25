// Shapes of the files in public/data. See docs/DATA.md, which is the contract.

export type Side = "blue" | "red";
export type Role = "top" | "jungle" | "mid" | "bot" | "support";
export type ActionType = "ban" | "pick";
export type FearlessMode = "hard" | "soft" | "none";

export interface Champion {
  id: string;
  name: string;
  tags: string[];
  role: Role | null;
  icon: string;
}

export interface ChampionsFile {
  version: string;
  champions: Champion[];
}

export interface IndexGame {
  id: string;
  league: string;
  year: number;
}

export interface IndexFile {
  generatedAt: string;
  dataThrough: string;
  leagues: string[];
  years: number[];
  games: IndexGame[];
}

export interface DailyPuzzle {
  number: number;
  date: string;
  game: string;
  step: number;
}

export interface DailyFile {
  epoch: string;
  puzzles: DailyPuzzle[];
}

export interface Player {
  name: string;
  role: Role;
  champion: string | null;
}

export interface Team {
  id: string;
  name: string;
  short: string;
  logo: string | null;
  color: string | null;
  players: Player[];
}

export interface Action {
  type: ActionType;
  side: Side;
  champion: string | null;
}

export interface Game {
  id: string;
  seriesId: string;
  gameNumber: number;
  riotGameId?: string | null;
  league: string;
  event: string;
  stage: string | null;
  date: string;
  patch: string | null;
  format: "Bo1" | "Bo3" | "Bo5" | string;
  fearless: FearlessMode;
  scoreBefore: { blue: number; red: number };
  winner: Side | null;
  blue: Team;
  red: Team;
  actions: Action[];
  unavailable: { blue: string[]; red: string[] };
  patchPresence: Record<string, number>;
}

/** One round: a game paused just before `step`. */
export interface Puzzle {
  game: Game;
  step: number;
  mode: "daily" | "infinite";
  /** Daily only: puzzle number (days since epoch + 1). */
  number?: number;
  /** Daily only: the local date this puzzle belongs to. */
  date?: string;
}
