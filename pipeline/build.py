"""Turn data/store into the static files the site reads (web/public/data). No GRID calls.

    python -m pipeline.build

See docs/DATA.md for the output format.
"""
from __future__ import annotations

import itertools
import json
import math
import random
import re
import shutil
import sys
import urllib.request
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from . import config
from .backfill_oe import backfill_key
from .sync import stored_states

ROLES = ["top", "jungle", "mid", "bot", "support"]
GRID_ROLE = {"top": "top", "jungle": "jungle", "jng": "jungle", "mid": "mid", "bot": "bot",
             "adc": "bot", "support": "support", "sup": "support"}
DAILY_AHEAD_DAYS = 14

# Standard draft order by drafter: F = the side drafting first, S = the other one.
DRAFT_ORDER = [("ban", "F"), ("ban", "S")] * 3 + [
    ("pick", "F"), ("pick", "S"), ("pick", "S"), ("pick", "F"), ("pick", "F"), ("pick", "S"),
    ("ban", "S"), ("ban", "F"), ("ban", "S"), ("ban", "F"),
    ("pick", "S"), ("pick", "F"), ("pick", "F"), ("pick", "S"),
]


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


# ---------------------------------------------------------------- champions

def _get_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "draftdle-build/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def ddragon() -> dict:
    cache = config.STORE / "ddragon.json"
    cached = json.loads(cache.read_text()) if cache.exists() else None
    try:
        version = _get_json("https://ddragon.leagueoflegends.com/api/versions.json")[0]
        if cached and cached["version"] == version:
            return cached
        raw = _get_json(f"https://ddragon.leagueoflegends.com/cdn/{version}/data/en_US/champion.json")
        data = {"version": version, "champions": [
            {"id": c["id"], "name": c["name"], "tags": c["tags"]}
            for c in sorted(raw["data"].values(), key=lambda c: c["name"])
        ]}
        cache.write_text(json.dumps(data, indent=0))
        return data
    except OSError as e:
        if cached:
            log(f"Data Dragon unreachable ({e}); using cached {cached['version']}")
            return cached
        raise


class Champions:
    def __init__(self, dd: dict):
        self.dd = dd
        self.by_norm = {}
        for c in dd["champions"]:
            self.by_norm[norm(c["name"])] = c["id"]
            self.by_norm[norm(c["id"])] = c["id"]
        self.by_norm.update({"wukong": "MonkeyKing", "nunu": "Nunu", "renata": "Renata"})
        self.unknown: Counter = Counter()

    def id(self, name: str | None) -> str | None:
        if not name:
            return None
        cid = self.by_norm.get(norm(name))
        if cid is None:
            self.unknown[name] += 1
        return cid


# ---------------------------------------------------------------- helpers

TOURNAMENT = re.compile(r"^(?P<league>.+?) - (?P<event>[^(]+?)(?: \((?P<inner>.*)\))?$")


def parse_tournament(name: str) -> tuple[str, str]:
    """'LCK - Split 2 2025 (Regular Season: Regular Season)' -> ('LCK Split 2 2025', 'Regular Season')."""
    m = TOURNAMENT.match(name)
    if not m:
        return name, ""
    league, event = m["league"].strip(), m["event"].strip()
    if not event.startswith(league):
        event = f"{league} {event}"
    stage = m["inner"] or ""
    parts = stage.split(": ")
    half = len(parts) // 2
    if len(parts) % 2 == 0 and parts[:half] == parts[half:]:
        stage = ": ".join(parts[:half])
    return event, stage


def norm_patch(p: str | None) -> str | None:
    m = re.match(r"^(\d+)\.(\d+)", p or "")
    return f"{int(m[1])}.{int(m[2])}" if m else None


def riot_id(game: dict) -> str | None:
    for link in game.get("externalLinks") or []:
        if link["dataProvider"]["name"] == "LOL_LIVE":
            return link["externalEntity"]["id"]
    return None


def order_actions(raw: list[dict], side_of: dict[str, str], champs: Champions,
                  rosters: dict[str, list[str]]) -> list[dict] | None:
    """Return the 20 actions in standard draft order, or None if the draft cannot be placed.

    GRID's sequence numbers are occasionally off, so the actions are fitted to the standard
    order rather than trusted blindly:
    1. Missing actions: walk the standard order and place each action in the first slot that
       matches its type and side; slots left over are missing. The interleaving of the two
       sides tells where a gap was.
    2. Swapped actions (all 20 present but out of order): regroup by (type, side, phase),
       where a team's first three picks and bans numbered 1-6 are phase 1.
    A missing ban becomes a null champion. A missing pick is restored only when it is a
    team's last pick and exactly one of its players' champions is not in the draft.
    """
    acts = []
    for a in sorted(raw, key=lambda a: int(a["sequenceNumber"])):
        side = side_of.get(a["drafter"]["id"])
        if side is None or a["type"] not in ("ban", "pick"):
            return None
        acts.append({"type": a["type"], "side": side, "champion": champs.id(a["draftable"]["name"]),
                     "_seq": int(a["sequenceNumber"])})
    first = next((a["side"] for a in acts if a["type"] == "pick"), None)
    if first is None or len(acts) > 20:
        return None
    other = "red" if first == "blue" else "blue"
    slots = [(typ, first if who == "F" else other) for typ, who in DRAFT_ORDER]

    placed: list[dict] | None = []
    i = 0
    for typ, side in slots:
        if i < len(acts) and (acts[i]["type"], acts[i]["side"]) == (typ, side):
            placed.append(acts[i])
            i += 1
        else:
            placed.append({"type": typ, "side": side, "champion": None})
    if i != len(acts):
        placed = None
    if placed is None and len(acts) == 20:
        queues: dict[tuple, list[dict]] = defaultdict(list)
        picks_seen: Counter = Counter()
        for a in acts:
            if a["type"] == "pick":
                picks_seen[a["side"]] += 1
                phase = 1 if picks_seen[a["side"]] <= 3 else 2
            else:
                phase = 1 if a["_seq"] <= 6 else 2
            queues[(a["type"], a["side"], phase)].append(a)
        placed = []
        for n, (typ, side) in enumerate(slots):
            q = queues[(typ, side, 1 if n < 12 else 2)]
            if not q:
                return None
            placed.append(q.pop(0))
    if placed is None:
        return None
    placed = [{"type": a["type"], "side": a["side"], "champion": a["champion"]} for a in placed]
    for side in ("blue", "red"):
        pick_slots = [n for n, a in enumerate(placed) if a["type"] == "pick" and a["side"] == side]
        missing = [n for n in pick_slots if placed[n]["champion"] is None]
        if not missing:
            continue
        undrafted = {c for c in rosters.get(side, []) if c} - {placed[n]["champion"] for n in pick_slots}
        if missing != [pick_slots[-1]] or len(undrafted) != 1:
            return None
        placed[pick_slots[-1]]["champion"] = undrafted.pop()
    return placed


# ---------------------------------------------------------------- main build

def collect(champs: Champions, oe: dict) -> tuple[list[dict], dict]:
    """Parse stored series into game records (before Fearless and roles are settled)."""
    games, fearless_votes = [], defaultdict(Counter)
    skipped = Counter()
    skipped_examples: dict[str, list[str]] = {}
    for rec in stored_states():
        row, st = rec["series"], rec["state"]
        tname = row["tournament"]["name"]
        league = config.league_of(tname)
        if not league:
            continue
        event, stage = parse_tournament(tname)
        tkey = row["tournament"]["id"]
        prior_picks: dict[str, list[str]] = defaultdict(list)
        wins: Counter = Counter()
        series_repeat = None  # None: one game only; else 'same' / 'cross' / 'clean'
        for g in sorted(st["games"], key=lambda g: g["sequenceNumber"]):
            if not g.get("finished") or len(g["teams"]) != 2:
                continue
            side_of = {t["id"]: t["side"].lower() for t in g["teams"]}
            if sorted(side_of.values()) != ["blue", "red"]:
                skipped["sides"] += 1
                continue
            team = {t["side"].lower(): t for t in g["teams"]}
            for t in g["teams"]:  # a listed substitute who did not play has no champion
                if len(t["players"]) > 5:
                    t["players"] = [p for p in t["players"] if p.get("character")]
            winners = [t for t in g["teams"] if t["won"]]
            picks_by_team = {t["id"]: [champs.id(p["character"]["name"]) if p.get("character") else None
                                       for p in t["players"]] for t in g["teams"]}
            acts = order_actions(g["draftActions"], side_of, champs,
                                 {side: picks_by_team[t["id"]] for side, t in team.items()})
            # GRID sometimes leaves one player's champion blank; the draft still has the pick.
            if acts is not None:
                for side, t in team.items():
                    roster = picks_by_team[t["id"]]
                    blanks = [i for i, c in enumerate(roster) if c is None]
                    extra = {a["champion"] for a in acts if a["type"] == "pick" and a["side"] == side} - set(roster)
                    if len(blanks) == 1 and len(extra) == 1:
                        cid = extra.pop()
                        roster[blanks[0]] = cid
                        t["players"][blanks[0]]["character"] = {"name": cid}
            # Fearless evidence: did anyone repick a champion picked earlier in the series?
            if any(prior_picks.values()):
                kind = "clean"
                for tid, picks in picks_by_team.items():
                    other = next(x for x in picks_by_team if x != tid)
                    if set(picks) & set(prior_picks[tid]):
                        kind = "same"
                        break
                    if set(picks) & set(prior_picks[other]):
                        kind = "cross"
                order = {"clean": 0, "cross": 1, "same": 2}
                if series_repeat is None or order[kind] > order[series_repeat]:
                    series_repeat = kind
            prior_snapshot = {tid: list(v) for tid, v in prior_picks.items()}
            wins_before = dict(wins)
            for tid, picks in picks_by_team.items():
                prior_picks[tid].extend(c for c in picks if c)
            if len(winners) == 1:
                wins[winners[0]["id"]] += 1

            reason = None
            if acts is None:
                reason = "draft order"
            elif len(winners) != 1:
                reason = "no winner"
            elif not all(len(t["players"]) == 5 for t in g["teams"]) or any(None in v for v in picks_by_team.values()):
                reason = "roster"
            elif any({a["champion"] for a in acts if a["type"] == "pick" and a["side"] == side}
                     != set(picks_by_team[team[side]["id"]]) for side in ("blue", "red")):
                reason = "picks differ from roster"
            elif len(named := [a["champion"] for a in acts if a["champion"]]) != len(set(named)):
                reason = "duplicate champion"
            if reason:
                skipped[reason] += 1
                skipped_examples.setdefault(reason, []).append(f"{row['id']}-{g['sequenceNumber']}")
                continue

            rid = riot_id(g)
            backfill = oe.get(backfill_key(row["id"], g))
            patch = norm_patch((g.get("titleVersion") or {}).get("name")) or norm_patch(backfill and backfill["patch"])
            started = g.get("startedAt") or row["startTimeScheduled"]
            games.append({
                "id": f"{row['id']}-{g['sequenceNumber']}",
                "seriesId": row["id"],
                "gameNumber": g["sequenceNumber"],
                "riotGameId": rid,
                "league": league,
                "event": event,
                "stage": stage,
                "date": started[:10],
                "patch": patch,
                "format": row["format"]["nameShortened"],
                "_tournament": tkey,
                "_teams": team,
                "_prior": prior_snapshot,
                "_winsBefore": wins_before,
                "_oe": backfill,
                "winner": winners[0]["side"].lower(),
                "actions": acts,
            })
        if series_repeat is not None:
            fearless_votes[tkey][series_repeat] += 1
    log(f"games: {len(games)} kept, skipped {dict(skipped)}; e.g. { {k: v[:3] for k, v in skipped_examples.items()} }")
    return games, fearless_votes


def fearless_by_tournament(votes: dict, events: dict[str, str]) -> dict[str, str]:
    """Mode per tournament id. A tournament with no multi-game series (all Bo1) takes the mode
    of the other stages of the same event, since a Bo1 says nothing about Fearless."""
    out = {}
    for tkey, c in votes.items():
        n = sum(c.values())
        if c["same"] > 0.1 * n:
            out[tkey] = "none"
        elif c["cross"] > 0.1 * n:
            out[tkey] = "soft"
        else:
            out[tkey] = "hard"
    by_event: dict[str, Counter] = defaultdict(Counter)
    for tkey, mode in out.items():
        by_event[events[tkey]][mode] += 1
    for tkey, event in events.items():
        if tkey not in out and by_event[event]:
            out[tkey] = by_event[event].most_common(1)[0][0]
    return out


def assign_roles(games: list[dict], champs: Champions) -> None:
    players_meta = json.loads(config.PLAYERS.read_text()) if config.PLAYERS.exists() else {}
    champ_role: dict[str, Counter] = defaultdict(Counter)
    player_role: dict[str, Counter] = defaultdict(Counter)
    labelled = 0
    # Pass 1: Oracle's Elixir positions, matched on side + champion.
    for g in games:
        g["_roles"] = {}
        oe = g["_oe"]
        if not oe:
            continue
        pos = {(side, champs.id(ch)): role for side, role, ch, _ in oe["players"]}
        got = {}
        for side, t in g["_teams"].items():
            for p in t["players"]:
                r = pos.get((side, champs.id(p["character"]["name"])))
                if r:
                    got[p["id"]] = r
        if len(got) == 10 and all(sorted(r for pid, r in got.items() if pid in {p["id"] for p in t["players"]}) == sorted(ROLES)
                                  for t in g["_teams"].values()):
            g["_roles"] = got
            labelled += 1
            for side, t in g["_teams"].items():
                for p in t["players"]:
                    champ_role[champs.id(p["character"]["name"])][got[p["id"]]] += 1
                    player_role[p["id"]][got[p["id"]]] += 1
    # Pass 2: everything else, by the most likely assignment.
    guessed = 0
    for g in games:
        if g["_roles"]:
            continue
        guessed += 1
        for t in g["_teams"].values():
            ps = t["players"]
            best, best_score = None, -math.inf
            for perm in itertools.permutations(ROLES):
                s = 0.0
                for p, r in zip(ps, perm):
                    c = champ_role[champs.id(p["character"]["name"])]
                    s += math.log((c[r] + 1) / (sum(c.values()) + 5))
                    h = player_role[p["id"]]
                    s += 1.5 * math.log((h[r] + 0.5) / (sum(h.values()) + 2.5))
                    meta_roles = {GRID_ROLE.get(x["name"].lower()) for x in (players_meta.get(p["id"]) or {}).get("roles") or []}
                    if r in meta_roles:
                        s += 1.0
                if s > best_score:
                    best, best_score = perm, s
            for p, r in zip(ps, best):
                g["_roles"][p["id"]] = r
    log(f"roles: {labelled} games from Oracle's Elixir, {guessed} inferred")


def finish(games: list[dict], fearless: dict[str, str], champs: Champions) -> list[dict]:
    teams_meta = json.loads(config.TEAMS.read_text()) if config.TEAMS.exists() else {}
    # Presence per patch.
    patch_games, patch_seen = Counter(), defaultdict(Counter)
    for g in games:
        if g["patch"]:
            patch_games[g["patch"]] += 1
            for a in g["actions"]:
                if a["champion"]:
                    patch_seen[g["patch"]][a["champion"]] += 1
    out = []
    for g in games:
        mode = fearless.get(g["_tournament"], "none")
        side_team = g["_teams"]
        unavailable = {"blue": [], "red": []}
        if mode != "none":
            all_prior = sorted({c for v in g["_prior"].values() for c in v})
            for side, t in side_team.items():
                unavailable[side] = all_prior if mode == "hard" else sorted(set(g["_prior"].get(t["id"], [])))
        teams_out = {}
        for side, t in side_team.items():
            meta = teams_meta.get(t["id"]) or {}
            players = sorted(
                ({"name": p["name"], "role": g["_roles"][p["id"]], "champion": champs.id(p["character"]["name"])}
                 for p in t["players"]),
                key=lambda p: ROLES.index(p["role"]),
            )
            teams_out[side] = {
                "id": t["id"],
                "name": meta.get("name") or t["name"],
                "short": meta.get("nameShortened") or t["name"],
                "logo": meta.get("logoUrl") or None,
                "color": meta.get("colorPrimary") or None,
                "players": players,
            }
        presence = {}
        if g["patch"]:
            n = patch_games[g["patch"]]
            presence = {a["champion"]: round(patch_seen[g["patch"]][a["champion"]] / n, 3)
                        for a in g["actions"] if a["champion"]}
        out.append({
            "id": g["id"], "seriesId": g["seriesId"], "gameNumber": g["gameNumber"], "riotGameId": g["riotGameId"],
            "league": g["league"], "event": g["event"], "stage": g["stage"], "date": g["date"], "patch": g["patch"],
            "format": g["format"], "fearless": mode,
            "scoreBefore": {side: g["_winsBefore"].get(t["id"], 0) for side, t in side_team.items()},
            "winner": g["winner"],
            "blue": teams_out["blue"], "red": teams_out["red"],
            "actions": g["actions"],
            "unavailable": unavailable,
            "patchPresence": presence,
        })
    return sorted(out, key=lambda g: (g["date"], g["id"]))


def write_daily(games: list[dict]) -> dict:
    path = config.WEB_DATA / "daily.json"
    # Local date: the first build fixes the epoch, so puzzle #1 is the day the site was built.
    today = date.today()
    daily = json.loads(path.read_text()) if path.exists() else {"epoch": today.isoformat(), "puzzles": []}
    by_id = {g["id"]: g for g in games}
    used = {p["game"] for p in daily["puzzles"]}
    pool = sorted(g["id"] for g in games if g["id"] not in used)
    last = date.fromisoformat(daily["puzzles"][-1]["date"]) if daily["puzzles"] else date.fromisoformat(daily["epoch"]) - timedelta(days=1)
    d = last + timedelta(days=1)
    while d <= today + timedelta(days=DAILY_AHEAD_DAYS) and pool:
        rng = random.Random(f"draftdle-daily-{d.isoformat()}")
        gid = pool.pop(rng.randrange(len(pool)))
        steps = [i for i, a in enumerate(by_id[gid]["actions"]) if a["champion"]]
        daily["puzzles"].append({"number": len(daily["puzzles"]) + 1, "date": d.isoformat(), "game": gid, "step": rng.choice(steps)})
        d += timedelta(days=1)
    path.write_text(json.dumps(daily, indent=1))
    return daily


def main() -> None:
    dd = ddragon()
    champs = Champions(dd)
    oe = json.loads(config.OE_BACKFILL.read_text()) if config.OE_BACKFILL.exists() else {}
    games, votes = collect(champs, oe)
    fearless = fearless_by_tournament(votes, {g["_tournament"]: g["event"] for g in games})
    assign_roles(games, champs)
    out = finish(games, fearless, champs)
    if champs.unknown:
        log(f"WARNING: champion names not in Data Dragon (games skipped or nulled): {dict(champs.unknown)}")

    # Most common role per champion, across all games.
    role_count: dict[str, Counter] = defaultdict(Counter)
    for g in out:
        for side in ("blue", "red"):
            for p in g[side]["players"]:
                role_count[p["champion"]][p["role"]] += 1

    web = config.WEB_DATA
    gdir = web / "games"
    if gdir.exists():
        shutil.rmtree(gdir)
    gdir.mkdir(parents=True)
    for g in out:
        (gdir / f"{g['id']}.json").write_text(json.dumps(g, separators=(",", ":")))
    icon = f"https://ddragon.leagueoflegends.com/cdn/{dd['version']}/img/champion/{{}}.png"
    (web / "champions.json").write_text(json.dumps({"version": dd["version"], "champions": [
        {**c, "role": role_count[c["id"]].most_common(1)[0][0] if role_count[c["id"]] else None,
         "icon": icon.format(c["id"])} for c in dd["champions"]
    ]}, separators=(",", ":")))
    leagues = [l for l in config.LEAGUES if any(g["league"] == l for g in out)]
    (web / "index.json").write_text(json.dumps({
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "dataThrough": max((g["date"] for g in out), default=None),
        "leagues": leagues,
        "years": sorted({int(g["date"][:4]) for g in out}),
        "games": [{"id": g["id"], "league": g["league"], "year": int(g["date"][:4])} for g in out],
    }, separators=(",", ":")))
    daily = write_daily(out)
    by_league = Counter(g["league"] for g in out)
    log(f"wrote {len(out)} games {dict(by_league)}; fearless modes {dict(Counter(fearless.values()))}; "
        f"daily puzzles through {daily['puzzles'][-1]['date'] if daily['puzzles'] else '-'}")


if __name__ == "__main__":
    main()
