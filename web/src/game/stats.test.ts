import { describe, expect, it } from "vitest";
import { dailyStats, type DailyRecord, updateStreak } from "./stats";

const rec = (status: DailyRecord["status"], n = 3): DailyRecord => ({
  number: 1, gameId: "g", step: 0, status, guesses: Array.from({ length: n }, (_, i) => `c${i}`),
});

describe("daily stats", () => {
  it("empty", () => {
    expect(dailyStats({}, "2026-12-01")).toEqual({
      played: 0, wins: 0, winPct: 0, currentStreak: 0, maxStreak: 0, distribution: [0, 0, 0, 0, 0, 0, 0],
    });
  });

  it("counts streaks over consecutive dates, including month ends", () => {
    const s = dailyStats(
      {
        "2026-11-26": rec("won", 1),
        "2026-11-27": rec("won", 2),
        "2026-11-28": rec("won", 2),
        "2026-11-29": rec("lost", 7),
        "2026-11-30": rec("won", 4),
        "2026-12-01": rec("won", 3),
      },
      "2026-12-01",
    );
    expect(s).toMatchObject({ played: 6, wins: 5, winPct: 83, currentStreak: 2, maxStreak: 3 });
    expect(s.distribution).toEqual([1, 2, 1, 1, 0, 0, 0]);
  });

  it("keeps the current streak alive until today is finished", () => {
    const records = { "2026-11-30": rec("won"), "2026-12-01": rec("playing", 2) };
    expect(dailyStats(records, "2026-12-01")).toMatchObject({ currentStreak: 1, played: 1 });
    expect(dailyStats({ "2026-11-30": rec("won") }, "2026-12-01").currentStreak).toBe(1);
  });

  it("a skipped day breaks the streak", () => {
    expect(dailyStats({ "2026-11-28": rec("won") }, "2026-12-01").currentStreak).toBe(0);
  });

  it("a loss today resets the current streak", () => {
    const s = dailyStats({ "2026-11-30": rec("won"), "2026-12-01": rec("lost") }, "2026-12-01");
    expect(s).toMatchObject({ currentStreak: 0, maxStreak: 1 });
  });
});

describe("infinite streak", () => {
  it("grows on wins, resets on loss, keeps best", () => {
    let s = { current: 0, best: 0 };
    s = updateStreak(s, true);
    s = updateStreak(s, true);
    expect(s).toEqual({ current: 2, best: 2 });
    s = updateStreak(s, false);
    expect(s).toEqual({ current: 0, best: 2 });
    s = updateStreak(s, true);
    expect(s).toEqual({ current: 1, best: 2 });
  });
});
