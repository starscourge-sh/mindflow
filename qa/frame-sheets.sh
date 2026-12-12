#!/bin/bash
# Contact sheets from the frames a run left (qa/gate.sh, or any probe run with QA_FRAMES=<folder>): 3 x 3 frames per
# sheet, in time order, named <probe>-NN.jpg in <folder>/sheets, to be read by eye.
#   qa/frame-sheets.sh <frames folder>
set -u
top=${1:?usage: qa/frame-sheets.sh <frames folder>}
mkdir -p "$top/sheets"
for dir in "$top"/*/; do
  probe=$(basename "$dir"); [ "$probe" = sheets ] && continue
  ls "$dir"*.jpg >/dev/null 2>&1 || continue
  # Each frame fitted into one 800 x 500 box first: a window resized mid-run changes the frames' size, and one tile
  # filter over frames of two sizes starts again and keeps only the last few (13 Dec: 8 frames gave a sheet of 2).
  fit=$(mktemp -d "${TMPDIR:-/tmp}/sheets.XXXXXX")
  for f in "$dir"*.jpg; do
    ffmpeg -hide_banner -loglevel error -y -i "$f" -vf "scale=800:500:force_original_aspect_ratio=decrease,pad=800:500:(ow-iw)/2:(oh-ih)/2:color=gray" -q:v 4 "$fit/$(basename "$f")" </dev/null
  done
  # No sound, no screen; it ends when the frames do.
  ffmpeg -hide_banner -loglevel error -y -framerate 1 -pattern_type glob -i "$fit/*.jpg" \
    -vf "tile=3x3:padding=6:color=gray" -q:v 4 "$top/sheets/$probe-%02d.jpg" </dev/null
  rm -rf "$fit"
done
