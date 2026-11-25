"""Minimal GRID GraphQL client: paced to the Open Access limit (20 requests a minute) and
retrying when GRID says to slow down."""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request

from .config import grid_key

HOST = "https://api-op.grid.gg"
ENDPOINTS = {
    "central": f"{HOST}/central-data/graphql",
    "state": f"{HOST}/live-data-feed/series-state/graphql",
    "stats": f"{HOST}/statistics-feed/graphql",
}
MIN_INTERVAL = 3.2  # seconds between requests: just under 20 a minute
_last = 0.0


class GridError(RuntimeError):
    def __init__(self, errors: list[dict], data: dict | None):
        super().__init__("; ".join(e.get("message", "?") for e in errors)[:500])
        self.errors = errors
        self.data = data


def query(endpoint: str, q: str, variables: dict | None = None, *, allow_partial: bool = False) -> dict:
    """Run a query; returns `data`. With allow_partial, field errors are returned alongside
    the data as data['__errors__'] instead of raising."""
    global _last
    body = json.dumps({"query": q, "variables": variables or {}}).encode()
    for attempt in range(8):
        wait = MIN_INTERVAL - (time.monotonic() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.monotonic()
        req = urllib.request.Request(
            ENDPOINTS[endpoint],
            data=body,
            headers={
                "Content-Type": "application/json",
                "x-api-key": grid_key(),
                "User-Agent": "draftdle-ingest/1.0",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                payload = json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504):
                time.sleep(10 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            time.sleep(10 * (attempt + 1))
            continue
        errors = payload.get("errors") or []
        calm = [e for e in errors if "ENHANCE_YOUR_CALM" in json.dumps(e) or "rate limit" in e.get("message", "").lower()]
        if calm:
            m = re.search(r"PT(\d+)S", json.dumps(calm[0]))
            secs = int(m.group(1)) + 1 if m else 30
            print(f"  rate limited, waiting {secs}s", file=sys.stderr)
            time.sleep(secs)
            continue
        if errors and not allow_partial:
            raise GridError(errors, payload.get("data"))
        data = payload.get("data") or {}
        if errors:
            data["__errors__"] = errors
        return data
    raise RuntimeError("GRID request kept failing")
