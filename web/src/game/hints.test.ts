import { describe, expect, it } from "vitest";
import { buildHints, HINTS } from "./hints";
import { CHAMPIONS, fearlessGame } from "./fixtures";
import type { Game, Puzzle } from "./types";

const puzzle = (step: number, game: Game = fearlessGame()): Puzzle => ({ game, step, mode: "infinite" });
const byId = (p: Puzzle) => Object.fromEntries(buildHints(p, CHAMPIONS).map((h) => [h.id, h]));

describe("hint order", () => {
  it("is event, series, fearless, rosters, role, meta", () => {
    expect(HINTS.map((h) => h.id)).toEqual(["event", "series", "fearless", "rosters", "role", "meta"]);
    expect(buildHints(puzzle(17), CHAMPIONS).map((h) => h.id)).toEqual(HINTS.map((h) => h.id));
  });
});

describe("pick step (red Kai'Sa, step 17)", () => {
  const h = byId(puzzle(17));

  it("event: event, stage and date", () => {
    expect(h.event).toMatchObject({ text: "Worlds 2026 · Knockouts · 14 Nov 2026" });
  });

  it("series: patch, game number, score going in", () => {
    expect(h.series).toMatchObject({ text: "Patch 16.20 · Game 3 of a Bo5 · GEN leads 2–0" });
  });

  it("fearless: acting side's burned champions with the mode", () => {
    expect(h.fearless).toMatchObject({ mode: "hard", champions: ["Ezreal", "Nautilus", "Aatrox"] });
    if (h.fearless.id === "fearless") expect(h.fearless.text).toMatch(/Hard Fearless.*Unavailable to T1/);
  });

  it("rosters: names and roles only, no champions", () => {
    expect(h.rosters.id).toBe("rosters");
    if (h.rosters.id !== "rosters") return;
    expect(h.rosters.teams[1].players[3]).toEqual({ name: "Gumayusi", role: "bot" });
    expect(JSON.stringify(h.rosters)).not.toMatch(/Kaisa|Azir|champion/);
  });

  it("role: the player and role who ends up on the pick", () => {
    expect(h.role).toMatchObject({ text: "Picked for Gumayusi · Bot" });
  });

  it("meta: classes and patch presence", () => {
    expect(h.meta).toMatchObject({
      tags: ["Marksman", "Mage"],
      text: "Marksman · Mage. Picked or banned in 73% of games on patch 16.20",
    });
  });
});

describe("ban step", () => {
  it("role: usual role of the banned champion", () => {
    expect(byId(puzzle(0)).role).toMatchObject({ text: "Usually played Jungle" }); // Vi
  });

  it("role: champion never picked in pro play", () => {
    expect(byId(puzzle(12)).role).toMatchObject({ text: "Rarely picked in pro play" }); // Nunu
  });

  it("meta leaves out the presence sentence when missing", () => {
    const h = byId(puzzle(13)); // Taliyah: not in patchPresence
    expect(h.meta).toMatchObject({ text: "Mage", presence: null });
  });

  it("fearless uses the acting side (blue at step 12)", () => {
    const g = fearlessGame({ fearless: "soft", unavailable: { blue: ["Aatrox"], red: ["Ezreal"] } });
    const h = byId(puzzle(12, g));
    expect(h.fearless).toMatchObject({ mode: "soft", champions: ["Aatrox"] });
    if (h.fearless.id === "fearless") expect(h.fearless.text).toMatch(/Soft Fearless.*Unavailable to GEN/);
  });
});

describe("hint variants", () => {
  it("not Fearless", () => {
    const h = byId(puzzle(17, fearlessGame({ fearless: "none", unavailable: { blue: [], red: [] } })));
    expect(h.fearless).toMatchObject({ mode: "none", champions: [] });
    if (h.fearless.id === "fearless") expect(h.fearless.text).toMatch(/Not a Fearless series/);
  });

  it("Fearless game 1: nothing burned yet", () => {
    const h = byId(puzzle(17, fearlessGame({ gameNumber: 1, scoreBefore: { blue: 0, red: 0 }, unavailable: { blue: [], red: [] } })));
    expect(h.fearless).toMatchObject({ champions: [] });
    if (h.fearless.id === "fearless") expect(h.fearless.text).toMatch(/nothing is burned yet/);
    expect(h.series).toMatchObject({ text: "Patch 16.20 · Game 1 of a Bo5 · Series starts 0–0" });
  });

  it("Bo1 and unknown patch", () => {
    const h = byId(puzzle(17, fearlessGame({ format: "Bo1", gameNumber: 1, patch: null, patchPresence: {} })));
    expect(h.series).toMatchObject({ text: "Patch unknown · Best of 1, a single game" });
    expect(h.meta).toMatchObject({ presence: null, text: "Marksman · Mage" });
  });

  it("tied series and red lead", () => {
    expect(byId(puzzle(17, fearlessGame({ scoreBefore: { blue: 1, red: 1 } }))).series).toMatchObject({
      text: "Patch 16.20 · Game 3 of a Bo5 · Series tied 1–1",
    });
    expect(byId(puzzle(17, fearlessGame({ scoreBefore: { blue: 0, red: 2 } }))).series).toMatchObject({
      text: "Patch 16.20 · Game 3 of a Bo5 · T1 leads 2–0",
    });
  });
});
