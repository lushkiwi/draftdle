import { describe, expect, it } from "vitest";
import { deriveDaily, filterGames, planDaily, puzzleNumber, randomGameId, resolveStep, stepFromRoll } from "./puzzle";
import { fearlessGame } from "./fixtures";
import type { DailyFile, IndexFile } from "./types";
import { seededRng } from "./util";

const index: IndexFile = {
  generatedAt: "2026-11-24T22:00:00Z",
  dataThrough: "2026-11-14",
  leagues: ["LCK", "LEC", "Worlds"],
  years: [2025, 2026],
  games: [
    { id: "100-1", league: "LCK", year: 2025 },
    { id: "100-2", league: "LCK", year: 2025 },
    { id: "200-1", league: "LEC", year: 2026 },
    { id: "300-1", league: "Worlds", year: 2026 },
    { id: "300-2", league: "Worlds", year: 2026 },
  ],
};

const daily: DailyFile = {
  epoch: "2026-11-25",
  puzzles: [
    { number: 1, date: "2026-11-25", game: "300-1", step: 7 },
    { number: 2, date: "2026-11-26", game: "100-2", step: 3 },
  ],
};

describe("daily lookup", () => {
  it("numbers puzzles as days since epoch + 1", () => {
    expect(puzzleNumber("2026-11-25", "2026-11-25")).toBe(1);
    expect(puzzleNumber("2026-12-06", "2026-11-25")).toBe(12);
    expect(puzzleNumber("2027-03-01", "2026-11-25")).toBe(97); // across a year end
  });

  it("uses the schedule entry for the date", () => {
    expect(planDaily("2026-11-26", daily, index)).toMatchObject({
      number: 2, gameId: "100-2", step: 3, source: "schedule",
    });
  });

  it("derives a deterministic puzzle when the date has no entry", () => {
    const a = planDaily("2026-12-20", daily, index);
    const b = planDaily("2026-12-20", daily, { ...index, games: [...index.games].reverse() });
    expect(a).toMatchObject({ number: 26, step: null, source: "derived" });
    expect(b).toEqual(a); // file order doesn't matter
    expect(index.games.map((g) => g.id)).toContain(a!.gameId);
  });

  it("varies the derived game across dates", () => {
    const ids = new Set(
      Array.from({ length: 30 }, (_, i) => deriveDaily(`2027-01-${String(i + 1).padStart(2, "0")}`, index.games)!.gameId),
    );
    expect(ids.size).toBeGreaterThan(1);
  });

  it("works without daily.json", () => {
    expect(planDaily("2026-11-25", null, index)).toMatchObject({ number: 1, source: "derived" });
  });

  it("derived steps never land on a missed ban", () => {
    const g = fearlessGame();
    for (let i = 0; i < 200; i++) {
      const step = stepFromRoll(g, i / 200);
      expect(g.actions[step].champion).not.toBeNull();
    }
    expect(stepFromRoll(g, 0.999999)).toBe(19);
  });

  it("falls back from a bad scheduled step", () => {
    const g = fearlessGame();
    expect(resolveStep(g, { step: 7, stepRoll: 0 })).toBe(7);
    expect(resolveStep(g, { step: 3, stepRoll: 0 })).toBe(0); // missed ban
    expect(resolveStep(g, { step: 42, stepRoll: 0 })).toBe(0);
  });
});

describe("infinite", () => {
  it("filters by league and year; empty means all", () => {
    expect(filterGames(index.games, { leagues: [], years: [] })).toHaveLength(5);
    expect(filterGames(index.games, { leagues: ["LCK", "LEC"], years: [2026] }).map((g) => g.id)).toEqual(["200-1"]);
  });

  it("picks from the filtered pool, avoiding the last game", () => {
    const rng = seededRng(1);
    for (let i = 0; i < 20; i++) {
      const id = randomGameId(index.games, { leagues: ["Worlds"], years: [] }, rng, "300-1");
      expect(id).toBe("300-2");
    }
    expect(randomGameId(index.games, { leagues: ["LPL"], years: [] })).toBeNull();
  });
});
