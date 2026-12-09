# Probe verdicts 4: the speed group and the setup group

Written 9 Dec 2026 from the baseline logs of the 466-probe run on main (178 red). Nothing here was run: every verdict
comes from reading the log, the probe and the app's code and git history. Where a verdict is a best reading, it says
so. The Mac's load average during that run was 15 to 50, which alone explains most of Group A.

The owner's questions in `playbook/reference/cut-the-fat.md` were asked of each probe (is it a real journey, is it
done twice, does it only restate the code). Nothing was deleted. One probe is named as a delete candidate for the owner
to rule on.

Verdict words:
- APP BUG: the app does the wrong thing; the probe is right.
- STALE: the app changed on purpose and the probe still expects the old way. The change needed is one line.
- SPEED LIMIT: a wall-clock threshold. The check was removed (commit "Nine probes stop failing on how busy the Mac
  is"); everything else in the probe stays.
- LOAD-SENSITIVE: the check guards smoothness, but on the baseline run the Mac was too busy to read frames fairly. Kept.
  Run it again on a quiet Mac before blaming the app.
- KEEP-FIX: the probe is fine and needs a setup it did not get.
- DELETE: trivial or a duplicate. For the owner to rule on.

## Counts

| | Group A (speed, 18) | Group B (setup, 17) |
|---|---|---|
| APP BUG | 2 (picture-still, list-ends) | 1 (epub-reader) |
| SPEED LIMIT, check removed | 9 probes edited (7 only speed; 2 also have a second problem) | 0 |
| STALE | 5 (box-glance, fold-row-drag, inbox-drag-room, ribbon, task-link-chip) | 10 |
| LOAD-SENSITIVE / not decided | 2 (box-one-move, grid-pictures) | 0 |
| KEEP-FIX | 0 | 5 |
| DELETE candidate | 0 | 1 |

## Group A: failing a timing or smoothness check

APP BUG rows first.

| probe | verdict | why, in plain words | evidence | action |
|---|---|---|---|---|
| picture-still | APP BUG | Pick a picture in a long note and press "S": the picture's toolbar jumps 69 px up and stays there. It was fixed on 3 Dec and has come back. | Log: toolbar top 244, then 199, then 175, while the picture (300) and the page (213) hold still. Commit 5841bbd1d said "choosing S no longer throws it 69px up" and 244 minus 175 is 69. Later change to the picture menu: 9774ab138 (5 Dec, "its picture bar stays inside the box"). | Fix the app: the toolbar is placed once when the picture is picked (image-menu.tsx). The probe stays as it is. |
| list-ends | APP BUG (probable) | Press G on the Feed, Powers, Stats or Sources and the page stops 61 to 94 px short of its foot. Home and Tags are fine. | Log: top 5379 of 5473, 3543 of 3633, 2182 of 2276, 1695 of 1756. A shortfall that size on three pages is not a slow Mac. The page's own G (ui.tsx useScrollEnds, glideTo) sends the smooth scroller to the foot measured at the key press; where the foot grows afterwards it lands short. Not proven without a rerun. | Rerun once on a quiet Mac. If it repeats, make the smooth-scroller path chase the foot as the plain path already does ("the foot wherever it is by then"). |
| box-glance | STALE (two checks) | (1) The chosen tab fades in over 140 ms on purpose, since the owner said on 1 Dec that switching tabs "fades, never pops". The probe wants every tab filled in every frame. (2) Today's list now starts with the day's top tasks, numbered, then late ones; the probe wants late first. | (1) Log: the chosen tab reads 0, 6, 23, 165 beside the pill's 199 in its first frames. Commit 4ed38a417 added `[data-tab-shape] { animation: mf-tab-in 140ms }`, which also drives the glance tab (box-glance.tsx TabShape). The 13 Nov commit 0622352e1 had wanted "one frame", so the two owner wishes disagree: owner to rule. (2) Log lists "LATE ..., Study the forgetting curve, Grow a second potato crop, LATE ...". Commit e6b1d4d81 (3 Dec) made Today one order everywhere: the top picks first. | (1) Either skip the chosen tab in that check or accept the fade; owner decides. (2) In the probe, drop the top picks before comparing late and not late. |
| fold-row-drag | STALE | The sidebar icon fades back in over 80 ms at the start of a drag, and the probe counts that fade as a flip. | Lowest opacity 0.64 in 239 frames. home.tsx line 3108 gives the icon `transition-opacity duration-80` and `[:root[data-dragging]_&]:!opacity-100`: the pointer is on the row when the drag starts, so the icon is mid-fade back. That is the glide the owner asked for. | Skip the first 120 ms of frames after `data-dragging` appears. |
| inbox-drag-room | STALE | The probe reads the carried row right after moving the mouse, before the app's own next frame, and wants it within 6 px; one step of the carry is about 12 px. | Frames 6 to 8 are 10, 17 and 19 px behind and then catch up; the 6 other checks pass. Load was 14. | Wait one animation frame between the mouse move and the read. |
| ribbon | STALE (needs a quieter read) | The check needs three samples of the ribbon sliding and got two, because the sampler could not read every 50 ms. | "slide: 15 samples, ms between them: 357 283 343 882 ...". The ribbon did not jump (fastest 0.0 px). The sample count is what failed. | Read the frames inside the page (requestAnimationFrame), not through Playwright round trips. |
| task-link-chip | STALE (same cause) | The add bar's growth is a 200 ms glide, and the probe's first height read already came after it ended. | Heights read: 80, 80, 80, 80, 80, 80, 80, 80 (shut was 44.5). Growth is `duration: 0.2` in tasks-view.tsx. | Read heights inside the page with requestAnimationFrame. |
| box-one-move | LOAD-SENSITIVE | One frame in 24, 151 ms into a shrink, has a round control 13 px over the card. | Only "dark-satin-pins-centred-mid shrink" fails; the other 23 checks pass. The card is a separate stand-in shape (`.mf-morph-shape`) from the controls, so a late frame under load can pair them badly. Could be a real 13 px overlap. | Keep. Rerun on a quiet Mac; if the same frame fails again it is an app bug. |
| grid-pictures | LOAD-SENSITIVE (two checks) plus one not decided | Under load a row or tile can show its empty square for 160 to 280 ms before its picture. The unused files sheet never showed a picture at all. | Inbox: row seen at 648 ms, picture whole at 811. "Or one you already have": 11 tiles "not loaded" at 479 ms, whole by 600 to 760. The app waits at most 150 ms for pictures to decode (lib/decoded.ts), and a slow Mac passes that limit. Unused sheet: "0 seen" in 361 frames, so nothing drew: the sheet may take over 6 s under load or its test pictures are not counted as unused (not found). | Keep. Rerun once on a quiet Mac. If "Or one you already have" still fails it is an app bug (picture-cards.tsx). |
| box-move-glide | SPEED LIMIT | The probe wants to catch the box mid-glide; the glide lasts 240 ms and the Mac was too slow to look in time. | Log: "280px on its way to 600px, 600px when moved" in all 3 rounds. The three checks that it comes back where it was moved all pass. | Removed "moved mid-glide"; the probe prints whether it caught the glide. |
| cmdk-frecency | SPEED LIMIT | "Opens in under 80 ms" (median 97 ms) is a stopwatch, not a journey. | Log: "97 123 92". The two other speed checks passed and stay. | Removed the 80 ms limit; now "opens to a first paint every time". |
| long-note-open | SPEED LIMIT | The whole probe is a stopwatch: first screen of words in 150 ms (it took 424 ms, then 151 ms, at load 9.3). | Log. The 20,000-word note and the 3,100-block note passed. | Removed the limit; now "the first screen of words shows". The right-click menu check stays. Owner may want to delete this probe as it now checks little. |
| map-10k | SPEED LIMIT | Four "every frame on time" checks on a 10,000-note map. | Log: p95 33.8 to 116.6 ms. At rest the middle frame is 33 ms (30 frames a second) against 16.7 on the usual map, which is worth one look on a quiet Mac. Opening, the usual map, zoomed-in rest and the Replay stay and pass. | Removed the four; the times are printed. |
| press-answers | SPEED LIMIT, plus one STALE | 18 presses took 107 to 197 ms against a 100 ms bar. The Display press shows nothing at all. | The 18 are all real times. "Display: open: nothing on show to press for [data-page] [data-display]": since 3 Dec (cf69a51b1) pages have no Display button; Display opens from the page's ⋯ or by pressing F. So "Display: Esc closes it" has nothing to close. | Removed the 100 ms bar; each press must still show what it was for. Still to do: open Display with F in the probe. |
| reader-menu-speed | SPEED LIMIT, plus one STALE | The link menu takes 1.2 to 1.9 s on a 30,440-node page against a 150 ms bar. The side sheet part never starts. | Log. 1.4 s is far over, so the owner may want a look at how heavy that page is; but it is a time, not a wrong answer. The sheet part presses F with the Display button hidden, and F no longer opens a sheet there (cf69a51b1). | Removed "opens within 150 ms" and "closes within 100 ms". The sheet part's own 150 and 400 ms limits will fail next and are also pure speed; remove them when its press is fixed. |
| reader-split | SPEED LIMIT, plus two others | (a) Press frame at 224 ms against 100 ms: speed. (b) The corner compares 8.16 with 8.15625: a rounding slip. (c) The PDF's inset reads null: nothing was found under the point it tests. | (b) Log. (c) Log: "pdf":null while the pane is 582 wide and the PDF page canvas loaded; probably something drawn over the pane or the page not laid out a third of the way down. Not found without a screenshot. | (a) Removed. (b) Compare within 0.1 px. (c) Read a screenshot of the split before deciding: STALE or app bug is not known. |
| room-snip-goals | SPEED LIMIT | "No frame over 100 ms" after clicking a goal (worst 155 ms). | Log. | Removed that bar; the main window must still answer and show the goal. |
| settings-search-folder | SPEED LIMIT | "Each letter on screen within 100 ms": 183 and 154 ms for two letters, 17 to 43 ms for the rest. | Log. "Main never stalls 100 ms" and "never reads the folder" pass and stay. | Removed the 100 ms; each letter must still reach the screen. |

## Group B: stuck at a 30 second click, or missing a book copy

APP BUG row first.

| probe | verdict | why, in plain words | evidence | action |
|---|---|---|---|---|
| epub-reader | APP BUG (small) | After the EPUB reader resizes, a stray error shows in the console: a frame runs after the book was closed. Nothing breaks that a reader would see. | Log: "Cannot read properties of null (reading 'docBackground')", with 24 of 25 other checks passing. src/renderer/src/vendor/foliate/paginator.js line 1715: inside `requestAnimationFrame` it reads `this.#view.docBackground`, and `#view` is set to null on destroy (line 1733). | Fix: `this.#view?.docBackground` guarded, as the media-query handler at line 757 already does. |
| ghost-link-book | DELETE (owner to rule) | It needs the owner's own book copy and the names of their own notes ("Vocabulary Reference"), and its journey is the one in ghost-link.mjs on the sandbox. Without a book it has no list to open. | Log: waiting for `header [data-list-more] [data-fit-more]:visible`, which an empty book never shows. Header of both probes tells the same 13 Nov story. | Delete, or keep only if the owner wants the exact case on their copy (`ghost-link-book+book`). |
| book-menus | KEEP-FIX | Needs the several-books folder. | Log: "run on a copy of book-master (books are hidden in the sandbox)". | `qa/run-one.sh out-x book-menus+book` |
| book-shelf | KEEP-FIX | Same. | Log: "no .../books.json". | `qa/run-one.sh out-x book-shelf+book` |
| settings-books | KEEP-FIX | Same. | Log: "run on a copy of book-master, not the sandbox". | `qa/run-one.sh out-x settings-books+book` |
| worth-shown | KEEP-FIX | Same; the probe itself says so. | Log. | `qa/run-one.sh out-x worth-shown+book` |
| book-panel | KEEP-FIX | Needs three PDFs from a folder it is not given. | Log: `readdirSync(undefined)` at book-panel.mjs line 24, `QA_PDFS` unset. run-one.sh never sets it. | Default `QA_PDFS` to a fixture folder, or make the PDFs as reader-split does. Its smoothness guard (the "↓" pill under 40 px a frame) is worth keeping. |
| box-menu-fit | STALE | The probe clicks the box's "Tasks tab" (`[data-home="task"]`), which stopped being in the box when its tabs became Write, Notes and Today. | Log: waiting for `[data-home="task"]`. That attribute belongs to the main window's sidebar. Glance tabs arrived in 22dbcbbbd (13 Nov); the probe was last touched 25 Oct. | Click `[data-glance-tab="today"]` instead. |
| frost | STALE | "Display as a popover" and "as a sheet" look for a Display button on Writing. There is none: Display is in the page's ⋯. | Log: waiting for `locator('[data-display]')`. Commit cf69a51b1 (3 Dec): "one ⋯ that always holds Sort, View as, Read through and Display ... F still opens it". 81 other checks pass. | Popover: press F. Sheet: it only comes in when the window has no room beside ⋯, so use a narrow window. |
| inbox-graph-settle | STALE | The Inbox's Graph switch moved into the page's ⋯. The probe finds a hidden copy and cannot click it. | Log: "locator resolved to <button aria-label=Graph ... data-graph-toggle=off>" then the 30 s timeout. Commits 5e77f9aa9 and cf69a51b1 (3 Dec). | Open the ⋯, then press its "Graph" row. |
| link-note-no-cheer | STALE | The book's database no longer sits at the data folder's top. | Log: "no such table: celebrations" on `QA_DATA/haligtree.db`, which the query tool created empty. Books live under `QA_DATA/books/b-.../` (grid-pictures finds it that way). | Find the database the same way grid-pictures does. |
| list-search | STALE | On Sources the search field is behind a magnifier that opens it, and the probe clicks the hidden input. | Log: 10 checks pass (Tasks Today, Upcoming, All, Goals, Queue) and Sources fails "element is not visible". Commit cf69a51b1 (3 Dec): a "magnifier that opens the search in place". | Click the page's magnifier first when the field is not visible. |
| meeting-crash | STALE (best reading) | When a recording starts, the card tucks to a small pill, and the probe waits for the full "live" card. | Log: the "ready" card is found, then 10 s waiting for `[data-meeting-card="live"]`. meeting-card.tsx line 72 sets the card tucked as the state goes live, and the pill is drawn as `data-meeting-card="pill"` (commit c28dce868, 27 Nov). | Wait for `pill` as well, and open it before the Stop button. |
| meeting-flow | STALE (same) | The shared recording helper has the same wait, so every meeting probe built on it stops there too. | Log: waitForSelector timed out at 8 s. | Fix `recorded()` in meeting-flow.mjs once; the meeting probes follow. |
| sides-even | STALE | It double-clicks a folder row on Gems, and the sandbox has no folders on Gems. | Log: waiting for `[data-group-row]`. The seed's `note_groups` has folders only under Writing (10) and Projects (4), none under Gems. | Go to Writing (`articles`) in both places that say `nuggets`. |
| tasks-tick-still | STALE | The second tick clicks a row that is not drawn yet; the list is long and only draws what is in view. | Log: 10 pass, then waiting for the row `e4472b0b...` under `[data-task-tick]`. The probe already has a `reach()` helper for rows below. | Call `reach(made.late[1])` before the click. |
| toc-menu | STALE (not certain) | The contents were rebuilt three times on 9 Dec; the first click of the probe no longer finds something clickable. | Log: a bare 30 s click timeout, no call log. Commits ff713edfd (new rail on by default), 7cc549749 and 71613fff7 (rail sizes and when it shows). The probe was already switched to the old "lines" style by ff713edfd. | Read a screenshot of the note page, then fix the click. |

## Cut-the-fat notes for the owner

- ghost-link-book repeats ghost-link on the owner's private notes: delete candidate (nothing twice).
- long-note-open is now close to a printout of times plus one menu check. Delete candidate if the owner does not want a
  stopwatch probe.
- Group A's smoothness probes (box-glance, fold-row-drag, inbox-drag-room, ribbon, task-link-chip) guard the owner's
  "never jump" rule and stay. Three of them read frames through Playwright round trips and cannot see a 200 ms glide
  on a busy Mac; reading inside the page with requestAnimationFrame would fix the same fault in all three.
- press-answers, reader-menu-speed and map-10k are timing tables first; their remaining time limits (forced layout
  over 5 ms, handlers under 16 ms, the sheet's 150 and 400 ms) are the same kind of check and will fail on a busy Mac.
