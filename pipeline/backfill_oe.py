"""One-off backfill from Oracle's Elixir: patch and player positions for games GRID has.

GRID only labels the patch from data model 3.12 (about August 2024) and player roles are
mostly blank, so for every stored game that Oracle's Elixir also has (joined on the Riot game
id), this records the patch and each player's position. The result is committed
(data/backfill/oe_games.json) so later builds do not need the CSVs.

    python -m pipeline.backfill_oe          # OE_DIR overrides where the CSVs are
"""
from __future__ import annotations

import csv
import json
import sys
from collections import defaultdict
from datetime import date

from . import config
from .sync import stored_states

POSITIONS = {"top": "top", "jng": "jungle", "mid": "mid", "bot": "bot", "sup": "support"}


def backfill_key(series_id: str, game: dict) -> str:
    """Riot game id when GRID has one, else the GRID game id (LPL games carry other ids)."""
    for link in game.get("externalLinks") or []:
        if link["dataProvider"]["name"] == "LOL_LIVE":
            return link["externalEntity"]["id"]
    return f"grid:{series_id}-{game['sequenceNumber']}"


def grid_games(champs) -> dict[str, tuple[str, frozenset]]:
    """backfill key -> (date, set of the 10 picked champions) for every stored game."""
    out = {}
    for rec in stored_states():
        row = rec["series"]
        for g in rec["state"]["games"]:
            picks = frozenset(champs.id(p["character"]["name"]) for t in g["teams"] for p in t["players"]
                              if p.get("character"))
            started = g.get("startedAt") or row["startTimeScheduled"]
            out[backfill_key(row["id"], g)] = (started[:10], picks)
    return out


def main() -> None:
    from .build import Champions, ddragon  # build imports this module's siblings only

    champs = Champions(ddragon())
    want = grid_games(champs)
    files = sorted(config.OE_DIR.glob("*_LoL_esports_match_data_from_OraclesElixir.csv"))
    if not files:
        sys.exit(f"no Oracle's Elixir CSVs in {config.OE_DIR}")
    oe: dict[str, dict] = {}
    for path in files:
        with path.open(newline="") as f:
            for row in csv.DictReader(f):
                if row["position"] not in POSITIONS:
                    continue
                g = oe.setdefault(row["gameid"], {"patch": row["patch"] or None, "date": row["date"][:10], "players": []})
                entry = [row["side"].lower(), POSITIONS[row["position"]], row["champion"], row["playername"]]
                if entry not in g["players"]:
                    g["players"].append(entry)
    # Second way in: same 10 champions within a day (LPL and some events use other game ids).
    by_picks: dict[frozenset, list[str]] = defaultdict(list)
    for gid, g in oe.items():
        by_picks[frozenset(champs.id(p[2]) for p in g["players"])].append(gid)
    out, by_id, by_draft = {}, 0, 0
    for key, (day, picks) in want.items():
        if key in oe:
            out[key] = oe[key]
            by_id += 1
            continue
        d0 = date.fromisoformat(day)
        cands = [gid for gid in by_picks.get(picks, []) if abs((date.fromisoformat(oe[gid]["date"]) - d0).days) <= 1]
        if len(picks) == 10 and len(cands) == 1:
            out[key] = oe[cands[0]]
            by_draft += 1
    for g in out.values():
        g.pop("date", None)
    config.OE_BACKFILL.parent.mkdir(parents=True, exist_ok=True)
    config.OE_BACKFILL.write_text(json.dumps(out, separators=(",", ":"), sort_keys=True))
    print(f"backfill: {len(out)} of {len(want)} GRID games found in Oracle's Elixir "
          f"({by_id} by game id, {by_draft} by date and champions)", file=sys.stderr)


if __name__ == "__main__":
    main()
