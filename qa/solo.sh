#!/bin/bash
# One heavy job at a time on the whole Mac: builds, typechecks, unit tests and probes all wait their turn here, from
# every worktree and every agent, so the person's own work stays quick and results are not spoiled by load.
#   qa/solo.sh <command...>     waits for a free turn, runs the command, gives the turn back.
#   qa/solo.sh --status         what is running now.
# SOLO_SLOTS: how many heavy jobs may run at once (default 1; at most 2. The user, 18 Dec: back to one at a time once a
# day's runs at two had the Mac at load 49).
# SOLO_MAX: seconds before the job is stopped (default 300, at most 600).
# The lock lives outside the repo on purpose, so every worktree shares it.
D=${SOLO_DIR:-/private/tmp/haligtree-solo}
mkdir -p "$D"
slots=${SOLO_SLOTS:-1}; case "$slots" in ''|*[!0-9]*) slots=1;; esac; [ "$slots" -gt 2 ] && slots=2; [ "$slots" -lt 1 ] && slots=1
max=${SOLO_MAX:-300}; case "$max" in ''|*[!0-9]*) max=300;; esac; [ "$max" -gt 600 ] && max=600
alive() { kill -0 "$1" 2>/dev/null || ps -p "$1" >/dev/null 2>&1; }
# Every waiter asks the three questions below once a second, so they start no program of their own: they did (cat, tr, wc,
# cut, for each ticket of each waiter), and 24 waiters started 1,840 programs a second and slowed the very job they were
# waiting for (22 Dec).
# A slot is a folder holding the pid of the job's waiter; a slot whose waiter is gone is cleared.
held() {
  [ -d "$1" ] || return 1
  local p=""; { read -r p < "$1/pid"; } 2>/dev/null
  if [ -z "$p" ]; then
    [ $(( $(date +%s) - $(stat -f %m "$1" 2>/dev/null || echo 0) )) -lt 10 ] && return 0
  elif alive "$p"; then return 0
  fi
  rm -f "$1/pid" "$1/what"; rmdir "$1" 2>/dev/null; return 1
}
if [ "$1" = "--status" ]; then
  for s in "$D"/slot.*; do held "$s" && echo "RUNNING $(cat "$s/what" 2>/dev/null)"; done
  for t in "$D"/queue/*; do [ -f "$t" ] && alive "${t##*.}" && echo "WAITING $(cat "$t")"; done
  echo "load:$(uptime | sed 's/.*averages*://')"
  exit 0
fi
[ $# -gt 0 ] || { echo "usage: qa/solo.sh <command...> | qa/solo.sh --status" >&2; exit 2; }
mine=""; job=""; watch=""
# Turns are taken in the order they were asked for: each waiter leaves a ticket (the second it asked, then its pid) and
# only the oldest living ticket may take a free slot. Before, every waiter grabbed at once each second and the luckiest
# won, so a gate's probe waited 24 minutes while helpers' jobs asked after it and ran (12 Dec).
Q="$D/queue"; mkdir -p "$Q"
ticket="$Q/$(printf '%012d.%d.%08d' "$(date +%s)" "$slots" "$$")"; echo "$(basename "$PWD"): $*" | cut -c1-160 > "$ticket"
cleanup() {
  [ -n "$job" ] && kill -TERM -"$job" 2>/dev/null
  [ -n "$watch" ] && kill -TERM -"$watch" 2>/dev/null
  [ -n "$mine" ] && { rm -f "$mine/pid" "$mine/what"; rmdir "$mine" 2>/dev/null; }
  rm -f "$ticket"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
start=$(date +%s)
# A free slot one may use, the highest first: a job allowed two lanes takes lane 2 and leaves lane 1 to the jobs
# allowed only lane 1 (the gate's probes), which waited behind two helpers' jobs when lane 1 was taken first (13 Dec).
freeFor() { for ((free = $1; free > 0; free--)); do held "$D/slot.$free" || return 0; done; return 1; }
# Whose turn it is: the oldest living ticket that can use a free slot. A waiter allowed only lane 1 while lane 1 is
# busy no longer holds back one allowed lane 2 behind it: the second lane stood empty while a gate's probe waited for
# the first (13 Dec). A ticket is "<second>.<its SOLO_SLOTS>.<pid>" (older ones, "<second>.<pid>", count as 1).
turn() {
  local t n
  next=""
  freeFor 2 || return
  for t in "$Q"/*; do
    [ -f "$t" ] || continue
    alive "${t##*.}" || { rm -f "$t"; continue; }
    n=${t##*/}; n=${n#*.}; case "$n" in *.*) n=${n%%.*};; *) n=1;; esac
    freeFor "$n" && { next=$t; return; }
  done
}
# A Mac already swamped (1-minute load over SOLO_LOAD, default 30) gives no job its turn: results taken there are void
# anyway (AGENTS.md reruns them), and each new Electron pushed it further into swap (load 505, 5.5 GB swapped, 13 Dec).
# After 20 minutes of waiting on the load alone, the job goes ahead and says so.
calm() { local l; l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$l" -lt "${SOLO_LOAD:-30}" ] || [ $(( $(date +%s) - start )) -gt 1200 ]; }
while [ -z "$mine" ]; do
  turn
  if [ "$next" = "$ticket" ] && calm; then
    if freeFor "$slots" && s="$D/slot.$free" && mkdir "$s" 2>/dev/null; then echo $$ > "$s/pid"; echo "$(basename "$PWD"): $*" | cut -c1-160 > "$s/what"; mine=$s; fi
  fi
  [ -z "$mine" ] && sleep 1
done
rm -f "$ticket"
echo "[solo] turn after $(( $(date +%s) - start ))s; load:$(uptime | sed 's/.*averages*://')" >&2
began=$SECONDS
# The job runs in its own process group, so stopping it stops everything it started.
set -m
# Every job runs behind the person's own apps: the Mac gives it only what they leave over (the owner, 22 Dec: "you are
# maxing out my cpu"). A build or a typecheck, which nothing times, stands further back still.
case "$*" in *electron-vite*|*"tsc "*|*"npm run build"*) taskpolicy -c utility nice -n 19 "$@" & ;; *) taskpolicy -c utility nice -n 5 "$@" & ;; esac
job=$!
( sleep "$max"; echo "[solo] stopped after ${max}s: over the limit (SOLO_MAX, at most 600)" >&2
  kill -TERM -"$job" 2>/dev/null; sleep 5; kill -KILL -"$job" 2>/dev/null ) </dev/null >/dev/null &
watch=$!
wait "$job"; code=$?
# Anything the job left behind in its group is stopped on the way out (cleanup), so nothing outlives it.
echo "[solo] exit $code after $(( SECONDS - began ))s" >&2
exit $code
