# Archived probes (10 Dec 2026)

472 probes moved here when the test baseline was cut to a standing set (item 120). They are not run, not kept
green, and not read by the unit tests. Each one's journey is walked by a probe still in `qa/`, or its look was
read by eye. Git keeps all of them; to bring one back: `git mv qa/archive/<name>.mjs qa/<name>.mjs`, then run
`qa/run-one.sh out-gate <name>`; expect to bring it up to date, since the app has moved on.
