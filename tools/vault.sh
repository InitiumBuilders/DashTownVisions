#!/usr/bin/env bash
# Copy the site's source into the private backup vault, commit it there, and push it when that is safe.
# No rebase. The push happens only when origin has nothing this copy lacks and every waiting commit is this site's:
# the vault is shared, and commits other sessions left unpushed are theirs to push, or August's.
# The commit uses the Git identity this machine already has.
# usage: vault.sh <file holding the commit message>
set -e
[ -s "$1" ] || { echo "usage: vault.sh <file holding the commit message>"; exit 1; }
grep -q '^Co-Authored-By: ' "$1" || { echo "the message has no Co-Authored-By line: nothing committed"; exit 1; }
V=~/Backups; D=$V/dash-town; S=~/dash-town
[ -d "$V/.git" ] || { echo "no vault at $V"; exit 1; }
mkdir -p "$D"
rsync -a --delete --exclude .git --exclude .vercel --exclude shots --exclude node_modules \
  --exclude '*.log' --exclude setup-inspect.txt --exclude 'film/*.mp4' "$S/" "$D/"
cd "$V"
git add dash-town
N=$(git status --short -- dash-town | wc -l)
echo "files staged: $N"
if [ "$N" != 0 ]; then git commit -q -F "$1" -- dash-town; fi
git fetch -q origin
BEHIND=$(git rev-list --count master..origin/master)
AHEAD=$(git rev-list --count origin/master..master)
OTHERS=$(git log --format=%h origin/master..master -- . ':(exclude)dash-town' | wc -l)
if [ "$BEHIND" != 0 ]; then
  echo "origin has $BEHIND commit(s) this copy lacks: committed here, NOT pushed"
elif [ "$AHEAD" = 0 ]; then
  echo "nothing to push"
elif [ "$OTHERS" != 0 ]; then
  echo "the vault holds $OTHERS unpushed commit(s) of other work, the oldest from $(git log origin/master..master --format=%ad --date=short | tail -n 1): this copy is committed here, NOT pushed"
else
  echo "pushing $AHEAD commit(s), each of them this site's copy"
  git push -q origin master
fi
git log --oneline -1 | cut -c1-100
git status -sb | head -1
