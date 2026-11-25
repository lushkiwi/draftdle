import { describe, expect, it } from "vitest";
import { fearlessGame } from "./fixtures";
import { emojiRow, shareText } from "./share";
import type { Puzzle } from "./types";
import type { RoundState } from "./round";

const daily: Puzzle = { game: fearlessGame(), step: 17, mode: "daily", number: 12, date: "2026-12-06" };
const won: RoundState = { guesses: ["Rakan", "Ezreal", "Kaisa"], status: "won", gaveUp: false };
const lost: RoundState = { guesses: ["Rakan", "Ezreal", "Zac", "Vi", "Rell", "Aatrox", "Nautilus"], status: "lost", gaveUp: false };

describe("share text", () => {
  it("daily win", () => {
    expect(shareText(daily, won, "https://draftdle.test/")).toBe(
      "Draftdle #12 3/7\n🟥🟥🟩⬜⬜⬜⬜\nhttps://draftdle.test/",
    );
  });

  it("daily loss", () => {
    expect(shareText(daily, lost, "https://draftdle.test/")).toBe(
      "Draftdle #12 X/7\n🟥🟥🟥🟥🟥🟥🟥\nhttps://draftdle.test/",
    );
  });

  it("first-guess win", () => {
    expect(emojiRow(daily, { guesses: ["Kaisa"], status: "won", gaveUp: false })).toBe("🟩⬜⬜⬜⬜⬜⬜");
  });

  it("infinite has no puzzle number", () => {
    const text = shareText({ ...daily, mode: "infinite", number: undefined }, won, "https://draftdle.test/");
    expect(text.split("\n")[0]).toBe("Draftdle Infinite 3/7");
    expect(text).not.toMatch(/#/);
  });

  it("infinite give-up", () => {
    const s: RoundState = { guesses: ["Rakan"], status: "lost", gaveUp: true };
    expect(shareText({ ...daily, mode: "infinite" }, s, "u")).toBe("Draftdle Infinite X/7\n🟥⬜⬜⬜⬜⬜⬜\nu");
  });
});
