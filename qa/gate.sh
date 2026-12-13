#!/bin/bash
# The standing set (qa/standing.txt), in one batch, three at a time (GATE_LANES). Run after a build into out-gate:
#   qa/solo.sh ./node_modules/.bin/electron-vite build --outDir out-gate
#   qa/gate.sh [out-dir]       one "<probe>: N passed, M failed, exit X" line each, then "gate: N probes, M red"
# A red probe is rerun once alone before it counts (a busy Mac makes a click time out).
root=$(cd "$(dirname "$0")/.." && pwd); out=${1:-out-gate}
export root out
# A line may carry settings after the probe's name ("together-actions QA_ONLY=menu"): each word reaches run-one.sh.
one() {
  line=$("$root/qa/run-one.sh" "$out" "$@" 2>&1 | grep -E 'passed,' | head -1)
  case "$line" in *"0 failed, exit 0"*) echo "$line"; return;; esac
  line=$("$root/qa/run-one.sh" "$out" "$@" 2>&1 | grep -E 'passed,' | head -1)
  [ -n "$line" ] || line="$*: no result (crashed)"
  echo "$line"
}
export -f one
res=$(grep -vE '^(#|$)' "$root/qa/standing.txt" | xargs -P "${GATE_LANES:-3}" -I{} bash -c 'one {}')
echo "$res"
n=$(echo "$res" | wc -l | tr -d ' '); red=$(echo "$res" | grep -vc '0 failed, exit 0')
echo "gate: $n probes, $red red"
[ "$red" -eq 0 ]
