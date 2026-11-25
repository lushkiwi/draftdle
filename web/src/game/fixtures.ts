// Hand-built data for unit tests. Not imported by the app.
import type { Champion, Game } from "./types";

const icon = (id: string) => `https://example.test/${id}.png`;

export const CHAMPIONS: Champion[] = [
  ["Aatrox", "Aatrox", ["Fighter"], "top"],
  ["Ahri", "Ahri", ["Mage", "Assassin"], "mid"],
  ["Azir", "Azir", ["Mage", "Marksman"], "mid"],
  ["Ezreal", "Ezreal", ["Marksman", "Mage"], "bot"],
  ["Gnar", "Gnar", ["Fighter", "Tank"], "top"],
  ["Jinx", "Jinx", ["Marksman"], "bot"],
  ["KSante", "K'Sante", ["Tank", "Fighter"], "top"],
  ["Kaisa", "Kai'Sa", ["Marksman", "Mage"], "bot"],
  ["LeeSin", "Lee Sin", ["Fighter", "Assassin"], "jungle"],
  ["MonkeyKing", "Wukong", ["Fighter", "Tank"], "jungle"],
  ["Nautilus", "Nautilus", ["Tank", "Support"], "support"],
  ["Nunu", "Nunu & Willump", ["Tank", "Mage"], null],
  ["Orianna", "Orianna", ["Mage"], "mid"],
  ["Poppy", "Poppy", ["Tank", "Fighter"], "top"],
  ["Rakan", "Rakan", ["Support"], "support"],
  ["Rell", "Rell", ["Tank", "Support"], "support"],
  ["RekSai", "Rek'Sai", ["Fighter"], "jungle"],
  ["Renekton", "Renekton", ["Fighter", "Tank"], "top"],
  ["Sejuani", "Sejuani", ["Tank"], "jungle"],
  ["Taliyah", "Taliyah", ["Mage"], "mid"],
  ["Varus", "Varus", ["Marksman", "Mage"], "bot"],
  ["Vi", "Vi", ["Fighter", "Assassin"], "jungle"],
  ["Xayah", "Xayah", ["Marksman"], "bot"],
  ["XinZhao", "Xin Zhao", ["Fighter", "Assassin"], "jungle"],
  ["Zac", "Zac", ["Tank", "Fighter"], "top"],
  ["Zeri", "Zeri", ["Marksman"], "bot"],
].map(([id, name, tags, role]) => ({ id, name, tags, role, icon: icon(id as string) }) as Champion);

/**
 * Game 3 of a hard-Fearless Bo5, red side drafting first, with one missed ban (step 3).
 * Picks: blue Renekton, Sejuani, Orianna, Jinx, Rell; red KSante, LeeSin, Azir, Kaisa, Rakan.
 */
export function fearlessGame(overrides: Partial<Game> = {}): Game {
  return {
    id: "999-3",
    seriesId: "999",
    gameNumber: 3,
    league: "Worlds",
    event: "Worlds 2026",
    stage: "Knockouts",
    date: "2026-11-14",
    patch: "16.20",
    format: "Bo5",
    fearless: "hard",
    scoreBefore: { blue: 2, red: 0 },
    winner: "red",
    blue: {
      id: "1", name: "Gen.G Esports", short: "GEN", logo: null, color: "#aa8a00",
      players: [
        { name: "Kiin", role: "top", champion: "Renekton" },
        { name: "Canyon", role: "jungle", champion: "Sejuani" },
        { name: "Chovy", role: "mid", champion: "Orianna" },
        { name: "Ruler", role: "bot", champion: "Jinx" },
        { name: "Duro", role: "support", champion: "Rell" },
      ],
    },
    red: {
      id: "2", name: "T1", short: "T1", logo: null, color: null,
      players: [
        { name: "Doran", role: "top", champion: "KSante" },
        { name: "Oner", role: "jungle", champion: "LeeSin" },
        { name: "Faker", role: "mid", champion: "Azir" },
        { name: "Gumayusi", role: "bot", champion: "Kaisa" },
        { name: "Keria", role: "support", champion: "Rakan" },
      ],
    },
    actions: [
      { type: "ban", side: "red", champion: "Vi" }, // 0
      { type: "ban", side: "blue", champion: "Zeri" }, // 1
      { type: "ban", side: "red", champion: "Varus" }, // 2
      { type: "ban", side: "blue", champion: null }, // 3 missed ban
      { type: "ban", side: "red", champion: "Xayah" }, // 4
      { type: "ban", side: "blue", champion: "Ahri" }, // 5
      { type: "pick", side: "red", champion: "KSante" }, // 6
      { type: "pick", side: "blue", champion: "Renekton" }, // 7
      { type: "pick", side: "blue", champion: "Sejuani" }, // 8
      { type: "pick", side: "red", champion: "LeeSin" }, // 9
      { type: "pick", side: "red", champion: "Azir" }, // 10
      { type: "pick", side: "blue", champion: "Orianna" }, // 11
      { type: "ban", side: "blue", champion: "Nunu" }, // 12
      { type: "ban", side: "red", champion: "Taliyah" }, // 13
      { type: "ban", side: "blue", champion: "XinZhao" }, // 14
      { type: "ban", side: "red", champion: "Zac" }, // 15
      { type: "pick", side: "blue", champion: "Jinx" }, // 16
      { type: "pick", side: "red", champion: "Kaisa" }, // 17
      { type: "pick", side: "red", champion: "Rakan" }, // 18
      { type: "pick", side: "blue", champion: "Rell" }, // 19
    ],
    unavailable: { blue: ["Ezreal", "Nautilus", "Aatrox"], red: ["Ezreal", "Nautilus", "Aatrox"] },
    patchPresence: { Kaisa: 0.734, Nunu: 0.05, Vi: 0.41 },
    ...overrides,
  };
}
