import { describe, expect, it } from "vitest";
import { CHAMPIONS, fearlessGame } from "./fixtures";
import { exactChampion, giveUp, guess, MAX_GUESSES, newRound, revealedHints, type RoundState, searchChampions, unavailableReason } from "./round";
import { actingLine, sideBoard, usedBefore } from "./draft";
import type { Puzzle } from "./types";

const known = new Set(CHAMPIONS.map((c) => c.id));
const puzzle = (step: number, game = fearlessGame()): Puzzle => ({ game, step, mode: "infinite" });

function play(p: Puzzle, ids: string[]): RoundState {
  let s = newRound();
  for (const id of ids) {
    const r = guess(p, s, id, known);
    if (!r.ok) throw new Error(`${id}: ${r.reason}`);
    s = r.state;
  }
  return s;
}

describe("guess validation", () => {
  const p = puzzle(17); // red picks Kai'Sa

  it("rejects champions banned or picked before the step", () => {
    expect(guess(p, newRound(), "Vi", known)).toEqual({ ok: false, reason: "used" });
    expect(guess(p, newRound(), "Jinx", known)).toEqual({ ok: false, reason: "used" }); // step 16
  });

  it("allows champions used later in the draft", () => {
    expect(guess(p, newRound(), "Rakan", known)).toMatchObject({ ok: true, correct: false });
  });

  it("rejects duplicate guesses", () => {
    const s = play(p, ["Rakan"]);
    expect(guess(p, s, "Rakan", known)).toEqual({ ok: false, reason: "guessed" });
  });

  it("rejects unknown ids and guesses after the round ends", () => {
    expect(guess(p, newRound(), "NotAChamp", known)).toEqual({ ok: false, reason: "unknown" });
    const won = play(p, ["Kaisa"]);
    expect(won.status).toBe("won");
    expect(guess(p, won, "Rakan", known)).toEqual({ ok: false, reason: "over" });
  });

  it("each wrong guess reveals one hint; the 7th loses", () => {
    // The 3rd guess can still be a burned champion; after it the Fearless hint disables them.
    const wrong = ["Rakan", "Rell", "Nautilus", "MonkeyKing", "RekSai", "Gnar", "Poppy"];
    let s = newRound();
    wrong.forEach((id, i) => {
      const r = guess(p, s, id, known);
      expect(r.ok).toBe(true);
      if (r.ok) s = r.state;
      if (i < MAX_GUESSES - 1) {
        expect(s.status).toBe("playing");
        expect(revealedHints(p, s)).toBe(Math.min(6, i + 1));
      }
    });
    expect(s.status).toBe("lost");
    expect(revealedHints(p, s)).toBe(6);
  });

  it("win on third guess", () => {
    const s = play(p, ["Rakan", "Ezreal", "Kaisa"]);
    expect(s).toMatchObject({ status: "won", guesses: ["Rakan", "Ezreal", "Kaisa"] });
  });

  it("give up ends the round as lost", () => {
    expect(giveUp(play(p, ["Rakan"]))).toMatchObject({ status: "lost", gaveUp: true });
  });
});

describe("Fearless disable rule", () => {
  it("before the Fearless hint, burned champions are allowed and count as wrong", () => {
    const p = puzzle(17);
    const s = play(p, ["Rakan"]); // 1 hint shown (event)
    expect(unavailableReason(p, s, "Ezreal")).toBeNull();
    expect(guess(p, s, "Ezreal", known)).toMatchObject({ ok: true, correct: false });
  });

  it("once the Fearless hint shows, burned champions are disabled on pick steps", () => {
    const p = puzzle(17);
    const s = play(p, ["Rakan", "Rell", "MonkeyKing"]); // 3 hints
    expect(revealedHints(p, s)).toBe(3);
    expect(unavailableReason(p, s, "Ezreal")).toBe("fearless");
    expect(guess(p, s, "Nautilus", known)).toEqual({ ok: false, reason: "fearless" });
  });

  it("does not apply on ban steps", () => {
    const p = puzzle(13); // red bans Taliyah
    const s = play(p, ["Rakan", "Rell", "MonkeyKing"]);
    expect(revealedHints(p, s)).toBe(3);
    expect(unavailableReason(p, s, "Ezreal")).toBeNull();
  });

  it("uses the acting side's list under soft Fearless", () => {
    const g = fearlessGame({ fearless: "soft", unavailable: { blue: ["Aatrox"], red: ["Ezreal"] } });
    const p = puzzle(17, g); // red
    const s = play(p, ["Rakan", "Rell", "MonkeyKing"]);
    expect(unavailableReason(p, s, "Ezreal")).toBe("fearless");
    expect(unavailableReason(p, s, "Aatrox")).toBeNull();
  });
});

describe("search", () => {
  const names = (q: string) => searchChampions(CHAMPIONS, q).map((c) => c.id);
  it("ignores case, spaces and punctuation", () => {
    expect(names("ksante")[0]).toBe("KSante");
    expect(names("kai sa")[0]).toBe("Kaisa");
    expect(names("nunu")[0]).toBe("Nunu");
    expect(names("LEE-SIN")[0]).toBe("LeeSin");
    expect(names("monkeyking")[0]).toBe("MonkeyKing");
    expect(names("zhao")).toContain("XinZhao");
  });
  it("exact match by name or id", () => {
    expect(exactChampion(CHAMPIONS, "k'sante")?.id).toBe("KSante");
    expect(exactChampion(CHAMPIONS, "wukong")?.id).toBe("MonkeyKing");
    expect(exactChampion(CHAMPIONS, "kai")).toBeUndefined();
  });
});

describe("draft board", () => {
  const g = fearlessGame();
  it("fills each side in its own order, up to the step", () => {
    const red = sideBoard(g, "red", 9);
    expect(red.bans.map((s) => s.champion)).toEqual(["Vi", "Varus", "Xayah", null, null]);
    expect(red.picks.map((s) => s.state)).toEqual(["done", "current", "empty", "empty", "empty"]);
    const blue = sideBoard(g, "blue", 9);
    expect(blue.bans[1]).toMatchObject({ state: "done", champion: null }); // missed ban
    expect(blue.picks.map((s) => s.champion)).toEqual(["Renekton", "Sejuani", null, null, null]);
  });
  it("reveals everything at the end", () => {
    const red = sideBoard(g, "red", 9, true);
    expect(red.picks.map((s) => s.champion)).toEqual(["KSante", "LeeSin", "Azir", "Kaisa", "Rakan"]);
    expect(red.picks[1].isAnswer).toBe(true);
  });
  it("uses the acting side, which may be red first", () => {
    expect(actingLine(g, 0)).toBe("T1 is banning");
    expect(actingLine(g, 7)).toBe("GEN is picking");
  });
  it("collects used champions without missed bans", () => {
    expect([...usedBefore(g, 6)]).toEqual(["Vi", "Zeri", "Varus", "Xayah", "Ahri"]);
  });
});
