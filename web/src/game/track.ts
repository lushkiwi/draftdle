// Anonymous usage counts through the site's Umami script (cookieless). The script is loaded by
// index.html only on lolpredictor.pro and is often blocked, so every call here is optional.

import { currentAction } from "./draft";
import type { RoundState } from "./round";
import type { Puzzle } from "./types";

export type EventData = Record<string, string | number | boolean>;
export interface TrackEvent {
  name: string;
  data: EventData;
}

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => unknown };
  }
}

export function track(name: string, data: EventData = {}): void {
  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the game.
  }
}

function about(p: Puzzle): EventData {
  const data: EventData = {
    mode: p.mode,
    league: p.game.league,
    kind: currentAction(p.game, p.step).type,
  };
  if (p.mode === "daily" && p.number) data.puzzle = p.number;
  return data;
}

/**
 * The events a round change produces: a start on the first guess, a finish when the round ends
 * (won, lost, or dodged). A round resumed after a reload already has guesses, so it doesn't
 * start again.
 */
export function roundEvents(p: Puzzle, prev: RoundState, next: RoundState): TrackEvent[] {
  const events: TrackEvent[] = [];
  if (prev.guesses.length === 0 && next.guesses.length > 0) {
    events.push({ name: "draftdle_start", data: about(p) });
  }
  if (prev.status === "playing" && next.status !== "playing") {
    const result = next.gaveUp ? "dodged" : next.status;
    events.push({ name: "draftdle_finish", data: { ...about(p), result, guesses: next.guesses.length } });
  }
  return events;
}

export function trackRound(p: Puzzle, prev: RoundState, next: RoundState): void {
  for (const e of roundEvents(p, prev, next)) track(e.name, e.data);
}
