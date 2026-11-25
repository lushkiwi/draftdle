from pipeline import build

CHAMPS = build.Champions({"version": "x", "champions": [
    {"id": n.replace(" ", "").replace("'", ""), "name": n, "tags": []}
    for n in ["Aatrox", "Ahri", "Kalista", "Senna", "Ashe", "Vi", "Varus", "Rell", "Taliyah", "Jax",
              "Twisted Fate", "Renekton", "Orianna", "Lucian", "Karma", "Rakan", "Miss Fortune",
              "Alistar", "Akali", "Nocturne", "Udyr"]
]})
SIDES = {"B": "blue", "R": "red"}
SIDE_OF = {"B": "blue", "R": "red"}


def raw(seq):
    """seq: list of (type, side letter, champion name), numbered 1..n in order."""
    return [{"sequenceNumber": str(i + 1), "type": t, "drafter": {"id": s}, "draftable": {"name": c}}
            for i, (t, s, c) in enumerate(seq)]


STANDARD = [
    ("ban", "B", "Aatrox"), ("ban", "R", "Ahri"), ("ban", "B", "Kalista"), ("ban", "R", "Senna"),
    ("ban", "B", "Ashe"), ("ban", "R", "Vi"),
    ("pick", "B", "Varus"), ("pick", "R", "Rell"), ("pick", "R", "Taliyah"), ("pick", "B", "Jax"),
    ("pick", "B", "Twisted Fate"), ("pick", "R", "Renekton"),
    ("ban", "R", "Orianna"), ("ban", "B", "Lucian"), ("ban", "R", "Karma"), ("ban", "B", "Rakan"),
    ("pick", "R", "Miss Fortune"), ("pick", "B", "Alistar"), ("pick", "B", "Akali"), ("pick", "R", "Nocturne"),
]
ROSTERS = {
    "blue": ["Varus", "Jax", "TwistedFate", "Alistar", "Akali"],
    "red": ["Rell", "Taliyah", "Renekton", "MissFortune", "Nocturne"],
}


def names(acts):
    return [a["champion"] for a in acts]


def test_standard_draft_kept_in_order():
    acts = build.order_actions(raw(STANDARD), SIDE_OF, CHAMPS, ROSTERS)
    assert names(acts) == [CHAMPS.id(c) for _, _, c in STANDARD]


def test_red_first_selection():
    flipped = [(t, "R" if s == "B" else "B", c) for t, s, c in STANDARD]
    rosters = {"blue": ROSTERS["red"], "red": ROSTERS["blue"]}
    acts = build.order_actions(raw(flipped), SIDE_OF, CHAMPS, rosters)
    assert acts[0]["side"] == "red" and acts[6] == {"type": "pick", "side": "red", "champion": "Varus"}


def test_swapped_sequence_numbers_are_repaired():
    swapped = STANDARD[:11] + [STANDARD[12], STANDARD[11]] + STANDARD[13:]  # ban before last phase-1 pick
    acts = build.order_actions(raw(swapped), SIDE_OF, CHAMPS, ROSTERS)
    assert names(acts) == [CHAMPS.id(c) for _, _, c in STANDARD]


def test_missing_ban_becomes_null():
    acts = build.order_actions(raw(STANDARD[:2] + STANDARD[3:]), SIDE_OF, CHAMPS, ROSTERS)
    assert acts[2] == {"type": "ban", "side": "blue", "champion": None}
    assert acts[3]["champion"] == "Senna"


def test_missing_last_pick_restored_from_roster():
    acts = build.order_actions(raw(STANDARD[:19]), SIDE_OF, CHAMPS, ROSTERS)
    assert acts[19] == {"type": "pick", "side": "red", "champion": "Nocturne"}


def test_missing_middle_pick_rejected():
    assert build.order_actions(raw(STANDARD[:7] + STANDARD[8:]), SIDE_OF, CHAMPS, ROSTERS) is None


def test_parse_tournament():
    assert build.parse_tournament("LCK - Split 2 2025 (Regular Season: Regular Season)") == ("LCK Split 2 2025", "Regular Season")
    assert build.parse_tournament("MSI - MSI 2024 (Bracket Stage: Playoffs)") == ("MSI 2024", "Bracket Stage: Playoffs")
    assert build.parse_tournament("Worlds - 2026 (Knockouts: Knockouts)") == ("Worlds 2026", "Knockouts")
    assert build.parse_tournament("LCK - LCK Cup 2025 (Groups: Group Baron)") == ("LCK Cup 2025", "Groups: Group Baron")
    assert build.parse_tournament(
        "LPL - Split 1 2026 (Playoffs Play-in: Knights Rivals: Playoffs Play-in: Knights Rivals)"
    ) == ("LPL Split 1 2026", "Playoffs Play-in: Knights Rivals")


def test_norm_patch():
    assert build.norm_patch("14.01") == "14.1"
    assert build.norm_patch("16.20") == "16.20"
    assert build.norm_patch("") is None


def test_league_filter():
    from pipeline.config import league_of
    assert league_of("LTA North - Split 2 2025 (Round 1: Round 1)") == "LCS"
    assert league_of("LCS - Promotion 2026 (Regional Qualifier: Regional Championship)") is None
    assert league_of("LTA South - Split 2 2025 (Round 1: Round 1)") is None
    assert league_of("KeSPA Cup 2025") is None
