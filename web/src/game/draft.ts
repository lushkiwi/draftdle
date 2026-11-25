import type { Action, ActionType, Game, Side } from "./types";

export type SlotState = "done" | "current" | "empty";

export interface Slot {
  /** Index of this action in `game.actions`. */
  step: number;
  type: ActionType;
  side: Side;
  /** The champion, only when the slot is visible (done). `null` with state "done" = missed ban. */
  champion: string | null;
  state: SlotState;
  /** True for the action being guessed (stays true after the round, to mark the answer). */
  isAnswer: boolean;
}

export interface SideBoard {
  bans: Slot[];
  picks: Slot[];
}

/**
 * Each side's ban and pick slots, in the order that side made them. Actions before `step` are
 * shown; `step` itself is "current" (unless `revealAll`); later ones are empty.
 */
export function sideBoard(game: Game, side: Side, step: number, revealAll = false): SideBoard {
  const bans: Slot[] = [];
  const picks: Slot[] = [];
  game.actions.forEach((a, i) => {
    if (a.side !== side) return;
    const visible = revealAll || i < step;
    const slot: Slot = {
      step: i,
      type: a.type,
      side,
      champion: visible ? a.champion : null,
      state: visible ? "done" : i === step ? "current" : "empty",
      isAnswer: i === step,
    };
    (a.type === "ban" ? bans : picks).push(slot);
  });
  return { bans, picks };
}

export function currentAction(game: Game, step: number): Action {
  return game.actions[step];
}

/** Champions banned or picked before `step` (missed bans excluded). */
export function usedBefore(game: Game, step: number): Set<string> {
  const used = new Set<string>();
  game.actions.slice(0, step).forEach((a) => {
    if (a.champion) used.add(a.champion);
  });
  return used;
}

/** Steps that can be a puzzle: every action with a champion. */
export function playableSteps(game: Game): number[] {
  return game.actions.flatMap((a, i) => (a.champion ? [i] : []));
}

export function answerOf(game: Game, step: number): string {
  const c = game.actions[step]?.champion;
  if (!c) throw new Error(`Step ${step} of ${game.id} has no champion`);
  return c;
}

export function otherSide(side: Side): Side {
  return side === "blue" ? "red" : "blue";
}

/** "GEN is picking" / "T1 is banning". */
export function actingLine(game: Game, step: number): string {
  const a = currentAction(game, step);
  return `${game[a.side].short} is ${a.type === "ban" ? "banning" : "picking"}`;
}

/** "Ban phase 1" … "Pick phase 2" for a step in the standard 20-action draft. */
export function phaseOf(step: number): string {
  if (step < 6) return "Ban phase 1";
  if (step < 12) return "Pick phase 1";
  if (step < 16) return "Ban phase 2";
  return "Pick phase 2";
}
