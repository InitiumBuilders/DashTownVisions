#!/usr/bin/env bash
# Draws og.jpg from the engine and the saved chain data. One browser at a time on this machine: the run goes through the shared lock.
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
DT_FIXTURE=1 DT_TOOLS=1 node tools/serve.cjs 4821 > /dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
${DT_LOCK:+node "$DT_LOCK" run "DashSupport.Team MAIN (fork)" --} node tools/og.cjs > og.log 2>&1
echo "exit $?" >> og.log
tail -n 5 og.log; ls -la og.jpg 2>/dev/null
