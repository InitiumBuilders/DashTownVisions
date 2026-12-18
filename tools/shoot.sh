#!/usr/bin/env bash
# Pictures of the page at desktop, tablet and phone size. One browser at a time on this machine: the run goes through the shared lock.
# The local run reads saved chain data. Set DT_URL to shoot another address, such as the live site.
# usage: bash tools/shoot.sh <tag> [d|t|m, any mix]     with PLAN=1, NOGL=1, REDUCE=1, W= and H=, ONLY= as tools/shoot.cjs explains
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
DT_FIXTURE=1 node tools/serve.cjs 4821 > /dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
DT_URL="${DT_URL:-http://127.0.0.1:4821/}" ${DT_LOCK:+node "$DT_LOCK" run "DashSupport.Team MAIN (fork)" --} node tools/shoot.cjs "$@" > shots.log 2>&1
echo "exit $?" >> shots.log
tail -n 10 shots.log
