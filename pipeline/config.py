"""Settings for the Draftdle data pipeline."""
from __future__ import annotations

import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STORE = ROOT / "data" / "store"
SERIES_INDEX = STORE / "series_index.jsonl"
SERIES_DIR = STORE / "series"
PLAYERS = STORE / "players.json"
TEAMS = STORE / "teams.json"
OE_BACKFILL = ROOT / "data" / "backfill" / "oe_games.json"
WEB_DATA = ROOT / "web" / "public" / "data"

# Oracle's Elixir CSVs from the lol-predicter project, used once to backfill patch and
# position for games GRID does not label (patch is missing before data model 3.12).
OE_DIR = Path(os.environ.get("OE_DIR", Path.home() / "Developer/lol-predicter/data/raw/oe"))

LOL_TITLE_ID = "3"

# Leagues in the game, matched against GRID tournament names ("LCK - Split 2 2025 (...)").
# Order is the display order in the league filter.
LEAGUES: dict[str, re.Pattern[str]] = {
    "LCK": re.compile(r"^LCK - "),
    "LPL": re.compile(r"^LPL - "),
    "LEC": re.compile(r"^LEC - "),
    # LCS was replaced by LTA North (and the LTA Cross-Conference finals) in 2025.
    "LCS": re.compile(r"^(LCS - (?!Promotion)|LTA North - |LTA Cross-Conference - )"),
    "Worlds": re.compile(r"^Worlds - "),
    "MSI": re.compile(r"^MSI - "),
    "First Stand": re.compile(r"^First Stand - "),
}


def league_of(tournament_name: str) -> str | None:
    for league, pattern in LEAGUES.items():
        if pattern.search(tournament_name):
            return league
    return None


def grid_key() -> str:
    key = os.environ.get("GRID_API_KEY")
    if not key:
        env = ROOT / ".env"
        if env.exists():
            for line in env.read_text().splitlines():
                if line.startswith("GRID_API_KEY="):
                    key = line.split("=", 1)[1].strip()
    if not key:
        raise SystemExit("GRID_API_KEY is not set (put it in .env or the environment)")
    return key
