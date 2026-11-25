import { answerOf, currentAction } from "./draft";
import type { ActionType, Champion, FearlessMode, Game, Puzzle, Role, Side } from "./types";
import { formatDate, ROLE_LABEL } from "./util";

/** Each hint carries a plain-text summary (screen readers, the message line) plus the
 * structured fields the hint cards draw from. */
export type Hint =
  | {
      id: "event";
      title: string;
      text: string;
      league: string;
      event: string;
      stage: string | null;
      date: string;
    }
  | {
      id: "series";
      title: string;
      text: string;
      patch: string | null;
      format: string;
      /** Games in the series format (1, 3, 5). */
      bestOf: number;
      gameNumber: number;
      score: { side: Side; short: string; wins: number }[];
    }
  | {
      id: "fearless";
      title: string;
      text: string;
      mode: FearlessMode;
      rule: string;
      /** Short name of the team acting now. */
      team: string;
      gameNumber: number;
      /** Acting side's burned champions; shown as icons. Empty when nothing to show. */
      champions: string[];
    }
  | {
      id: "rosters";
      title: string;
      acting: Side;
      teams: { side: Side; short: string; players: { name: string; role: Role }[] }[];
    }
  | {
      id: "role";
      title: string;
      text: string;
      role: Role | null;
      /** Player who ends up on the champion (picks only). */
      player: string | null;
      team: string;
      kind: ActionType;
    }
  | { id: "meta"; title: string; text: string; tags: string[]; presence: number | null; patch: string | null };

export type HintId = Hint["id"];

type ChampionLookup = Map<string, Champion>;

interface HintDef {
  id: HintId;
  title: string;
  build: (p: Puzzle, champs: ChampionLookup) => Hint;
}

function eventHint(p: Puzzle): Hint {
  const g = p.game;
  const parts = [g.event, g.stage, formatDate(g.date)].filter(Boolean);
  return {
    id: "event", title: "Event", text: parts.join(" · "),
    league: g.league, event: g.event, stage: g.stage, date: formatDate(g.date),
  };
}

export function scoreLine(g: Game): string | null {
  if (g.format === "Bo1" || g.gameNumber <= 1) return null;
  const { blue, red } = g.scoreBefore;
  if (blue === red) return `Series tied ${blue}–${red}`;
  const leader = blue > red ? g.blue : g.red;
  return `${leader.short} leads ${Math.max(blue, red)}–${Math.min(blue, red)}`;
}

function seriesHint(p: Puzzle): Hint {
  const g = p.game;
  const patch = g.patch ? `Patch ${g.patch}` : "Patch unknown";
  const parts = [patch];
  if (g.format === "Bo1") {
    parts.push("Best of 1, a single game");
  } else {
    parts.push(`Game ${g.gameNumber} of a ${g.format}`);
    const score = scoreLine(g);
    parts.push(score ?? "Series starts 0–0");
  }
  const bestOf = Number(/\d+/.exec(g.format)?.[0] ?? 1) || 1;
  const score = (["blue", "red"] as const).map((side) => ({
    side, short: g[side].short, wins: g.scoreBefore[side],
  }));
  return {
    id: "series", title: "Series", text: parts.join(" · "),
    patch: g.patch, format: g.format, bestOf, gameNumber: g.gameNumber, score,
  };
}

const FEARLESS_RULE: Record<"hard" | "soft", string> = {
  hard: "Hard Fearless: no one can repick a champion picked earlier in the series.",
  soft: "Soft Fearless: a team can't repick its own earlier picks.",
};

function fearlessHint(p: Puzzle): Hint {
  const g = p.game;
  const side = currentAction(g, p.step).side;
  const team = g[side].short;
  const base = { id: "fearless" as const, title: "Fearless", mode: g.fearless, team, gameNumber: g.gameNumber };
  if (g.fearless === "none") {
    const rule = "Not a Fearless series: earlier games don't lock anything.";
    return { ...base, rule, text: rule, champions: [] };
  }
  const rule = FEARLESS_RULE[g.fearless];
  if (g.gameNumber <= 1) {
    return { ...base, rule, text: `${rule} Game 1, so nothing is burned yet.`, champions: [] };
  }
  const burned = g.unavailable[side] ?? [];
  const text = burned.length
    ? `${rule} Unavailable to ${team}:`
    : `${rule} Nothing is burned for ${team} yet.`;
  return { ...base, rule, text, champions: burned };
}

function rostersHint(p: Puzzle): Hint {
  const g = p.game;
  // Names and roles only: the players' champions would give away later picks and the answer.
  const teams = (["blue", "red"] as const).map((side) => ({
    side,
    short: g[side].short,
    players: g[side].players.map((pl) => ({ name: pl.name, role: pl.role })),
  }));
  return { id: "rosters", title: "Rosters", acting: currentAction(g, p.step).side, teams };
}

function usualRoleText(champ: Champion | undefined): string {
  return champ?.role ? `Usually played ${ROLE_LABEL[champ.role]}` : "Rarely picked in pro play";
}

function roleHint(p: Puzzle, champs: ChampionLookup): Hint {
  const g = p.game;
  const action = currentAction(g, p.step);
  const answer = answerOf(g, p.step);
  const champ = champs.get(answer);
  const player = action.type === "pick" ? g[action.side].players.find((pl) => pl.champion === answer) : undefined;
  const text = player
    ? `Picked for ${player.name} · ${ROLE_LABEL[player.role] ?? player.role}`
    : usualRoleText(champ);
  return {
    id: "role", title: "Role", text,
    role: player?.role ?? champ?.role ?? null,
    player: player?.name ?? null,
    team: g[action.side].short,
    kind: action.type,
  };
}

function metaHint(p: Puzzle, champs: ChampionLookup): Hint {
  const g = p.game;
  const answer = answerOf(g, p.step);
  const tags = champs.get(answer)?.tags ?? [];
  const share = g.patch ? g.patchPresence?.[answer] : undefined;
  const presence = typeof share === "number" ? share : null;
  const sentences = [tags.length ? tags.join(" · ") : "Class unknown"];
  if (presence !== null) {
    sentences.push(`Picked or banned in ${Math.round(presence * 100)}% of games on patch ${g.patch}`);
  }
  return { id: "meta", title: "Class and meta", text: sentences.join(". "), tags, presence, patch: g.patch };
}

/**
 * The hints, in the order they unlock: hint N appears after the Nth wrong guess.
 * Reorder this array to change the order.
 */
export const HINTS: HintDef[] = [
  { id: "event", title: "Event", build: eventHint },
  { id: "series", title: "Series", build: seriesHint },
  { id: "fearless", title: "Fearless", build: fearlessHint },
  { id: "rosters", title: "Rosters", build: rostersHint },
  { id: "role", title: "Role", build: roleHint },
  { id: "meta", title: "Class and meta", build: metaHint },
];

export function championLookup(champions: Champion[]): ChampionLookup {
  return new Map(champions.map((c) => [c.id, c]));
}

export function buildHints(p: Puzzle, champions: Champion[] | ChampionLookup): Hint[] {
  const lookup = champions instanceof Map ? champions : championLookup(champions);
  return HINTS.map((h) => h.build(p, lookup));
}

/** Whether the hint with `id` is visible after `revealed` hints have unlocked. */
export function isHintRevealed(id: HintId, revealed: number): boolean {
  const i = HINTS.findIndex((h) => h.id === id);
  return i >= 0 && i < revealed;
}
