#!/usr/bin/env bash
# Press every button on the page and check that each does what its label says.
# The local run reads saved chain data, so it gives the same answer every time. Set DT_URL to check the live site.
# One browser at a time on this machine: the run goes through the shared lock.
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
DT_FIXTURE=1 node tools/serve.cjs 4821 > /dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
DT_URL="${DT_URL:-http://127.0.0.1:4821/}" ${DT_LOCK:+node "$DT_LOCK" run "DashSupport.Team MAIN (fork)" --} node tools/smoke.cjs > smoke.log 2>&1
echo "exit $?" >> smoke.log
tail -n 26 smoke.log
