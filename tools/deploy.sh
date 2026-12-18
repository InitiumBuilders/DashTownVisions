#!/bin/bash
# Deploy this folder to its Vercel project, then check the live site against the files here.
# A green deploy is not proof, so the seven files that make the site are compared byte for byte.
set -u
export PATH="$HOME/.hermes/node/bin:$HOME/.local/bin:$PATH"
cd "$HOME/dash-town" || exit 1
[ -s .vercel/project.json ] || { echo "STOP: run tools/vercel-setup.sh first"; exit 1; }
grep -q '"projectName":"dash-town"' .vercel/project.json || { echo "STOP: this folder is pinned to another project"; exit 1; }
MARK=$(git rev-parse --short HEAD 2>/dev/null || echo nogit)
# the films: every copy film/films.txt lists is here and whole before anything is uploaded (tools/film.sh makes them)
[ -s film/films.txt ] || { echo "STOP: film/films.txt is missing; run tools/film.sh"; exit 1; }
while read -r f b h d n; do
  [ -f "film/$f" ] || { echo "STOP: film/$f is missing; run tools/film.sh"; exit 1; }
  [ "$(sha256sum "film/$f" | cut -c1-64)" = "$h" ] || { echo "STOP: film/$f is not the copy film/films.txt lists"; exit 1; }
done < film/films.txt
SITE=https://www.dash.town
exec > >(tee deploy.log) 2>&1
echo "== deploy $MARK $(date -u +%FT%TZ)"
# One upload, and one more if the first fails. A failed upload stops here, because there is nothing new to check.
up() { OUT=$(vercel --scope sourcecrowd deploy --prod --yes 2>&1); echo "$OUT" | grep -v -E '^\s*$' | tail -6; echo "$OUT" | grep -q -E 'Production|Aliased'; }
if ! up; then
  echo "the upload failed; one more try in 15 seconds"; sleep 15
  up || { echo "NOT DEPLOYED: the upload failed twice, and the live site is unchanged."; echo "== deploy end $(date -u +%FT%TZ)"; exit 1; }
fi
sum() { sha256sum | cut -c1-16; }
# local file:live address. The not-found page is asked for at an address that does not exist, the way a visitor meets it.
PAIRS="index.html:/ js/film.js:/js/film.js js/dash-town.js:/js/dash-town.js js/site.js:/js/site.js js/round.js:/js/round.js css/town.css:/css/town.css js/lost.js:/js/lost.js 404.html:/no-such-street vision.html:/vision css/vision.css:/css/vision.css js/vision.js:/js/vision.js css/read.css:/css/read.css data/rings.json:/data/rings.json data/chapters.json:/data/chapters.json"
WANT=""; for p in $PAIRS; do WANT="$WANT$(sum < "${p%%:*}") "; done; WANT="${WANT% }"
OK=0
for i in $(seq 1 12); do
  GOT=""; for p in $PAIRS; do GOT="$GOT$(curl -s -m 20 "$SITE${p##*:}?v=$MARK-$i" | sum) "; done; GOT="${GOT% }"
  echo "  try $i: live [$GOT]"
  if [ "$GOT" = "$WANT" ]; then OK=1; echo "  the page files match"; break; fi
  sleep 6
done
# each film answers in pieces, with its own type, and is the whole file
FILMS=1
while read -r f b h d n; do
  H=$(curl -s -o /dev/null -m 30 -r 0-1023 -D - "$SITE/film/$f?v=$MARK" | tr -d '\r')
  code=$(echo "$H" | head -n 1 | cut -d' ' -f2); total=$(echo "$H" | grep -i '^content-range:' | sed 's#.*/##'); type=$(echo "$H" | grep -i '^content-type:' | cut -d' ' -f2)
  echo "  film/$f -> $code $type $total of $b"
  [ "$code" = 206 ] && [ "$total" = "$b" ] || FILMS=0
done < film/films.txt
# the recordings on /vision: each answers in pieces, as audio, and is the whole file
for f in audio/*.mp3; do
  b=$(stat -c %s "$f"); H=$(curl -s -o /dev/null -m 30 -r 0-1023 -D - "$SITE/$f?v=$MARK" | tr -d '\r')
  code=$(echo "$H" | head -n 1 | cut -d' ' -f2); total=$(echo "$H" | grep -i '^content-range:' | sed 's#.*/##'); type=$(echo "$H" | grep -i '^content-type:' | cut -d' ' -f2)
  echo "  $f -> $code $type $total of $b"
  [ "$code" = 206 ] && [ "$total" = "$b" ] || FILMS=0
done
if [ "$OK" = 1 ] && [ "$FILMS" = 1 ]; then echo "LIVE MATCHES $MARK [$WANT]"
elif [ "$OK" = 1 ]; then echo "NOT VERIFIED: a film on the live site is missing or not whole"
else echo "NOT VERIFIED: the live files differ from this folder (want [$WANT])"; fi
curl -s -I -m 20 "$SITE/" | grep -i -E '^(HTTP|content-security-policy|x-frame-options|x-content-type-options|referrer-policy)' | cut -c1-150
for p in kit/dava-dark.css kit/dava-dark.js kit/dava-light.js kit/fonts/sora-var-latin.woff2 favicon.svg; do
  echo "  $p -> $(curl -s -o /dev/null -m 20 -w '%{http_code} %{size_download}' "$SITE/$p")"
done
# the two readers: each answers with the chain's own numbers, or says it could not read them
for a in gov chain; do
  echo "  /api/$a -> $(curl -s -m 40 -o /dev/null -w '%{http_code} %{size_download}' "$SITE/api/$a")"
done
echo "== deploy end $(date -u +%FT%TZ)"
