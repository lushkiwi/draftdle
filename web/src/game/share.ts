import { MAX_GUESSES, type RoundState } from "./round";
import { answerOf } from "./draft";
import type { Puzzle } from "./types";

/** "🟥🟥🟩⬜⬜⬜⬜": one red per wrong guess, green for the win, white for unused guesses. */
export function emojiRow(p: Puzzle, s: RoundState): string {
  const answer = answerOf(p.game, p.step);
  const cells: string[] = s.guesses.map((g) => (g === answer ? "🟩" : "🟥"));
  while (cells.length < MAX_GUESSES) cells.push("⬜");
  return cells.join("");
}

/** The score part: "3/7" for a win on the third guess, "X/7" for a loss or give-up. */
export function scoreText(s: RoundState): string {
  return `${s.status === "won" ? s.guesses.length : "X"}/${MAX_GUESSES}`;
}

export function shareText(p: Puzzle, s: RoundState, url: string): string {
  let title: string;
  if (p.mode === "daily" && p.number !== undefined && p.number >= 1) title = `Draftdle #${p.number}`;
  else if (p.mode === "daily") title = "Draftdle preview";
  else title = "Draftdle Infinite";
  return [`${title} ${scoreText(s)}`, emojiRow(p, s), url].filter(Boolean).join("\n");
}
