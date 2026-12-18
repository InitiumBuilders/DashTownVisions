#!/bin/bash
# One time: create the Vercel project named dash-town and pin this folder to it.
# It adds no domain, sets no environment variable and links no Git repository.
set -u
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$HOME/dash-town" || exit 1
ORG=team_A0jCelFDf9LOEyYE55IiVB1r
if [ -s .vercel/project.json ]; then echo "already pinned: $(cat .vercel/project.json)"; exit 0; fi
if vercel project inspect dash-town --scope sourcecrowd > setup-inspect.txt 2>&1; then
  echo "STOP: a project named dash-town exists already; look at it before adopting it"; head -20 setup-inspect.txt; exit 1
fi
vercel project add dash-town --scope sourcecrowd 2>&1 | grep -v -E '^\s*$' | tail -3
vercel project inspect dash-town --scope sourcecrowd > setup-inspect.txt 2>&1
ID=$(grep -oE 'prj_[A-Za-z0-9]+' setup-inspect.txt | head -1)
case "$ID" in prj_*) ;; *) echo "STOP: no project id came back"; head -20 setup-inspect.txt; exit 1;; esac
grep -v -E '^\s*$' setup-inspect.txt | head -16
mkdir -p .vercel
printf '{"projectId":"%s","orgId":"%s","projectName":"dash-town"}' "$ID" "$ORG" > .vercel/project.json
echo "created dash-town ($ID); this folder is pinned to it"
