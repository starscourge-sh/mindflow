#!/bin/bash
# Runs ONE probe against a built tree, off screen and silent, on a throwaway copy of the seeded sandbox book.
#   qa/run-one.sh <out-dir> <probe> [KEY=VAL ...]
#     out-dir   the build, inside this repo:  ./node_modules/.bin/electron-vite build --outDir out-gate
#     probe     a file name in qa/ without .mjs (box-parity). Add "+book" (book-shelf+book) to run on a copy of
#               a data folder with several books instead (qa/local.noindex/book-master, or BOOK_MASTER=<folder>).
#               "+owner" (editor-abuse+owner): the owner setup, as the owner has the app. Their real-sized book (the
#               book-master copy), their look and keys from a copy of their own book (Vim, Relative numbers, theme, the
#               sidebar: qa/owner-look.cjs, made once into qa/local.noindex/owner-look.json), their window's size, and
#               focus kept as events (HALIGTREE_QA_FOCUS) instead of switched off.
#               "+dev" (see-through+dev): the windows load from a dev server, React in development with StrictMode, as
#               the owner's `npm run dev` does; on its own port (QA_DEV_PORT, 5199), never the owner's 5173.
#               Add "+empty" (long-run+empty) to start on an empty data folder, no sandbox: a first launch.
#     KEY=VAL   extra settings for the probe, such as QA_SHOTS=/some/folder.
# The first run makes the seed (qa/make-seed.mjs) in qa/local.noindex/seed; delete that folder to make a fresh one,
# which you should after a change to what the sandbox lays down (src/renderer/src/components/haligtree/sandbox.tsx).
# Everything runs through qa/solo.sh: one heavy job at a time on the whole Mac.
# Prints "<probe>: N passed, M failed, exit X" and every FAIL line; the whole log is in qa/local.noindex/logs.
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
[ $# -ge 2 ] || { sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
out=$1; probe=$2; shift 2
L=$root/qa/local.noindex
entry=$root/$out/main/index.js
[ -f "$entry" ] || { echo "No build at $out: run ./node_modules/.bin/electron-vite build --outDir $out first" >&2; exit 2; }
data=sb; owner=""; dev=""; name=$probe
while :; do case "$probe" in
  *+book) data=book; probe=${probe%+book};;
  *+owner) data=book; owner=1; probe=${probe%+owner};;
  *+dev) dev=1; probe=${probe%+dev};;
  *+empty) data=empty; probe=${probe%+empty};;
  *) break;;
esac; done
[ -f "$root/qa/$probe.mjs" ] || { echo "No probe qa/$probe.mjs" >&2; exit 2; }
mkdir -p "$L/runs" "$L/logs"
cd "$root" || exit 1

# The seed: made once a day, by the built app itself, then copied for every run. Its notes are dated from the day it
# was made, so a seed from an earlier day reads as last week's book ("From this week" empty, 14 Dec): made again.
# One run remakes it (a lock folder); runs started meanwhile wait for it, at most two minutes.
if [ $data = sb ] && [ -f "$L/seed/sandbox/haligtree.db" ] && [ "$(date -r "$L/seed/sandbox/haligtree.db" +%F)" != "$(date +%F)" ]; then
  if mkdir "$L/seed.lock" 2>/dev/null; then echo "The seed is from $(date -r "$L/seed/sandbox/haligtree.db" +%F): making today's"; rm -rf "$L/seed"
  else for i in {1..120}; do [ -d "$L/seed.lock" ] || break; sleep 1; done; fi
fi
if [ $data = sb ] && [ ! -f "$L/seed/sandbox/haligtree.db" ]; then
  mkdir "$L/seed.lock" 2>/dev/null
  echo "No seed yet: making one in qa/local.noindex/seed (about a minute)"
  rm -rf "$L/seed.making"; mkdir -p "$L/seed.making"
  # One story, always the same (welcome-stories.ts): the sandbox's works and characters follow it, and a probe that
  # reads them (sandbox-works) names the same one. Left to chance, a seed told the Odyssey's and Frankenstein was missing.
  if QA_ARGS=--sandbox QA_DATA="$L/seed.making" QA_ENTRY="$entry" HALIGTREE_QA_AWAY=1 HALIGTREE_QA_STORY=frankenstein \
      "$root/qa/solo.sh" node qa/make-seed.mjs > "$L/logs/make-seed.log" 2>&1 && [ -f "$L/seed.making/sandbox/haligtree.db" ]; then
    rm -rf "$L/seed"; mv "$L/seed.making" "$L/seed"; rmdir "$L/seed.lock" 2>/dev/null
  else
    rmdir "$L/seed.lock" 2>/dev/null
    echo "Could not make the seed; see qa/local.noindex/logs/make-seed.log" >&2
    tail -5 "$L/logs/make-seed.log" >&2
    rm -rf "$L/seed.making"; exit 1
  fi
fi

# The owner's look, read once from a copy of their book (never their folder itself); delete the file to read it again.
look=$L/owner-look.json
if [ -n "$owner" ] && [ ! -f "$look" ]; then
  echo "No owner look yet: reading it from a copy of the owner's book into qa/local.noindex/owner-look.json"
  "$root/qa/solo.sh" ./node_modules/.bin/electron qa/owner-look.cjs "$look" > "$L/logs/owner-look.log" 2>&1
  [ -f "$look" ] || { echo "Could not read the owner's look; see qa/local.noindex/logs/owner-look.log" >&2; exit 1; }
fi

D=$L/runs/$probe.$$
# An app the probe started that outlived it (a book switch starts the app afresh, a child the probe never closes:
# three were left running for hours on 9 Dec) is found by this run's own data folder in its environment and closed.
devpid=""
cleanup() {
  [ -n "$devpid" ] && { kill -TERM -"$devpid" 2>/dev/null || kill -TERM "$devpid" 2>/dev/null; }
  for pid in $(pgrep -f "$entry" 2>/dev/null); do ps -Eww -o command= -p "$pid" 2>/dev/null | grep -q "QA_DATA=$D" && kill "$pid" 2>/dev/null; done
  rm -rf "$D"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
rm -rf "$D"
if [ $data = empty ]; then
  mkdir -p "$D"; args=""
elif [ $data = book ]; then
  master=${BOOK_MASTER:-$L/book-master}
  [ -f "$master/books.json" ] || { echo "No book master at $master: copy a data folder with several books there (never the real one, only a copy)" >&2; exit 2; }
  # Only from inside a folder Spotlight skips (its name ends .noindex): indexing copies of the owner's book took the
  # Mac's load to 300 on 12 Dec. Each run's own copy is made under qa/local.noindex/runs, skipped the same way.
  case "$master" in *.noindex/*) ;; *) echo "The book master must sit inside a folder whose name ends .noindex (qa/local.noindex/book-master, or \$TMPDIR/<name>.noindex/...): $master" >&2; exit 2;; esac
  cp -cRH "$master" "$D" 2>/dev/null || cp -RH "$master" "$D"; args=""
  # The copy was made on a day of its own; the person opened their book yesterday. A copy over a week old opened as if
  # they had been away (“Welcome back. 11 days away”, only three pages in the sidebar), which is not how they have it.
  for one in "$D"/books/*/haligtree.db; do
    [ -f "$one" ] && sqlite3 "$one" "insert into app_opens (opened_at, surface) values (strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'), 'home')" 2>/dev/null
  done
else
  # -c clones on APFS (instant, no extra space); plain copy elsewhere.
  cp -cRH "$L/seed" "$D" 2>/dev/null || cp -RH "$L/seed" "$D"; args="--sandbox"
fi
# The dev check: a dev server for the windows only (the main process is the build's), on a port of its own and with a
# cache of its own (qa/dev-server.mjs), so the owner's running `npm run dev` on 5173 is never touched.
extra=()
if [ -n "$dev" ]; then
  port=${QA_DEV_PORT:-5199}
  if curl -s --max-time 5 -o /dev/null "http://localhost:$port/"; then echo "Port $port is taken: set QA_DEV_PORT to a free one" >&2; exit 2; fi
  set -m
  QA_DEV_PORT=$port node qa/dev-server.mjs > "$L/logs/$name.server.log" 2>&1 &
  devpid=$!
  set +m
  for i in $(seq 1 60); do curl -s --max-time 5 -o /dev/null "http://localhost:$port/index.html" && break; kill -0 "$devpid" 2>/dev/null || break; sleep 1; done
  # The first page's code asked for once, in a turn of its own: the first start prepares the libraries (minutes, then
  # kept in qa/local.noindex/vite-dev), and a probe would time out waiting for its first window meanwhile.
  SOLO_MAX=600 "$root/qa/solo.sh" curl -s --max-time 590 -o /dev/null "http://localhost:$port/src/main.tsx" \
    || { echo "The dev server did not answer; see qa/local.noindex/logs/$name.server.log" >&2; exit 1; }
  extra+=(ELECTRON_RENDERER_URL="http://localhost:$port" QA_DEV=1)
fi
[ -n "$owner" ] && extra+=(OWNER_SETUP=1 OWNER_LOOK="$look" HALIGTREE_QA_FOCUS=1)
# A probe run in parts (QA_ONLY=…) keeps a log and frames per part: named by the probe alone, the next part's run
# wrote over the last one's, and a red part's log was gone before it was read (week-walk, 19 Dec).
for arg in "$@"; do case "$arg" in QA_ONLY=*) part=${arg#QA_ONLY=}; name="$name.${part//,/+}";; esac; done
log=$L/logs/$name.log
# Frames on every run (the owner, 13 Dec: quick fixes were called done "with no regard for cohesion of if the page will
# make sense or look right before and after"): a frame of the main window as it opens, every 2 seconds, and as it closes
# (qa/sandbox-lib.mjs), laid out as contact sheets afterwards and named on the last line, to be read by eye before
# anything is called done. QA_FRAMES=<folder> puts them elsewhere (the gate makes its sheets itself); QA_FRAMES=none:
# none. Kept in qa/local.noindex/frames (outside git and Spotlight), cleaned on every run: a run's pictures (about 220 KB
# each) only for the newest run of each probe, its sheets for the newest 5, and nothing older than 7 days.
frames=""; for arg in "$@"; do case "$arg" in QA_FRAMES=*) frames=given;; esac; done
if [ -z "$frames" ]; then
  frames=$L/frames/$(date +%m%d-%H%M%S)-$name
  set -- "$@" "QA_FRAMES=$frames/$name"
  mkdir -p "$L/frames"
  find "$L/frames" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
  ls -dt "$L"/frames/*[0-9]-"$name" 2>/dev/null | tail -n +5 | while read -r old; do rm -rf "$old"; done
  ls -dt "$L"/frames/*[0-9]-"$name" 2>/dev/null | while read -r old; do rm -rf "$old/$name"; done
fi
# Pictures a probe takes land under the logs unless QA_SHOTS is given (unset, they went to a folder named "undefined").
env QA_SHOTS="$L/shots/$name" ${extra[@]+"${extra[@]}"} ${1+"$@"} QA_ARGS="${QA_ARGS-$args}" QA_DATA="$D" QA_ENTRY="$entry" HALIGTREE_QA_AWAY=1 \
  "$root/qa/solo.sh" node "qa/$probe.mjs" > "$log" 2>&1
code=$?
p=$(grep -c '^PASS' "$log"); f=$(grep -c '^FAIL' "$log")
# A run that checked nothing is not a pass: see-through printed only what it found, and "0 passed, 0 failed, exit 0"
# read as green in the gate (12 Dec).
if [ "$p" -eq 0 ] && [ "$f" -eq 0 ]; then echo "FAIL  the probe checked nothing: no PASS or FAIL line" >> "$log"; f=1; [ "$code" -eq 0 ] && code=1; fi
echo "$name: $p passed, $f failed, exit $code"
grep '^FAIL' "$log" | cut -c1-1500
if [ "$frames" != given ] && [ -d "$frames/$name" ]; then
  "$root/qa/frame-sheets.sh" "$frames"
  echo "frames: $(ls "$frames/$name" | wc -l | tr -d ' ') pictures, read the sheets: $frames/sheets (how: qa/reading-sheets.md)"
  [ -s "$frames/$name.seen.txt" ] && echo "seen: $(wc -l < "$frames/$name.seen.txt" | tr -d ' ') things the page plainly shows wrong, for the eye to judge: $frames/$name.seen.txt"
fi
exit $code
