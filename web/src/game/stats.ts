import { MAX_GUESSES, type RoundStatus } from "./round";
import { addDays } from "./util";

/** What's saved per daily date. */
export interface DailyRecord {
  number: number;
  gameId: string;
  step: number;
  guesses: string[];
  status: RoundStatus;
}

export type DailyRecords = Record<string, DailyRecord>;

export interface DailyStats {
  played: number;
  wins: number;
  winPct: number;
  currentStreak: number;
  maxStreak: number;
  /** distribution[i] = wins on guess i + 1. */
  distribution: number[];
}

/**
 * Stats over finished daily rounds. A streak is a run of consecutive dates won; the current
 * streak counts back from today, or from yesterday if today isn't finished yet.
 */
export function dailyStats(records: DailyRecords, today: string): DailyStats {
  const finished = Object.entries(records).filter(([, r]) => r.status !== "playing");
  const won = new Set(finished.filter(([, r]) => r.status === "won").map(([d]) => d));
  const distribution = Array.from({ length: MAX_GUESSES }, () => 0);
  for (const [, r] of finished) {
    if (r.status === "won" && r.guesses.length >= 1 && r.guesses.length <= MAX_GUESSES) {
      distribution[r.guesses.length - 1]++;
    }
  }

  let maxStreak = 0;
  for (const d of [...won].sort()) {
    if (won.has(addDays(d, -1))) continue; // not the start of a run
    let len = 0;
    while (won.has(addDays(d, len))) len++;
    maxStreak = Math.max(maxStreak, len);
  }

  let cursor = records[today]?.status === "playing" || !records[today] ? addDays(today, -1) : today;
  let currentStreak = 0;
  while (won.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  const played = finished.length;
  return {
    played,
    wins: won.size,
    winPct: played ? Math.round((won.size / played) * 100) : 0,
    currentStreak,
    maxStreak,
    distribution,
  };
}

export interface Streak {
  current: number;
  best: number;
}

/** Infinite mode: a win extends the streak, a loss or give-up resets it. */
export function updateStreak(s: Streak, won: boolean): Streak {
  const current = won ? s.current + 1 : 0;
  return { current, best: Math.max(s.best, current) };
}
