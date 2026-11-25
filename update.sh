#!/usr/bin/env bash
# Pull new pro games from GRID, rebuild the game data and the site.
# Needs GRID_API_KEY in .env or the environment.
set -euo pipefail
cd "$(dirname "$0")"
python3 -m pipeline.sync
python3 -m pipeline.build
(cd web && npm run build)
echo "Site built in web/dist"
