#!/bin/bash
# The gate, in one batch. Run after a build into out-gate:
#   qa/solo.sh ./node_modules/.bin/electron-vite build --outDir out-gate
#   qa/gate.sh [out-dir]       one "<probe>: N passed, M failed, exit X" line each, then "gate: N probes, M red"
# Three parts, each timed:
#   1. the standing set (qa/standing.txt) on the sandbox, three at a time (GATE_LANES);
#   2. the owner setup (qa/standing-owner.txt, at most 8): the same journeys as the owner has the app ("+owner");
#      GATE_OWNER=0 skips it; GATE_OWNER=instead runs those journeys only this way, not on the sandbox too;
#   3. the dev check: one probe (GATE_DEV, default see-through, which walks every page) with its windows served by a
#      dev server, React in development with StrictMode ("+dev"); GATE_DEV=none skips it.
# A red probe is rerun once alone before it counts (a busy Mac makes a click time out).
# Every probe leaves a frame of the main window every 2 seconds in $GATE_FRAMES/<probe> (GATE_FRAMES=none: none), and
# qa/frame-sheets.sh lays them out as contact sheets afterwards, to be read by eye for what no check asks about (the
# owner, 13 Dec). Kept in qa/local.noindex/frames/<when>, outside git and Spotlight; delete old ones freely.
root=$(cd "$(dirname "$0")/.." && pwd); out=${1:-out-gate}
frames=${GATE_FRAMES:-$root/qa/local.noindex/frames/gate-$(date +%Y%m%d-%H%M)}
# Cleaned as each gate starts: the pictures only for the newest gate, the sheets for the newest 3 (about 3 MB each),
# nothing older than 7 days. A gate's pictures come to about 0.5 GB (55 probes, 30 to 60 pictures each, 220 KB).
mkdir -p "$root/qa/local.noindex/frames"
find "$root/qa/local.noindex/frames" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
ls -dt "$root"/qa/local.noindex/frames/gate-* 2>/dev/null | tail -n +3 | while read -r old; do rm -rf "$old"; done
ls -dt "$root"/qa/local.noindex/frames/gate-* 2>/dev/null | while read -r old; do find "$old" -mindepth 1 -maxdepth 1 -type d ! -name sheets -exec rm -rf {} +; done
export root out frames
# A line may carry settings after the probe's name ("together-actions QA_ONLY=menu"): each word reaches run-one.sh,
# and its pictures get a folder of their own ("together-actions-QA_ONLY-menu").
one() {
  local shots=() name
  name=$(echo "$*" | tr -c 'A-Za-z0-9+_\n' '-')
  shots=("QA_FRAMES=$frames/$name"); [ "$frames" = none ] && shots=("QA_FRAMES=none")
  line=$("$root/qa/run-one.sh" "$out" "$@" "${shots[@]}" 2>&1 | grep -E 'passed,' | head -1)
  case "$line" in *"0 failed, exit 0"*) echo "$line"; return;; esac
  [ "$frames" != none ] && rm -rf "$frames/$name"
  line=$("$root/qa/run-one.sh" "$out" "$@" "${shots[@]}" 2>&1 | grep -E 'passed,' | head -1)
  [ -n "$line" ] || line="$*: no result (crashed)"
  echo "$line"
}
export -f one
all=""
part() {
  local name=$1 started res
  shift
  started=$(date +%s)
  res=$("$@")
  echo "$res"
  # Each part's reds count toward the gate's own, the owner setup's and the dev check's as much as the standing set's.
  echo "($name: $(( $(date +%s) - started ))s, $(echo "$res" | grep -E 'passed,|no result' | grep -vc '0 failed, exit 0') red)"
  all="$all"$'\n'"$res"
}
# A line of either list may carry settings after the probe's name ("gestures QA_ONLY=lists"): "+owner" goes on the name.
# GATE_OWNER=instead: the owner list's journeys run only as the owner has the app, not twice (no longer than today).
skip='^$'; [ "${GATE_OWNER:-1}" = instead ] && skip="^($(grep -vE '^(#|$)' "$root/qa/standing-owner.txt" | sed 's/+book$//' | paste -sd '|' -))(\+book)?$"
export skip
standing() { grep -vE '^(#|$)' "$root/qa/standing.txt" | grep -vE "$skip" | xargs -P "${GATE_LANES:-3}" -I{} bash -c 'one {}'; }
owner() { grep -vE '^(#|$)' "$root/qa/standing-owner.txt" | sed -E 's/\+book$//; s/^([^ ]+)/\1+owner/' | xargs -P "${GATE_LANES:-3}" -I{} bash -c 'one {}'; }
part "standing set" standing
[ "${GATE_OWNER:-1}" != 0 ] && part "owner setup" owner
dev=${GATE_DEV:-see-through}
[ "$dev" != none ] && part "dev check" one "$dev+dev"
res=$(echo "$all" | grep -E 'passed,|no result')
n=$(echo "$res" | wc -l | tr -d ' '); red=$(echo "$res" | grep -vc '0 failed, exit 0')
echo "gate: $n probes, $red red"
[ "$frames" != none ] && [ -d "$frames" ] && "$root/qa/frame-sheets.sh" "$frames" && echo "frames: $frames/sheets"
[ "$red" -eq 0 ]
