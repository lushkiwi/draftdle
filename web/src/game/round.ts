import { answerOf, currentAction, usedBefore } from "./draft";
import { HINTS, isHintRevealed } from "./hints";
import type { Champion, Puzzle } from "./types";
import { normalize } from "./util";

export const MAX_GUESSES = 7;

export type RoundStatus = "playing" | "won" | "lost";

export interface RoundState {
  /** Champion ids guessed, in order. The last one is the answer when won. */
  guesses: string[];
  status: RoundStatus;
  gaveUp: boolean;
}

export const newRound = (): RoundState => ({ guesses: [], status: "playing", gaveUp: false });

export function wrongGuesses(p: Puzzle, s: RoundState): string[] {
  const answer = answerOf(p.game, p.step);
  return s.guesses.filter((g) => g !== answer);
}

/** Number of hints unlocked: one per wrong guess; every hint once the round is over. */
export function revealedHints(p: Puzzle, s: RoundState): number {
  if (s.status !== "playing") return HINTS.length;
  return Math.min(HINTS.length, wrongGuesses(p, s).length);
}

export type Unavailable = "used" | "fearless" | "guessed";

/**
 * Why a champion can't be guessed right now, or null if it can.
 * - "used": banned or picked earlier in this draft.
 * - "fearless": burned for the acting side, once the Fearless hint is showing, on pick steps.
 * - "guessed": already guessed this round.
 */
export function unavailableReason(p: Puzzle, s: RoundState, championId: string): Unavailable | null {
  if (usedBefore(p.game, p.step).has(championId)) return "used";
  if (s.guesses.includes(championId)) return "guessed";
  const action = currentAction(p.game, p.step);
  if (
    action.type === "pick" &&
    isHintRevealed("fearless", revealedHints(p, s)) &&
    (p.game.unavailable?.[action.side] ?? []).includes(championId)
  ) {
    return "fearless";
  }
  return null;
}

export const UNAVAILABLE_LABEL: Record<Unavailable, string> = {
  used: "Already in the draft",
  fearless: "Burned by Fearless",
  guessed: "Already guessed",
};

export type GuessResult =
  | { ok: true; state: RoundState; correct: boolean }
  | { ok: false; reason: Unavailable | "unknown" | "over" };

/** Apply a guess. Invalid guesses leave the state unchanged and return a reason. */
export function guess(
  p: Puzzle,
  s: RoundState,
  championId: string,
  known: Set<string>,
): GuessResult {
  if (s.status !== "playing") return { ok: false, reason: "over" };
  if (!known.has(championId)) return { ok: false, reason: "unknown" };
  const reason = unavailableReason(p, s, championId);
  if (reason) return { ok: false, reason };
  const correct = championId === answerOf(p.game, p.step);
  const guesses = [...s.guesses, championId];
  const wrong = guesses.filter((g) => g !== answerOf(p.game, p.step)).length;
  const status: RoundStatus = correct ? "won" : wrong >= MAX_GUESSES ? "lost" : "playing";
  return { ok: true, correct, state: { ...s, guesses, status } };
}

export function giveUp(s: RoundState): RoundState {
  return s.status === "playing" ? { ...s, status: "lost", gaveUp: true } : s;
}

/** Champions matching `query`, best matches first. Matching ignores case, spaces and punctuation. */
export function searchChampions(champions: Champion[], query: string): Champion[] {
  const q = normalize(query);
  if (!q) return [...champions].sort((a, b) => a.name.localeCompare(b.name));
  const scored: { c: Champion; score: number }[] = [];
  for (const c of champions) {
    const name = normalize(c.name);
    const id = normalize(c.id);
    let score = -1;
    if (name === q || id === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (id.startsWith(q)) score = 2;
    else if (c.name.split(/[\s'&.]+/).some((w) => normalize(w).startsWith(q))) score = 3;
    else if (name.includes(q) || id.includes(q)) score = 4;
    if (score >= 0) scored.push({ c, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.c.name.localeCompare(b.c.name))
    .map((x) => x.c);
}

/** The champion a typed string unambiguously names, if any. */
export function exactChampion(champions: Champion[], query: string): Champion | undefined {
  const q = normalize(query);
  return champions.find((c) => normalize(c.name) === q || normalize(c.id) === q);
}
