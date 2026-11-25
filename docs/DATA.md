# Data files the game reads

`python -m pipeline.build` writes these to `web/public/data/`. The site is static: everything
it needs is in these files, and nothing else is fetched except champion icons (Data Dragon)
and team logos (GRID's CDN).

Champion ids everywhere are Data Dragon ids (`MonkeyKing`, `Nunu`, `KSante`), never display
names. Display names come from `champions.json`.

## `champions.json`

Every champion in the current Data Dragon release, including ones never drafted in pro play,
so any champion can be guessed.

```json
{
  "version": "16.23.1",
  "champions": [
    { "id": "MonkeyKing", "name": "Wukong", "tags": ["Fighter", "Tank"],
      "role": "jungle",
      "icon": "https://ddragon.leagueoflegends.com/cdn/16.23.1/img/champion/MonkeyKing.png" }
  ]
}
```

- `tags`: Riot's classes (Assassin, Fighter, Mage, Marksman, Support, Tank).
- `role`: the role it is most often played in, in the games in this dataset (`top`, `jungle`,
  `mid`, `bot`, `support`), or `null` if never picked.

## `index.json`

One entry per playable game, for infinite mode and its filters.

```json
{
  "generatedAt": "2026-11-24T22:00:00Z",
  "dataThrough": "2026-11-14",
  "leagues": ["LCK", "LPL", "LEC", "LCS", "Worlds", "MSI", "First Stand"],
  "years": [2024, 2025, 2026],
  "games": [ { "id": "3012986-1", "league": "Worlds", "year": 2026 } ]
}
```

## `daily.json`

The daily puzzle schedule. Append-only: once a date has a puzzle, a rebuild never changes it,
so everyone gets the same puzzle all day even if new data lands mid-day.

```json
{
  "epoch": "2026-11-25",
  "puzzles": [ { "number": 1, "date": "2026-11-25", "game": "3012986-1", "step": 7 } ]
}
```

- `date` is a calendar date; the site uses the visitor's local date to pick today's puzzle.
- `step` is the 0-based index into the game's `actions` of the action to guess. The draft is
  shown up to (not including) that action.

## `games/{id}.json`

One file per game. `id` is `{seriesId}-{gameNumber}`.

```json
{
  "id": "3012986-1",
  "seriesId": "3012986",
  "gameNumber": 1,
  "riotGameId": "LOLTMNT02_487405",
  "league": "Worlds",
  "event": "Worlds 2026",
  "stage": "Knockouts",
  "date": "2026-11-14",
  "patch": "16.20",
  "format": "Bo5",
  "fearless": "hard",
  "scoreBefore": { "blue": 0, "red": 0 },
  "winner": "blue",
  "blue": {
    "id": "47558", "name": "Gen.G Esports", "short": "GEN",
    "logo": "https://cdn.grid.gg/assets/team-logos/....png", "color": "#aa8a00",
    "players": [ { "name": "Kiin", "role": "top", "champion": "Olaf" } ]
  },
  "red": { "...": "same shape" },
  "actions": [
    { "type": "ban", "side": "blue", "champion": "Nocturne" }
  ],
  "unavailable": { "blue": [], "red": [] },
  "patchPresence": { "Nocturne": 0.41 }
}
```

- `patch`: may be `null` (a few early-2024 games have no patch in either source).
- `format`: `Bo1`, `Bo3` or `Bo5`.
- `fearless`: `hard` (nobody can pick a champion picked earlier in the series), `soft` (a team
  cannot repick its own earlier picks) or `none`. Detected from the series themselves.
- `scoreBefore`: series score going into this game, by this game's sides.
- `players`: ordered top, jungle, mid, bot, support. `role` is from Oracle's Elixir where
  available and otherwise inferred from GRID player roles and the champion, so it can
  occasionally be wrong.
- `actions`: always 20, in draft order. `side` is the side doing the action. From 2026 the
  red side can draft first ("First Selection"), so never assume blue goes first. `champion`
  is `null` for a missed ban; those steps are never puzzles.
- `unavailable`: Fearless burns going into this game: champions each side cannot pick. With
  `hard` both lists are equal; with `none` both are empty.
- `patchPresence`: for every champion in `actions`, the share of games on this patch (in the
  leagues covered) in which it was picked or banned. Empty object when `patch` is `null`.
