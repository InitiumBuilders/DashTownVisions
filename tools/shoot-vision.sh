#!/usr/bin/env bash
# Pictures and a layout audit of /vision at desktop and phone size, served locally with the same clean URLs as Vercel.
# usage: bash tools/shoot-vision.sh <tag> [d|m]
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
node tools/serve.cjs 4822 > /dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
DT_URL="http://127.0.0.1:4822/" timeout 300 node tools/shoot-vision.cjs "$@"
