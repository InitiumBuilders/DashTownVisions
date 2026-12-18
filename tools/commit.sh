#!/bin/bash
# Commit everything in this folder with the message in the file given.
# It uses the Git identity this machine already has.
set -u
cd "$HOME/dash-town" || exit 1
[ -s "${1:-}" ] || { echo "usage: commit.sh <message file>"; exit 64; }
[ -d .git ] || git init -q -b main
git add -A
git commit -q -F "$1" && git log --oneline | head -3
