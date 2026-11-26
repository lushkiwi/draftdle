# Draftdle

**Play it: [draftdle.vercel.app](https://draftdle.vercel.app)**

Guess the next champion in a real pro League of Legends draft. A draft from the LCK, LPL, LEC,
LCS, Worlds, MSI or First Stand (2024 onward) is paused before one ban or pick, and each wrong
guess unlocks a hint: the event, the patch and series score, the Fearless state, the rosters,
the role, and the champion's class and how often it was drafted on that patch. Seven guesses.
There is one puzzle a day, and an infinite mode with league and year filters.

The puzzles come from about 5,300 pro games (2,195 series) pulled from GRID's esports API. The
data is built by a Python pipeline and served as a static Vite + React + TypeScript site.

## Layout

```
pipeline/   Python (standard library only): GRID sync and the build of the game data
data/store/ what has been pulled from GRID (committed, so a rebuild needs no API calls)
data/backfill/oe_games.json   patch and positions from Oracle's Elixir for older games
web/        the site: Vite + React + TypeScript, static
docs/DATA.md   the data files the site reads
```

## Updating

```bash
./update.sh          # sync from GRID, rebuild data, build the site into web/dist
```

Or step by step:

```bash
python3 -m pipeline.sync        # new series, drafts, players, teams (GRID, about 60 series a minute)
python3 -m pipeline.build       # writes web/public/data (no GRID calls)
cd web && npm install && npm run build
```

The GRID key goes in `.env` as `GRID_API_KEY=...` (gitignored). The Open Access key allows
20 requests a minute; the sync paces itself and fetches several series per request.

`daily.json` is append-only: a rebuild schedules puzzles 14 days ahead and never changes a
date that already has one. If the site is not rebuilt for longer than that, the site derives
a puzzle from the date itself. Delete `web/public/data/daily.json` only to restart numbering.

`python3 -m pipeline.backfill_oe` refreshes the Oracle's Elixir backfill from the CSVs in
`~/Developer/lol-predicter/data/raw/oe` (or `OE_DIR`). Games newer than those files get their
patch from GRID and their roles inferred from GRID player roles and champion history.

## Tests

```bash
python3 -m pytest tests          # pipeline
cd web && npm test               # game logic
```

## Analytics

lolpredictor.pro counts visits with a self-hosted [Umami](https://umami.is) (the `umami`
service in the Railway project; dashboard at https://stats.lolpredictor.pro). It sets no cookies
and stores no IP addresses. Caddy serves its script and collect endpoint from the site itself, at
`/a/script.js` and `/a/api/send`, and the script only records on `lolpredictor.pro`, so local
dev and previews don't count.

Events (`web/src/game/track.ts`, `site/home/index.html`, and the predictor's `app.js`):

| Event | When | Data |
|---|---|---|
| `draftdle_start` | first guess of a round | mode, league, kind (pick/ban), puzzle (daily) |
| `draftdle_finish` | round won, lost or dodged | the above plus result, guesses |
| `draftdle_share` | Share pressed | mode, copied |
| `home_open` | a home-page card clicked | tool |
| `predictor_draft` / `predictor_draft_done` | first / last action of a draft | game |
| `predictor_game_recorded` | a game's winner recorded | game |

To leave your own visits out, run `localStorage.setItem("umami.disabled", "1")` in the browser
console on lolpredictor.pro.

## Data and licences

Draft data from GRID Open Access; older patches and positions from Oracle's Elixir
(non-commercial use). Champion data and images from Riot's Data Dragon.

Draftdle isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games
or anyone officially involved in producing or managing Riot Games properties. Riot Games, and
all associated properties are trademarks or registered trademarks of Riot Games, Inc.
