import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAMPIONS, fearlessGame } from "./fixtures";
import { giveUp, guess, newRound, type RoundState } from "./round";
import { roundEvents, track } from "./track";
import type { Puzzle } from "./types";

const known = new Set(CHAMPIONS.map((c) => c.id));
const infinite: Puzzle = { game: fearlessGame(), step: 17, mode: "infinite" }; // red picks Kai'Sa
const daily: Puzzle = { ...infinite, mode: "daily", number: 4, date: "2026-11-27" };

function after(p: Puzzle, s: RoundState, id: string): RoundState {
  const r = guess(p, s, id, known);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

describe("roundEvents", () => {
  it("starts on the first guess only", () => {
    const one = after(infinite, newRound(), "Rakan");
    expect(roundEvents(infinite, newRound(), one)).toEqual([
      { name: "draftdle_start", data: { mode: "infinite", league: infinite.game.league, kind: "pick" } },
    ]);
    expect(roundEvents(infinite, one, after(infinite, one, "Ezreal"))).toEqual([]);
  });

  it("starts and finishes at once when the first guess is right, with the daily number", () => {
    const won = after(daily, newRound(), "Kaisa");
    const events = roundEvents(daily, newRound(), won);
    expect(events.map((e) => e.name)).toEqual(["draftdle_start", "draftdle_finish"]);
    expect(events[1].data).toMatchObject({ mode: "daily", puzzle: 4, result: "won", guesses: 1 });
  });

  it("counts a dodge as its own result", () => {
    const one = after(infinite, newRound(), "Rakan");
    expect(roundEvents(infinite, one, giveUp(one))).toEqual([
      { name: "draftdle_finish", data: expect.objectContaining({ result: "dodged", guesses: 1 }) },
    ]);
  });

  it("does nothing for a round that is already over", () => {
    const won = after(infinite, newRound(), "Kaisa");
    expect(roundEvents(infinite, won, won)).toEqual([]);
  });
});

describe("track", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a no-op without the analytics script and never throws", () => {
    vi.stubGlobal("window", {});
    expect(() => track("x")).not.toThrow();
    vi.stubGlobal("window", { umami: { track: () => { throw new Error("blocked"); } } });
    expect(() => track("x")).not.toThrow();
  });

  it("passes events to the script when it loaded", () => {
    const spy = vi.fn();
    vi.stubGlobal("window", { umami: { track: spy } });
    track("draftdle_share", { mode: "daily" });
    expect(spy).toHaveBeenCalledWith("draftdle_share", { mode: "daily" });
  });
});
