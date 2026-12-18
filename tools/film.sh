#!/usr/bin/env bash
# Make the web copies of August's film from his two originals, then write film/films.txt.
#   wide: DASHTOWN_landscape_16x9_v1.mp4 (1920x1080)   tall: DASHTOWN_portrait_9x16_v1.mp4 (1080x1920)
# Every frame and the soundtrack are kept. The soundtrack is copied as it is. The pictures are re-encoded:
# H.264 for every browser, and AV1, a third of the size, for the browsers and devices that play it well.
# Measured on the hardest stretches (map pins, the Townhall rings) and compared frame by frame before use.
#   bash tools/film.sh            all four films and both posters
#   bash tools/film.sh posters    the posters only
set -u
SRC_DIR="${FILM_SRC:-$HOME/Downloads}"
WIDE="$SRC_DIR/DASHTOWN_landscape_16x9_v1.mp4"
TALL="$SRC_DIR/DASHTOWN_portrait_9x16_v1.mp4"
cd "$(dirname "$0")/.." || exit 1
[ -f tools/local.env ] && . tools/local.env   # this machine only: DT_PLAYWRIGHT, DT_LOCK (never committed)
mkdir -p film
for f in "$WIDE" "$TALL"; do [ -f "$f" ] || { echo "MISSING ORIGINAL $f"; exit 1; }; done
COLOR="-colorspace bt709 -color_primaries bt709 -color_trc bt709"

poster() {  # the film's own last title card, held at 177 seconds
  ffmpeg -v error -y -ss 177 -i "$1" -frames:v 1 -q:v 3 "film/$2"
}
avc() {
  ffmpeg -v error -y -i "$1" -map 0:v:0 -map 0:a:0 -c:v libx264 -preset veryslow -crf 24 -profile:v high -level:v 4.1 \
    -pix_fmt yuv420p -g 90 -keyint_min 30 $COLOR -tag:v avc1 -c:a copy -movflags +faststart "film/$2.part.mp4" \
    && mv "film/$2.part.mp4" "film/$2"
}
av1() {
  ffmpeg -v error -y -i "$1" -map 0:v:0 -map 0:a:0 -c:v libsvtav1 -preset 5 -crf 34 -g 90 -pix_fmt yuv420p10le \
    -svtav1-params tune=0 $COLOR -c:a copy -movflags +faststart "film/$2.part.mp4" 2>/dev/null \
    && mv "film/$2.part.mp4" "film/$2"
}

poster "$WIDE" dashtown-wide-v1.jpg
poster "$TALL" dashtown-tall-v1.jpg
if [ "${1:-}" != posters ]; then
  echo "h264 $(date +%T)"
  avc "$WIDE" dashtown-wide-v1.mp4 & A=$!
  avc "$TALL" dashtown-tall-v1.mp4 & B=$!
  wait $A $B
  echo "av1 wide $(date +%T)"; av1 "$WIDE" dashtown-wide-v1-av1.mp4
  echo "av1 tall $(date +%T)"; av1 "$TALL" dashtown-tall-v1-av1.mp4
fi
echo "done $(date +%T)"
# the list the deploy checks against: name, bytes, sha256, seconds, frames
: > film/films.txt
for f in film/*.mp4 film/*.jpg; do
  case "$f" in *.part.mp4) continue;; esac
  b=$(stat -c %s "$f"); h=$(sha256sum "$f" | cut -c1-64)
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" 2>/dev/null)
  n=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$f" 2>/dev/null)
  echo "$(basename "$f") $b $h ${d:-0} ${n:-0}" >> film/films.txt
done
cat film/films.txt
