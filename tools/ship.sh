#!/usr/bin/env bash
# One ship: check the local copy, commit, deploy, then check the live site. It stops at the first step that fails.
# usage: bash tools/ship.sh <commit message file>
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
[ -s "${1:-}" ] || { echo "usage: bash tools/ship.sh <commit message file>"; exit 1; }
bash tools/smoke.sh | tail -n 4
grep -q '^SMOKE OK' smoke.log || { echo "STOPPED: the local copy fails the button check, nothing was committed"; exit 1; }
bash tools/commit.sh "$1" || { echo "STOPPED: the commit failed"; exit 1; }
bash tools/deploy.sh
grep -q '^LIVE MATCHES' deploy.log || { echo "STOPPED: the live site does not match this folder"; exit 1; }
DT_URL=https://www.dash.town/ bash tools/smoke.sh | tail -n 16
grep -q '^SMOKE OK' smoke.log && echo "SHIPPED AND CHECKED $(git rev-parse --short HEAD)" || { echo "LIVE CHECK FAILED: read smoke.log"; exit 1; }
