import { playableSteps } from "./draft";
import type { DailyFile, Game, IndexFile, IndexGame } from "./types";
import { daysBetween, pickIndex, type Rng, seededRng } from "./util";

/** Used when daily.json is missing, so puzzle numbers still line up with the published schedule. */
export const DEFAULT_EPOCH = "2026-11-25";

export function puzzleNumber(date: string, epoch: string): number {
  return daysBetween(epoch, date) + 1;
}

/** Where today's game comes from before the game file is loaded. */
export interface DailyPlan {
  date: string;
  number: number;
  gameId: string;
  /** The scheduled step, or null when it must be derived from `stepRoll` once the game loads. */
  step: number | null;
  /** Deterministic roll in [0, 1) used to choose the step when there's no schedule entry. */
  stepRoll: number;
  source: "schedule" | "derived";
}

/**
 * Deterministic fallback for a date with no schedule entry: a seeded RNG over the index's games
 * (sorted by id so file order doesn't matter), then a roll for the step.
 */
export function deriveDaily(date: string, games: IndexGame[]): { gameId: string; stepRoll: number } | null {
  if (!games.length) return null;
  const ids = games.map((g) => g.id).sort();
  const rng = seededRng(`draftdle:${date}`);
  const gameId = ids[pickIndex(ids.length, rng())];
  return { gameId, stepRoll: rng() };
}

export function planDaily(date: string, daily: DailyFile | null, index: IndexFile): DailyPlan | null {
  const epoch = daily?.epoch ?? DEFAULT_EPOCH;
  const number = puzzleNumber(date, epoch);
  const derived = deriveDaily(date, index.games);
  const entry = daily?.puzzles.find((p) => p.date === date);
  if (entry) {
    return {
      date,
      number,
      gameId: entry.game,
      step: entry.step,
      stepRoll: derived?.stepRoll ?? 0,
      source: "schedule",
    };
  }
  if (!derived) return null;
  return { date, number, gameId: derived.gameId, step: null, stepRoll: derived.stepRoll, source: "derived" };
}

/** A random action whose champion isn't null, chosen by `roll` in [0, 1). */
export function stepFromRoll(game: Game, roll: number): number {
  const steps = playableSteps(game);
  if (!steps.length) throw new Error(`Game ${game.id} has no playable steps`);
  return steps[pickIndex(steps.length, roll)];
}

/** The scheduled step if it is usable, otherwise one derived from the plan's roll. */
export function resolveStep(game: Game, plan: Pick<DailyPlan, "step" | "stepRoll">): number {
  const s = plan.step;
  if (s !== null && Number.isInteger(s) && game.actions[s]?.champion) return s;
  return stepFromRoll(game, plan.stepRoll);
}

export interface Filters {
  leagues: string[];
  years: number[];
}

/** Games matching the filters. An empty list for a filter means "all". */
export function filterGames(games: IndexGame[], f: Filters): IndexGame[] {
  return games.filter(
    (g) =>
      (f.leagues.length === 0 || f.leagues.includes(g.league)) &&
      (f.years.length === 0 || f.years.includes(g.year)),
  );
}

export function randomGameId(games: IndexGame[], f: Filters, rng: Rng = Math.random, exclude?: string): string | null {
  let pool = filterGames(games, f);
  if (exclude && pool.length > 1) pool = pool.filter((g) => g.id !== exclude);
  if (!pool.length) return null;
  return pool[pickIndex(pool.length, rng())].id;
}
