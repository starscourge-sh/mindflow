#!/bin/bash
# Every fix leaves a check behind: lists the fixes in a range of commits that changed no test (nothing under test/ or
# qa/), so the lead sees the unguarded ones before merging. A git read only: it runs nothing.
#   qa/fix-guard.sh [git log range]      default main..HEAD (a branch before merging); qa/fix-guard.sh -n 200 main for
#                                        main's last 200 commits
# "Reads as a fix": the subject says something was wrong and is now right, in this repo's words (no longer, instead
# of, broke, froze, jumped, skipped, lost...). Merges and work-list or probe-only commits are left out. A guess from
# words, so it errs both ways: read the list, it is a prompt, not a verdict.
[ $# -gt 0 ] || set -- main..HEAD
range="$*"
fix='(\bfix(es|ed)?\b|no longer|instead of|\bbroke|\bbroken\b|crash|\bfroze|freez|\bstuck\b|\bjump(s|ed|ing)?\b|\bwrong\b|\blost\b|\bskipp(ed|ing)\b|\bmissing\b|used to|did not|didn.t|was not|\bstopped\b|\bbug\b)'
skip='^(Work list|Probes?|Merge|Docs?|Handover|Tests?)\b'
total=0; fixes=0; bare=0; out=""
while IFS=$'\t' read -r hash date subject; do
  total=$((total + 1))
  echo "$subject" | grep -qE "$skip" && continue
  echo "$subject" | grep -qiE "$fix" || continue
  fixes=$((fixes + 1))
  # A probe in qa/archive/ is not run, so it guards nothing.
  git diff-tree --no-commit-id --name-only -r "$hash" | grep -vE '^qa/archive/' | grep -qE '^(test|qa)/' && continue
  bare=$((bare + 1))
  out+="$hash $date ${subject:0:150}"$'\n'
done < <(git log --no-merges --format='%h%x09%ad%x09%s' --date=short "$@")
printf '%s' "$out"
pct=0; [ "$fixes" -gt 0 ] && pct=$((bare * 100 / fixes))
echo "fix-guard: $total commits in $range, $fixes read as fixes, $bare of them ($pct%) changed no test that runs (test/, or qa/ outside qa/archive/)"
