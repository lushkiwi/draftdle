"""Pull new data from GRID into data/store. Safe to rerun: only fetches what is missing.

    python -m pipeline.sync            # index new series, fetch their drafts, players, teams
    python -m pipeline.sync --retry    # also retry series that failed before

Steps:
1. Series index (Central Data): every LoL esports series, appended after the newest one stored.
2. Series state (Series State API): drafts, sides, players and winners for each finished series
   in the configured leagues, many series per request using GraphQL aliases.
3. Players and teams (Central Data): roles, short names, logos, for ids not seen before.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone

from . import config
from .grid import query

BATCH_STATES = 10
BATCH_ENTITIES = 50

INDEX_Q = """query($t:ID!,$a:String,$from:String){ allSeries(
  filter:{titleId:$t, types:[ESPORTS], workflowStatuses:[PUBLISHED], startTimeScheduled:{gte:$from}},
  first:50, after:$a, orderBy:StartTimeScheduled, orderDirection:ASC){
  totalCount pageInfo{hasNextPage endCursor}
  edges{node{ id startTimeScheduled type format{nameShortened} tournament{id name} teams{baseInfo{id name}} }} } }"""

# titleVersion (the patch) only exists from data model 3.12 (about August 2024) and game
# startedAt from 3.7. Asking an older series for them fails, so those get the legacy query.
STATE_FIELDS = """id format started finished valid teams{{ id name score won }}
  games{{ sequenceNumber started finished {extra}
    externalLinks{{ dataProvider{{name}} externalEntity{{id}} }}
    draftActions{{ type sequenceNumber drafter{{id}} draftable{{name}} }}
    teams{{ id name side won players{{ id name character{{name}} }} }} }}"""
MODERN = STATE_FIELDS.format(extra="startedAt titleVersion{ name }")
LEGACY = STATE_FIELDS.format(extra="")


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load_index() -> list[dict]:
    if not config.SERIES_INDEX.exists():
        return []
    return [json.loads(l) for l in config.SERIES_INDEX.read_text().splitlines() if l.strip()]


def sync_index() -> list[dict]:
    rows = load_index()
    seen = {r["id"] for r in rows}
    # Re-read a week back: series can be added or rescheduled after the fact.
    start = max((r["startTimeScheduled"] for r in rows), default="2024-01-01T00:00:00Z")
    start = (datetime.fromisoformat(start.replace("Z", "+00:00")) - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    after, added = None, 0
    with config.SERIES_INDEX.open("a") as out:
        while True:
            c = query("central", INDEX_Q, {"t": config.LOL_TITLE_ID, "a": after, "from": start})["allSeries"]
            for e in c["edges"]:
                n = e["node"]
                if n["id"] not in seen:
                    seen.add(n["id"])
                    out.write(json.dumps(n) + "\n")
                    rows.append(n)
                    added += 1
            if not c["pageInfo"]["hasNextPage"]:
                break
            after = c["pageInfo"]["endCursor"]
    log(f"index: {added} new series (from {start[:10]}), {len(rows)} total")
    return rows


def target_series(rows: list[dict]) -> list[dict]:
    cutoff = (datetime.now(timezone.utc) - timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return [
        r for r in rows
        if r.get("type") == "ESPORTS"
        and config.league_of(r["tournament"]["name"])
        and r["startTimeScheduled"] < cutoff
    ]


def _fetch_states(ids: list[str], fields: str) -> tuple[dict, set[str]]:
    q = "{ " + " ".join(f's{i}: seriesState(id:"{sid}"){{ {fields} }}' for i, sid in enumerate(ids)) + " }"
    data = query("state", q, allow_partial=True)
    errored = set()
    for e in data.pop("__errors__", []):
        path = e.get("path") or []
        if path and str(path[0]).startswith("s"):
            errored.add(ids[int(str(path[0])[1:])])
        else:
            errored.update(ids)  # error not tied to one series: treat all as failed
    out = {}
    for i, sid in enumerate(ids):
        v = data.get(f"s{i}")
        if v and sid not in errored:
            out[sid] = v
    return out, errored


def store_state(row: dict, state: dict | None, error: str | None = None) -> None:
    rec = {"series": row, "state": state}
    if error:
        rec["error"] = error
    (config.SERIES_DIR / f"{row['id']}.json").write_text(json.dumps(rec, separators=(",", ":")))


def sync_states(rows: list[dict], retry: bool) -> None:
    config.SERIES_DIR.mkdir(parents=True, exist_ok=True)
    todo = []
    for r in target_series(rows):
        p = config.SERIES_DIR / f"{r['id']}.json"
        if p.exists():
            rec = json.loads(p.read_text())
            if not (retry and rec.get("error")):
                continue
        todo.append(r)
    log(f"states: {len(todo)} series to fetch")
    by_id = {r["id"]: r for r in todo}
    ids = list(by_id)
    done = 0
    for i in range(0, len(ids), BATCH_STATES):
        chunk = ids[i:i + BATCH_STATES]
        got, errored = _fetch_states(chunk, MODERN)
        if errored:
            legacy, still = _fetch_states(sorted(errored), LEGACY)
            got.update(legacy)
            for sid in still:
                store_state(by_id[sid], None, error="state query failed")
        for sid, st in got.items():
            if not st.get("finished"):
                continue  # not over yet (or never played); fetch again next run
            store_state(by_id[sid], st)
        done += len(chunk)
        if done % 100 < BATCH_STATES:
            log(f"  {done}/{len(ids)}")


def _fetch_entities(kind: str, ids: list[str], fields: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for i in range(0, len(ids), BATCH_ENTITIES):
        chunk = ids[i:i + BATCH_ENTITIES]
        q = "{ " + " ".join(f'e{j}: {kind}(id:"{x}"){{ {fields} }}' for j, x in enumerate(chunk)) + " }"
        data = query("central", q, allow_partial=True)
        data.pop("__errors__", None)
        for j, x in enumerate(chunk):
            out[x] = data.get(f"e{j}") or {}
    return out


def stored_states():
    for p in sorted(config.SERIES_DIR.glob("*.json")):
        rec = json.loads(p.read_text())
        if rec.get("state"):
            yield rec


def sync_entities() -> None:
    players = json.loads(config.PLAYERS.read_text()) if config.PLAYERS.exists() else {}
    teams = json.loads(config.TEAMS.read_text()) if config.TEAMS.exists() else {}
    want_p, want_t = set(), set()
    for rec in stored_states():
        for g in rec["state"]["games"]:
            for t in g["teams"]:
                want_t.add(t["id"])
                want_p.update(p["id"] for p in t["players"])
    new_p = sorted(want_p - players.keys())
    new_t = sorted(want_t - teams.keys())
    log(f"entities: {len(new_p)} players, {len(new_t)} teams to fetch")
    if new_p:
        players.update(_fetch_entities("player", new_p, "id nickname roles{ name }"))
        config.PLAYERS.write_text(json.dumps(players, indent=0, sort_keys=True))
    if new_t:
        teams.update(_fetch_entities("team", new_t, "id name nameShortened logoUrl colorPrimary"))
        config.TEAMS.write_text(json.dumps(teams, indent=0, sort_keys=True))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--retry", action="store_true", help="retry series that failed before")
    ap.add_argument("--skip-index", action="store_true", help="do not look for new series")
    args = ap.parse_args()
    rows = load_index() if args.skip_index else sync_index()
    sync_states(rows, args.retry)
    sync_entities()


if __name__ == "__main__":
    main()
