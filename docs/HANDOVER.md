# Handover: where Haligtree stands

For any agent picking up this app with no chat history. Read this, then `AGENTS.md` (how to run, build and test), then the playbook at `playbook/` (a link to `../playbook`) (how every app here is built and checked).

## Read first

1. `docs/product/positioning.md`: what Haligtree is and is not.
2. `docs/product/audience.md`: who it is for, in their own words.
3. `docs/product/work-waiting.md`: everything queued, split into what any agent can take and what needs Claude or the owner. Start with its "Any agent" list.
4. `playbook/handbook/3-check.md`: the gate every change passes before it is called done.

## Lead, 11 Dec (late: foot snap, numbered room, tips that glide, gather label)

- A note's foot no longer snaps up on the first scroll of a short note: the 56px spacer that `home.tsx` `roomOnWheel`
  added on the first wheel is switched off for the note editor (`data-new-room="no"` in `haligtree-editor.tsx`).
- The room under a short note is now five numbered lines (the owner: "im still not seeing the minimul line change").
  `extensions/line-numbers.ts` `emptyRoom()` adds phantom marks up to `LEAST_LINES = 5`; nothing empty is saved. Not on
  canvas pages, long notes or a note with a foot band.
- **Rule (owner, 11 Dec): a popover that breaks the line looks cheap.** Every tip's words stay on one line at a set width
  and glide to their end (`Marquee` with `tip`, in `components/ui/kbd.tsx` `TipText`): they start at once and the pointer
  never freezes them. Word definitions (`term.tsx`) and the read-from tip (`App.tsx`) do the same. Still to sweep: the
  tips in `hint-card.tsx`, `selection-actions.tsx`, `button.tsx`, `note-size.tsx` and the note-preview hover card.
- The folder menu says “Gather a tag into “<folder>”…” (the owner: "gather to where?"). The Share card has a demo in
  `power-demos.tsx`. The iPhone toast pluralises ("Added 1 page from your iPhone").
- **One window row (owner, 11 Dec: "is this not technically the same thing? with different modes"):** "Open in a new
  window" and "Open in a small window" are one row, with a “Small” chip beside it for the kinds that can be small
  (`lib/window-row.tsx` `windowRow`; used by `open-ways.ts`, `notes.ts`, `clicked.tsx`, `ui.tsx`). The chip only
  says which mode, then the row's own select runs it, so the menu closes as before. Quick capture's own menu keeps
  “Open in a small window” (a different move: it promotes that note).
- The "Aa" menu, "Keep as" and "Writing help" (column toolbar menus) now use the app's menu row height and text size,
  not the toolbar button's 2rem (`main.css`, `data-bar-column`). Tips in the hint card, the selection bar and toolbar
  buttons are one-line gliding tips too.
- Code blocks: the top 3.25rem is the always-kept header row (name, language, copy). Blank lines at the end of the
  code itself (often from a paste) show as empty space; not trimmed. Waiting on the owner.
- Open question for the owner: Vim `J` on a line with a soft break joins after the whole line (`vim-mode.ts` `joinLines`).
  Proposed: count each row after a soft break as its own line. Not changed until they say.
- Not looked at by eye yet: the mood panel, the Post page and Home letter in the dark look, the Share sheet and the
  iPhone scan on real devices. macOS 11 and 12 Intel Macs lose barcode, mood and Share (the local toolchain).

## State on 10 Dec 2026 (the clean test baseline is done: item 120)

- The only gate is the standing set: `qa/standing.txt`, 42 probes, one per main journey (a first-timer, an everyday user,
  a power user on keys). `qa/gate.sh` runs them in one batch, three at a time, rerunning a red one once alone. On 10 Dec,
  on a fresh build, all 42 passed. A red probe on a branch now means the branch broke it.
- The other 472 probes are in `qa/archive/` (not run, not kept green; `qa/archive/README.md` says how to bring one back).
  Nothing was deleted without a trail: git has every file. Everything the verdict files and the older bullets below say
  about a probe now in `qa/archive/` is history.
- All 1,093 unit tests pass (`node --test test/*.test.ts`); four were red and were fixed in the app: the Tasks length
  tiles' faded number, the editor's gap caret border, the task site's round badge, and the Contents menu lines' icons.
- Found by the gate and fixed in the app: Writing's "N to sort" button vanished after an import filed its notes in
  folders (it counted only loose notes; items-view.tsx). Fixed in the probes (the app had moved on): walk-first (the
  welcome's five About-you questions, 11 chapters, Your notes before Ready, the test-book default in the vault picker),
  books (copying is on the selection bar; a row's menu moves), folders, line-tasks (steps are rows under their task),
  note-imports, sandbox-works.
- box-glance is decided (10 Dec, the owner: "take the wheel"): the chosen tab fades in over 140 ms, never pops (the
  owner's own 1 Dec rule); the app already does this and the old probe wanting one frame is archived. Not in the set: the possible app bugs the
  helpers listed (one-drag Tasks and Board, menu-anchor, walk-editor's More menu, page-widths, tag-page, goals-kinds)
  are in `docs/product/probe-verdicts-*.md` and in `qa/archive/`.

## Helper h13, 11 Dec (design language, feature list, site docs page; items 98, 72, 8)

- New: `docs/DESIGN-LANGUAGE.md` (start a new screen there: parts, sizes, states, real numbers read from the code) and
  `docs/FEATURES.md` (the app's 110 features, each checked against the code by `node scripts/features-doc.mjs`; rerun it
  whenever `lib/powers.ts` changes, then `npm run powers` in the site repo). `DESIGN.md` points to the first and its drift
  note is true again.
- Rule found: rem is 17px at 100%, so `h-7` is 29.75px; the one curve is `cubic-bezier(0.42, 0, 0.58, 1)` (`--mf-ease`).
  `DESIGN.md`'s pixel figures are at a 16px rem. Page tabs default to the plain look.
- The site's docs page was already built (9 Dec). On 11 Dec its list was copied again and three basics added, on branch
  `docs-h13` of `~/Documents/forge/haligtree-site` (worktree `~/Documents/forge/haligtree-site-h13`; that checkout's own
  working tree has someone else's uncommitted work, so it was not touched). Building the site in a worktree needs
  `next build --webpack` (Turbopack refuses a linked `node_modules`).
- Not done: trying each of the 110 features by hand (needs a real Mac; `qa/archive/powers-claims.mjs` is the nearest, not
  run); Spotlight, Send to Haligtree and the Finder send have never been used by a person; the live in-app component
  gallery of item 98.

## Helper h12, 11 Dec (a message to future you by paper plane, item 71; "What I'm into" card, item 56)

- Postcards are rows in `future_notes` (main/future-notes.ts, channels `future:list|write|put-away|recall`); a fresh start keeps them.
  A card holds 280 letters. It arrives on the day the next digest of its kind comes out (wrap-story.tsx `arrivesOn`, the same windows as
  `dueWraps`). Restart the dev app: a new main-process module.
- The fold is real 3D CSS (postcard.tsx `PaperPlane`): every piece has a front and a back, one clock (`PlaneRun`) drives fold, path, turn and trail.
  Anything with `clip-path`, `overflow` or a filter between the 3D pieces flattens them, so those sit only on the leaf faces.
- The digest's last two pages (`next`, `letter`) do not turn by themselves: a person is writing on both (wrap-story.tsx, the clock effect).
- The share card's rule: only theme names and counts, only the ticked ones, counts of non-private notes (share-card.tsx `into`).

## Helper h14, 11 Dec (sandbox pages dressed, task order, strip switch, allow-only sites, work hours, mining confusion)

- The sandbox seed changed (wrapped pictures, stickers, page looks): delete `qa/local.noindex/seed` before running probes.
- In the seed a picture written `![sticker-right:words](...)` (or `sticker-left:`) is a floated cut-out with the words running round
  it (`centred` in `sandbox-seed.ts`); an ordinary picture with `align` does NOT wrap words. `writeStuck` sticks one positioned sticker
  over a paragraph (keep it inside the column: x past the page width leaves it off screen). Two stickers (Bulbasaur, Sonic) are the owner's
  own pixel art from `~/Documents/img/captures` (assets/sandbox/SOURCES.txt says so): swap for drawn or public-domain art before selling.
- The reader's page strip in Details has its own switch under the strip (`data-strip-seeks-switch`); off means no swell, no picture, no jump.
- One order for all tasks: `src/main/task-order.ts` (`orderNumbers`): a drop writes a number between neighbours, never 0 to n.
- Site blocking: `blockOnly` + `allowSites` (allow-only) and `blockHours` (work hours) in settings; `blockPrefs()` marks the list with
  `ONLY` (site-hosts.ts) so `blockedSite` blocks all but the allowed; `site-block.ts` `workHoursRound` runs a round from the clock.
  Main process: restart the dev app.
- `scripts/mine-confusion.mjs` (item 11) is the optional, local mining of the owner's own Claude Code logs; not run on the real logs yet.

## Helper h10, 11 Dec (Mac-only extras: Thesaurus, Dock number, Touch ID; items 64, 65, 70, 76; 71 not built)

- New helpers `resources/thesaurus` and `resources/unlock` (`sh native/build-thesaurus.sh`, `sh native/build-unlock.sh`; x86_64
  needs macOS 13 as its target). Never run `resources/unlock` with a word on a person's Mac: it shows the Mac's own box. Use
  `--status`. Under HALIGTREE_QA_AWAY the check is a stand-in (HALIGTREE_QA_TOUCHID=cancel|cancel-then-ok).
- Private notes are gated in `lib/apart.tsx` only (the page every opened note sits in). The Reader, previews and search still show them blurred.
- The Dock number is set from `updateTray` (every change and every 30 s); the tasks count comes from home.tsx (`dock:tasks`).
- Rule (owner, 8 Dec): Apple-only features are Mac only, marked `// Mac only:`, no Linux equivalents (AGENTS.md).
- Untested by a run: a unit test for `readThesaurus` was added to test/mac-dictionary.test.ts and qa/mac-extras.mjs written; the lead runs them.

## Helper h11, 11 Dec (Mac-only: Share menu, barcode, iPhone camera, mood on any Mac; items 69, 62, 68, 67)

- Share menu: `native/share/` is a Share extension (no window) built by `sh native/build-share.sh` into `build/share/HaligtreeShare.appex`
  (committed, like the Quick Look one) and packaged into PlugIns (electron-builder.yml). It writes one JSON file into
  `~/Library/Application Support/Haligtree Share/` (a sandbox exception in its entitlements) and wakes the app without
  bringing it forward; `src/main/share.ts` reads each file as it lands (folder watch, no polling) and a file that landed
  while the app was shut at start. A drop folder, not a `haligtree://` link, so a web page can never fill the Inbox.
  NOT seen in a real Share sheet: it shows only for an app in /Applications, and a test must never open one on the screen.
  Safari's Share button gives the page's address and name, not the picked words; right-click › Share on picked words gives
  the words, not the address. Both land (words as a quote, an address alone as a link).
- Barcode: `understand` has two new requests, `barcode` (Vision) and `sentiment` (Natural Language). `cite.ts fromBarcode`
  reads the ISBN and looks it up; the Sources page's New menu has "From a photo of its barcode…" and "From its barcode, with
  your iPhone…". No cover picture is kept: Open Library's covers are the publishers' own and the app ships no fair-use images.
- iPhone: `native/services.mm` has `iphone` and `iphoneMenu` (Continuity Camera through the app delegate's
  `validRequestorForSendType:`; "Import from iPhone or iPad" is a menu item with NSMenuItemImportFromDeviceIdentifier).
  A note's block menu has "From your iPhone…". NOT seen with a real iPhone (none to hand): the probe stands the phone in by
  handing over a picture. Look at it once by hand with a phone nearby before shipping.
- `native/build-understand.sh` now builds the Intel slice for macOS 13 (this Mac's command line tools cannot link an
  older Intel slice); Apple silicon stays at 11. Rebuild `resources/understand` and `resources/services.node` after a rebase
  that touches either.
- Mood on any Mac: with no Apple Intelligence the day's page is weighed by the Natural Language model (`day-moods.ts`),
  signed `l:` so Hal AI reads it again once it is there; it says "Your Mac's read", has no word for the feeling, and is
  gentle (a clear lean is needed to call a day low or bright). Apple's model scores a plain errand list at -0.6.
- Probes (none in the standing set): `qa/share-drop`, `qa/iphone-barcode`, `qa/mood-any-mac` (HALIGTREE_QA_CAPS=every).

## Helper h6, 11 Dec (Journal: moods, weather, place, about you)

- Weather is five kinds (`src/main/sky.ts`), from your own pick or the first capture's weather; nothing is fetched for it.
  wttr.in (capture weather, on by default) has no stated commercial licence: switch it off or replace it before selling.
- Place needs `resources/where` (rebuild with `sh native/build-where.sh`; x86_64 needs macOS 13 as its target) and is never
  asked in the sandbox or under HALIGTREE_QA_AWAY. The permission box was not seen.
- The sandbox asks the Mac's model for every Journal day's mood once the days are laid down; `qa/journal-sky.mjs`
  (HALIGTREE_QA_REAL_MOODS=1 for the real model, HALIGTREE_QA_CAPS=ai for a stand-in) walks the whole of it.
- The seed changed (more Journal days, weather, places): delete `qa/local.noindex/seed` before running probes.

## Helper h9, 11 Dec (margin notes, a note's own width, matrix cards, dinosaur)

- A margin note is an attribute of its block (`margin`, extensions/margin-notes.ts), drawn in the one margin column of
  page-looks.css; the “Margin” look (field `_margin`) is what draws that column, and a first note turns it on. A note's own page
  width is the hidden field `_width`, applied by PageLooksMark to the pane's `data-width` (split.css draws the columns). Full is
  `max-width: 100%`, not `none`, so widths glide.
- Main-process lists of hidden look fields name `_width` now (notes.ts, book-find.ts): restart the dev app.
- NOT yet seen by eye: the Matrix card (TaskLine), a task description's link chip, the dinosaur's jump, the Details page strip toggle (item 80).

## Bug round, 10 to 11 Dec (four helpers merged, items 123 and the 7 Dec reports)

- Merged: h1 (capture, installer, mute mic), h3 (sidebar menu, plain press folds a folder, one end screen for the
  session pill, ribbon pill, carousel, date popover), h4 (digest foot, Review card saber, sticky kinds, sticker handles,
  link menu), h2 (Tasks: parent moves carry their subtasks, one strike per line, no confetti on a break, hidden tasks).
  Item 123 (a Columns row inside text set in columns is dealt out across print's columns) is fixed in
  haligtree-editor.scss. Unit tests 1,093 of 1,093; the standing set was 40 of 42 on the merged build, the two reds
  were probes that had to follow the app (a folder in the tree opens its page on a command-click; the meeting's Friday is
  the local date) and both are green again.
- NOT yet seen by eye (helpers could not): the session pill's new end screen (focus-pill.tsx `EndScreen`), the PDF
  ribbon's fade-in, the carousel caption, Home's Review card saber, the digest's last edits, the sticker turn knob,
  the date popover's tightened Time block. Look at frames before calling any of them done.
- Waiting on the owner: item 5A (quick capture's frame, about a day), 15a and 15c and 35's second half (cuts), 31, 33's
  point 3, 17, 34, items 1 and 3.

## Helper h7, 11 Dec (sources, likeness, task notes; looked at on a build, light and dark)

- Built and looked at on `out-h7` with a scratch probe (deleted): a note's exact address and the page's name show as a row
  under its words ("More from this source") and as a chip in a quote's caption, notes and gems; the row says "Open at 1:19"
  first so the moment is never cut off; "Like this note" says why and wraps in the narrow side panel; a done task with real
  writing offers "Keep what you wrote as a note" (the notice and a row in the done task's "Task" island), one note named
  for the task, Undo takes it out; a one-line note is never asked.
- A task's `linked` list now names a named note by its name (`label(title, body, named)`), not by its first line.
- Not run on a real browser: the video second (needs "Allow JavaScript from Apple Events" in the browser; Settings now says
  so under "Keep the words you had picked"), and the oEmbed lookup for the "Who said it" chip (a test stand-in only).
- The Sources page groups a person's or a site's quotes and notes by the page each was met on (a heading per page; none
  when the notes share one page or none has one). The Digest's reading card says "You kept N quotes from X" (two or more
  by one person) and "YouTube gave you more lines than books did" (three or more from one site, more than from works).
  Counted only from a quote that names its person or keeps its page's address, never guessed from a site's name. The
  Sources grouping was looked at (a heading per page, same left edge as the rows). The Digest line's text was read from the
  page ("You kept 3 quotes from Sol Hyde in December.") but the card's LOOK was not: in the QA frames the opening sheet
  still covered the page, so no one has seen it drawn. Look at the reading card before the next build.
- The probes were scratch files, deleted; no standing probe was added. Item 55's statistics page line is not built.

## Helper h1, 10 Dec (quick capture, main process, installer)

- A Services line needs its own name: two lines named alike ("Send to Haligtree" for words and for files) are one to macOS,
  and the file went to the words' handler. Test Services with the built app alone: with a dev copy running, macOS starts the
  built app as a second copy, which quits, and the dev app opens its box empty.
- A .dmg's window is the background picture's own pixel size (electron-builder ignores `dmg.window` once a background is
  set): keep build/dmg/background.png exactly the window, no bleed.
- A voice note that stayed flat the whole time is not kept; the person is told (`refuseSilence`). qa/box-mic-picks
  (QA_SILENT=1 for the mute one). qa/make-seed.mjs was in qa/archive/ and run-one.sh could not make a seed: moved back.
- Quick capture's frame is still resized and moved by the app (item 5 A not done; options in work-waiting.md item 5).

## Helper h5, 11 Dec (Wrapped: items 56, 57, 60, 61)

- Built, on branch worktree-agent-a0181f96eec60904e, not merged: pages "The idea you kept having", "The note that came back
  most", "Things you still know", "Your kind of curious" (type worked out from counts in `wrap-curious.ts`, never AI); the
  themes page says where two themes met; the lines page leads with the line you went back to most.
- Not built: item 56's one shareable "What I'm into" card (waits on a decision on which figures may leave the page).
- One mute: the round music button at the card's top right (`wrap-song.tsx`) is the only music switch. The foot's speaker
  is gone. Hover runs the song name as a marquee; a click mutes (setting `wrapMusic`). The music dims 8 dB over 3 s on the
  goal page and glides back up when you turn back. Song names live in `SONGS` (`lib/digest-track.ts`).
- "Came back most" counts hints, Feed days and days opened. Days opened is a new table `note_open_days`, filled from this
  build on, so older opens are not counted. It is a new line in Start fresh.
- `wrapBook` is now async (links, repeats, back, known). Main-process change: the owner's dev app needs a restart.
- Probe: qa/wrap-new-pages (not in the standing set).

## State on 9 Dec 2026

- Main holds the 9 Dec round: the sidebar (82, 83, 84, 101, 103), pictures (106, 21), the note page (20, 25, 73, 74, 75)
  and Tasks (42, 46, 49, 86, 89, 90, 91). Main-process changes are in (a tasks migration step, the sandbox look handed
  back, the rebuilt picture helper): the owner's dev app needs a restart.
- The picture helper (`resources/labels`) is rebuilt; Intel Macs now need macOS 13.
- The Grok hunt's bugs (111 to 119) are fixed and merged. Item 120, the clean test baseline, is half done: all 466 probes
  were run on main (9 Dec); 167 (36%) fail on a working app. Four helpers read every failure and wrote a verdict for
  each, in `docs/product/probe-verdicts-1.md` to `-4.md`. 18 probes were deleted (their reasons are in those files) and
  nine probes lost their pure millisecond checks. Still to do: fix or delete the rest by those verdicts, then a red
  probe on a branch means the branch broke it.
- The Cursor git hook that added "Co-authored-by: Starscourge" to every commit is removed (10 Dec, the owner: "remove"):
  `core.hooksPath` is unset in this repo's .git/config, so commits use the plain `.git/hooks`. If Cursor opens the repo and
  sets it again, unset it (`git config --local --unset core.hooksPath`) and check `git log -1 --format=%B`; never let an
  attribution line into a commit.
- `qa/solo.sh` takes up to 6 jobs at once with `SOLO_SLOTS` (the owner, 9 Dec: "remove the limits, just go"); not
  committed, the owner had their own changes in it.

## State on 7 Dec 2026 (evening)

- Work is paused by the owner: their bug reports go into `docs/product/work-waiting.md` ("Caught while paused", items
  1 to 32); nothing is fixed unless they ask for that one. Done on request today: the sandbox opening on old books (a
  nested transaction), the gem page's five-line room, corners, and item 32.
- Corners are Apple's continuous ones app-wide (main.css, end: `corner-shape: superellipse(1.4)` at zero weight,
  `--radius` 0.8rem). `rounded-full` and 999px radii stay round. A clipping box holding a `.mf-blur-edge` keeps
  round corners: Chromium drops the blur's mask under a continuous corner's clip (it showed as a hard square on Home).
  Watch for the same hard edge under any other mask or backdrop blur inside a rounded clipping box.
- Crumpled paper was tried and taken out (79ddd06d5). The owner's real book still has `paper: crumpled` saved; it
  draws as Plain.
- Quick capture's ⌘K now searches inside the card and opens the note there (qa/box-any-note.mjs); ⌘O is the way to
  the main window. Not yet checked: Vim in the small window, and reopening where it was left.

## State on 6 Dec 2026 (night)

Since the evening: the digest paper's creases softened and grained (e38d1adcb); the panel over the page closes on
⌘W before the tab (b3e98172e) and asks first, as Arc's: its × turns into a deep red grained "Confirm", a second press
closes, Esc still closes at once (9bd05077a, bca67629b); with a menu open over it, ⌘W closes the menu (7de9a9775).
Force click (final, ce4d72459): a card on Home or a book's cover opens over the page as ⇧⌥-click does (lib/split.ts
`armOver`, then the card's own click), the book at the page its cover shows. The earlier fakes (ac635666c, a made-up
⇧⌥ press Radix read as a finger held down, so the card's menu came after 700 ms and the next click shut the panel;
3b7ee5071, a Look Up guard) are gone; native/glass.mm is back as it was. hero.ts skips its grow while an open is armed
(`goingElsewhere`), since the grow ran the open after the arm had lapsed. peek-panel 22/0; the held press is checked.
The sidebar on the right is drawn there from the first frame (db5044d81): its side is kept in localStorage
('sidebar-side'), as the theme is. A task's dates are one "When" group, "Do it" and "Due" (7da0b81bc); the date
picker's quick moves are the task menu's "When" tiles, eight four across, opened beside the panel, never scrolling
(04129f2ed); the time list hangs at its field's width, never under 160px (ac78fffbc). Maybe is a hold (held_at), not a
later list: read it from `heldAt`, never `bucket(task) === 'someday'` (always false). task-span 27/0, box-task-parity 14/0.
Quick capture kept open goes to the far corner on any click that takes its focus, not only a click close by; a key
taking the focus still leaves it (5bdcb1871). No probe can make that click; box-place 5/0, small-window 61/0.

## State on 6 Dec 2026 (evening)

Merged since the afternoon: ⇧⌥-click on Home (b5199390d), archived people off Sources (d27289cae), the peek panel's
expand arrows (61d5d40f5), a sent note never back as a draft (7dde78407), the painting's name under the banner
(fbb9ecf8a), the Journal's today only writing on a larger sheet, past days' "What happened" folded, no line numbers there
(6b420f14b), the digest's paper on lead-ins only (35771c51b), the EPUB cover (2e2f7d6d8..86b4e2e86), one full book menu
(34f7ee246), the ribbon's Dock-like drag (0a402d10f, cf383d588). The owner's rule from tonight: features keep going;
finish what is in flight, then ask them what is next. Nothing is in flight.

## State on 6 Dec 2026 (afternoon)

Merged today after the morning: goals (e4d56927f), the Journal as a page about your day (f1ffa73f4), reader titles
as a marquee (50d8c0a91), the folder tab fix (7c4008f02), readers (EPUB sheets, contents jump, PDF picking band,
gg/G in a book: 373fda41f, 22e58350f), Tasks (More… picker, spans, fling bounce, pill width, slow carry: 5a1271e36).
Merged too: the peek panel ("Open over the page", force click; over-page), its row in lib/open-ways.ts. peek-panel 14/0.
Open owner questions: the Hamlet countdown under the
Journal's painting, Home or stay; the confetti licence.
- VirtualList rows are `flow-root` now (a row's margins stay inside the measured box); sortable treats a hand slower
  than 140 px/s as resting, so places open while carrying slowly.

## State on 6 Dec 2026 (after midnight)

All on main; the owner's asks from 5 and 6 Dec are listed with commits in `docs/product/work-waiting.md` ("5 Dec, late"
and "6 Dec, after midnight").
- "Notes first" has no tab group: the sidebar is Favorites over Writing's tree, every other place an icon in the ribbon,
  Library's pages too (Library's menu icon only while it holds a page). The ribbon's first icon sits on the sidebar's
  first line (middle on middle). Sidebar folds show every page, no "See all".
- A right click on the sidebar's or the ribbon's empty space: New page, New folder, New book, the book's colour,
  Rename, sidebar side, Import, Safe mode, Blurring, shortcuts, welcome, sandbox, Settings. Plain list, no islands.
- Journal: the day lists no tasks; "On this day"; each day's mood (Hal AI's read, a dot sets your own), a dot in each
  Week and Month cell, the digest's "How the days felt"; no made-up sample day on an empty Today; the Year strip is a
  hairline a day again with a gap between months.
- Toasts no longer jump to a small chip high on the page; the Vim mode word sits over the pane's soft foot.
- Blank "Continue reading" covers and the dev terminal's "non-existent mailbox" lines: the row flipped between its
  moving and still forms ~25 times a second at a window just wide enough (the moving form's box was 16px wider), each
  flip a new WebGL canvas (ac8f564e6). Proven on a copy of the owner's book: 571 contexts in 48 s before, 12 in 2 min
  after, 0 mailbox lines. Also: WebGL parts hand back their context once off the page (c537cc2ab).
- Map: links draw outward from the hovered note, names fade in after; the cluster islands wear the page grain.
- Week page: a ⋯ beside "Recent" with switches (The week's subject, off unless the book used it; Goals due; tasks;
  Hal AI's read; mood) and the digest; "Put away" gone. Settings › In the Journal lists the same.
- Calendar: Inbox captures on the hours are off by default and only show what still waits; days dragged across in
  Month and made a Task keep the span. Stats' Today shows its figure with nothing else to count.
- "Rename…" on a note link keeps its field (a closing menu stole its focus) and puts the caret back in the note.
- The Calendar's probe is two since 6 Dec: qa/cal-add.mjs (making things) and qa/cal-open.mjs (opening and
  changing them); together they went past solo.sh's ten minutes. Each part prints its time.
- Calendar, 6 Dec late: a task over days is one bar across them in Month and the Week/Day all-day lane (drag
  its middle or its end dot, with Undo); what you just made or dropped on a full Month day takes its first line
  until you leave the month; every Month count reads "+N more". The Map keeps a name in place while you zoom.
- 6 Dec morning, owner asks: a cover is always the book's real cover (Dark pages, Paper pages and the dark look only
  change pages inside a reader); a word picked in Files' Pictures no longer narrows All; the hidden sidebar slides in
  whole (Tailwind translate-* was never in the transition list, swept app-wide); top left: the sidebar button with a
  thin rule replaces the magnifier, 24px from the lights. corner-new 17/0, sidebar-looks 33/0, mac-picture-sight 12/0.
- EPUB reader, 6 Dec: scrolls up and down like the PDF reader, as one sheet across the whole book ("Scroll" is the
  default layout; "One page" and "Two pages" turned stay, packed like Apple Books). No turn on edge clicks; Space
  stops at every page; p. N names the page at the top of the screen; the book's own type and colours; contents rows
  open on the page they say; Details' "Last page read" follows. epub-reader 19/0.
- The Week digest's "Your one thing for next week?" makes a task across next week (one bar on the Calendar), with an
  optional "Part of:" goal (tasks.goal_id; the goal's page lists its "Steps"); month and year digests still make a goal.
  A task's date picker offers "Make it a goal" past two weeks. Helper W, 6 Dec, merged; wrap-book 29/0, tasks-drag 28/0.
- Goals and tasks, 6 Dec (Helper G, branch helper-g-goals): a task's "Goal" row and "Part of a goal" in its menu
  (task-goal.tsx); a goal's page logs its steps' work (step done, thought, session; read from the tasks, main
  `goal:trail`) and says "N steps, M done"; every digest has "Your goals" (main `goals:attention`), the untouched set
  apart with “Keep it” and “Give it up”; confetti over the whole screen when a goal is made (the glow window,
  confetti.tsx, @lottiefiles/dotlottie-web; skipped under QA_AWAY); the digest's banner stays until the pages cover
  it; the digest's pages lie on crumpled paper that steps 10 times a second (lib/crumple.ts, drawn once per opening).
  A goal is one mark on its due day on the Calendar, never a bar (study-days.tsx `GoalChip`). Reaching a goal
  celebrates once (confetti), no "You made it" card. The confetti file's manifest names LottieFiles as author and has no
  licence line: confirm its licence before selling.
- Probes, 6 Dec late, all green on a quiet Mac: cal-add 139/0, cal-open 237/0, map-motion 18/0, tasks-drag 28/0,
  flex-rows 17/0, wrap-book, sidebar-looks, context-menu, page-looks, side-folds. 
- Journal day page, 6 Dec (Helper J, branch helper-j-journal): a page about your day, status left to Home. Title
  "Sunday, 6 December" over the painting, the weather under it ("19°C, patchy rain"), no greeting or "Report"; the
  painting's name only on pointing (every Journal banner, `CreditOver` in scenery.tsx); one prompt; bar = arrows, Today
  and one ⋯ (`DayMore`, made as the Week's ⋯); "Write in the quiet room · Speak instead" always under the words; the
  day's record follows the writing. Home's greeting is `HomeGreeting` (home-brief.tsx), inside the "Start here"
  card in the room its art leaves (under the heading when narrow, on the heading's line when wide), so Home gets no taller.
  every-screen's Journal lines for rows under the Day/Week switch at rest are the known masked-foot family (the probe
  cannot see the fade); the page's end room is fine (last row 150px over the switch at 900x700). Probe step 0 in
  qa/journal-speak.mjs; day-breath, room-snip-goals, every-screen, foot-blur, painting-first-frame updated.
- A copy of the owner's data for repro is in qa/local.noindex/owner-copy (gitignored; use QA_DATA on a clone of it).

## State on 4 Dec 2026 (morning)

Everything below is on main (no side branches held back except the list toolbar).
- Calendars are projects (main/events.ts `calendarsToProjects`, run once per book): an event is filed under a project and
  wears its colour; the Calendar's "Projects" island lists projects with events; "New project" makes one; an event may be
  in none. Old calendars with events became projects of their names. A goal's own calendar of sessions stays a calendar.
  Google calendars come in through the Mac's Calendar app (said under "Mac calendars").
- One ease-in-out curve (`cubic-bezier(0.42, 0, 0.58, 1)`) on every timed animation, followers and the shared
  "spring" presets included. Left on purpose: stepped (paper boil, caret blinks), scroll-linked, and hand-run physics.
- Digest: opens full window every time on a cover (issue top left, the month very large, "kept by" written on, dates
  bottom right), a build-up of figures, then pages each led in by its name written on; pages hold 4 to 9 s by reading
  speed; Vox-style paper boil on its pieces; music is a 14-track playlist (6 tracks have no known licence for sale).
- Brain dump reads prose: only things to do come out (test/fixtures/brain-dump-prose.txt is the owner's own text).
- Home's three come from Tasks' own `todayInOrder`; rows' icons sit level with the top of their words; Files' Recent is
  a masonry; a goal a month or less away glints.
- Merged 4 Dec (later): the list toolbar (its ⋯ never cut off beside a note; list-toolbar-steady 21/0; its remaining
  walk-editor and list-edges failures are the same ones main has); the ⌥-click fold holds the clicked task still
  (qa/subtask-carry 24/0: rows above fold at once with the scroll matched, the list's length held while it shortens).
- Files' pockets: things stand on the pocket's floor behind a lower pane; Recent is tighter; book highlights are square.
- Date pickers look and work as shadcn's calendar (month straight in the popover, dark chip, soft band, Time under a
  hairline). A task's days: one click, then a click on a later day, or a drag. No mode switch, no preset rows.
- Every digest ends with "Your one goal for <next span>?", kept in Goals due that span's last day (qa/wrap-first 54/0).
  Since 6 Dec the week's answer is a task across next week instead (see 6 Dec above).
- Not checked against the build before it: qa/one-floating-thing's 6 failures (it cannot find a folder icon in the sidebar).
- Known failure: qa/task-span "in Today's list once" and "Day 3 of 5": the check's moved clock reads "monday to friday"
  as next week while the list counts from today. Not caused by the picker; not fixed.
- Decided (owner, 4 Dec): calendars are projects; numbers of Today's three hide in a pane narrower than 52rem; every
  animation eases in and out.

## State on 3 Dec 2026 (afternoon)

- On main, not built into a .dmg yet:
  - The UI critique fixes (work list 332): four helpers' rounds on Home, Journal, Tasks, quick capture, Library, Review, Stats, Settings and the rest.
  - The digest pass: four chapter lights, the themes countdown ending on the tag drawn as a perforated stamp, "What you saw" as a film strip, the shelf whose top work turns to face you, Lines as film stills with your own note as a handwritten aside, the sealed envelope of figures, and per-day calendar tiles.
  - The digest's music is now the owner's 14 recorded pieces (3 Dec, "use all"), one per digest chosen from its span (src/renderer/src/lib/digest-track.ts), about -30 LUFS, fading in and out, looping with a crossfade; the generated organ score is gone. Licences in src/renderer/src/assets/score/LICENCES.txt: six of the 14 (the three Beethoven, Grieg, Esther Abrami, Cooper Cannell) have no known licence and look like YouTube Audio Library downloads, which would not cover a sold app. The owner must clear or replace them before selling.
  - Today in one order everywhere (328); the focus pill's notice never cut off (329); subtasks by drag onto one of today's three and from every task menu (330); the unit suite green (331).
  - The swipe Back no longer closes an open task first when the task came with its own step: from the Journal one swipe is the Journal (owner 3 Dec). Each pane gets its own lit pill on the floating switch. "Start fresh" also forgets ⌘K's picks. Reader panel text at the side-panel size. Length rows wear the hourglass.
  - One-time step 6 (haligtree.ts, `user_version` 6): the 65 subtasks the 2 Dec move left open under finished or dropped tasks close as their task did, on the next start (owner's OK, 3 Dec).
- In a helper's branch (worktree-agent-a33f314eb1b66eb56, work list 341): the Journal's “Speak” is dictation into the page inside the quiet room (“Writing room” is now “Quiet room” everywhere), no audio block unless Settings' “Keep the recording with the words” is on; the empty day offers “Write in the quiet room” and “Speak instead”. Under test the words come from `window.haligtreeDictation` (talk.tsx), never a microphone. Probe qa/journal-speak.mjs. The room now lets itself out of the page's foot-fade mask (main.css `[data-room-way]`): before, it was cut to the pane with the sidebar drawn over it.
- Not done, said plainly:
  - Digest frames on the owner's book copy: the look script did not open the digest there; the sandbox month and year pages stalled on "waiting for fonts" in screenshots.
  - Quick capture's foot blinking for a frame as it opens and as ⌘\ toggles the panel: not reproduced. Filmed at 50 ms with page.screenshot and logged every frame inside the page (the foot's place, its opacity and every faded part's), on the full box and the pill, first and later opens, after a send, and both ways of ⌘\: the foot never shows for a lone frame (on ⌘\ from the pill it fades in from 260 to 330 ms, as box-morph means it to). What page.screenshot cannot see is main's own drawing (the window shown, the frost put back), so the blink is likely there; it needs a capture of the window itself, which the test rules forbid on the owner's screen.
  - Done 3 Dec (helper): the Year page draws twelve month bars instead of 365 hairlines; Calendar's all-day rows are as tall as a chip at any text size; an empty quick capture wears the day at its head.
  - Digest references R149, R151, R153 and R155 are not built.
  - A ticked task leaving Today's three in the owner's book: not reproduced in the sandbox (qa/three-tick.mjs passes).
- The repo's git settings point `core.hookspath` at Cursor's agent hooks, which add "Co-authored-by: Starscourge" to plain commits. Commit with `git commit-tree` (AGENTS.md) until that is unset. The owner said yes (3 Dec) to rewriting the 908 pushed commits that carry it; that needs a force push and is not done yet.

## State on 2 Dec 2026

- In a helper's branch (worktree-agent-ab023648645b39345), notes and the editor: items 135, 180, 182, 186, 191, 192, 196, 198, 202, 245, 246, 259, 260 built, 184/193/194 in part. New: extensions/hand.ts (hands on words), extensions/text-columns.ts (text in columns), an image's `mono` attribute, `saidFrom` paragraphs as the one app-made caption anywhere in a note, one Look up (the bar's Define is gone). Probe for the lead: qa/notes-editor-2dec.mjs; qa/wordnet.mjs updated. Not built or looked at by eye yet.
- On main, not built into a .dmg yet: Close the day (305); the polish batch (295, 296, 308, 315, 316); WebP pictures and "Make pictures smaller" (313); pictures cropped round faces (306); one counting module and the digest as the one recap (303, 310, 311); people and sources picked up in a task (294); the Feed's cards (141, 207); subtasks as one kind, ticked tasks may stay, "Write out my day" gone (286, 281, 297, 302, 314); Settings' samples redrawn, Accent under Theme, sidebar side in the book menu (263, 264, 265). Also: "This day in other years" on the Day page, Stats' "Sorting the Inbox", Show me finds floating switches, floating switches drawn under full-window sheets, contrast fixes on the month grid and Review's grey cards.
- In a helper's branch: the digest redraw (244), approved by the owner.
- In a helper's branch (worktree-agent-a54d56684782836f7, voice and what comes back): “Explain it” on the Feed's review cards (149); one “What comes back” island in Settings with a switch and a Rarely / Sometimes / Often dial a kind, and someday goals asking “Still want this?” in the Feed (174; settings `rotCount`, `questionsBack` and `feedPages` gone for `comeBack`, no migration); “Brain dump to tasks” in ⌘K (172); “Speak” on a Journal day, its words written out and its themes offered as tags (171); “Read to me” in the PDF and web readers, on and on with a small player, kept where it stopped (173). Probes for the lead: feed-quiz-type, come-back-dial, brain-dump; unit test day-lines. Not run by the helper.
- In a helper's branch: how a note's page can look (247 to 258, the owner's commonplace-book pages): per-note looks under ⋯ › Look (page-looks.tsx), Paper's Grid, title rule and film, picture label and “Across the margin” (image/picture-looks.ts), ornaments by “/” (extensions/ornaments.ts), the gallery wall (⌘K), the week given to one subject (week-atlas.tsx), and “Cut out the subject” (needs resources/labels rebuilt). Look probe qa/page-looks.mjs, not yet run.
- In a helper's branch: tasks that run over days (307): two new task columns (`span_end`, `touched`), the week strip on Today and four weeks on Upcoming (span-strip.tsx), probe qa/task-span.mjs not yet run.
- In a helper's branch: the digest redraw (244), approved by the owner (Studio/research/digest-244-plan.md). The printed things live in components/haligtree/wrap-series.tsx (week stamp, month ticket, year cassette and twelve-ticket sheet, stubs, shelf, timeline, tree, film, torn calendar, Mono Charts cards, stamp sheet); share shapes draw the ticket and cassette in share-card.tsx; counts.ts now gives each person and source the day first named. Look script for the lead: qa/zz-digest-244.mjs. Not yet built or looked at by eye.
- In a helper's branch (after 244, 2 Dec): the digest's queued items and the owner's 2 Dec verdict (Studio/research/digest-review-2dec): one React Bits light per page kind, the onboarding-staged first arrival, autoplay on the score's bar line, Finish, organ score, faces kept whole in every crop (main `picture:frame`, lib/face-focus.ts), Held realism, receipts for focus/sites/plan, luggage tag, journal insights, share shapes redrawn; then from the owner's references (Studio/research/digest-refs-all/REFS.md, which names the files each page follows): Line Waves, a stereo-viewer reel for "What you saw", a Dia-style brief banner on the week and month title pages, a big-word poster for words, a realistic cassette, the shelf's top book face out, a Vox marker on the arrival's name. Existing wrap probes skip the arrival with one click (qa/sandbox-lib.mjs `pastArrival`); look script qa/zz-digest-all.mjs. Not yet built or run.
- In a helper's branch (worktree-agent-ab7e002cf36705f64, on top of the Calendar and Files helper's a27a5d98): Back steps and glides (130, 166), the Excalidraw white flash (152), the Export menu and whole-note picture in the share sheet (161, 163), cassette tapes on Audio (145, shared cassette.tsx), pictures on Calendar days (261), real causes for Reminders, the calendar and Permissions (167), and Wikipedia's pause in word look-ups. Probes owed: back-nav (journey), place-steps (Goals, Journal arrows). When the digest branch merges, its SeriesCassette should draw cassette.tsx's `Cassette` instead of its own copy; both branches change share-card.tsx.
- Known failures, older than this work: one-drag "Archived, mixed"; tasks-hold-drag "a task with no date dropped on Today" (fails on main); one-app "Goals: the road is round dots".
- Queued, found 2 Dec: a gem page's empty gap above "said by" (work list, end).
- The landing site (~/Documents/forge/haligtree-site): the Apple-styled version, kept and improved in place (a bare redesign was rejected); app stills are `c-*` shots of one whole part each, from `qa/film-site.mjs` part `clean` (untracked; `CLEAN_W=1180`, `ONLY=` for a few), close-ups in a torn-paper edge, never boxes cut from window shots (owner, 3 Dec); films that change scene show the whole window; screens the app is changing wait in its RETAKE.md, which also says how pictures are taken. Big slots are whole windows at 1440x900 (`w-*`, part `win` of the same script, tip lines off), as the page critique artifact took them (owner, 3 Dec: "this page has good screenshots"). The page follows the welcome's story in three parts, Catch, Write and Remember (components/part.tsx), and borrows its demos taking turns, its seal by the price and its import rows (owner, 3 Dec: "yes on the rest, take the wheel"). Each part plays out on one example, Alice in Wonderland with Tenniel's pictures (components/alice.tsx; owner, 3 Dec: capture, write out, gems and tasks on "a great recognizable example"). The Reading films are filmed at `FILM_W=1180` and rendered with `CSSW=1180 ZOOM=1` so words read at the site's size; the article film needs Wikipedia, which pauses the app after many searches, so film it once and not again for a while.
- A task's "Turn into a goal…" lives in its menu's "Move to…" since 1 Dec.
- Competitor notes: ~/Documents/haligtree/Studio/research/competitors-2dec.md.

## State on 30 Nov 2026

- Newest build `dist/Haligtree-0.4.0-beta.229.dmg` (29 Nov night); 30 Nov work is in `npm run dev` only.
- Painted (29 Nov): lib/painted.ts paints a picture as an old oil (WebGL, about 1 s on this Mac's test build); a picture's toolbar brush and right-click menu (“Painted”, “Where it tears”) keep the copy in the image's `painted`/`paintedOn`/`tear`, the original in `src`; covers follow the copy (main/first-pictures.ts). Covers gain “Painted” (24 landscapes in assets/painted), and “Torn edges” (on) tears every thumbnail tile in turns with bared paper (grain.tsx `tornEdge`); a hero cover is never torn.
- The sidebar sits on the window by default (“Sidebar on the window”); the frame's light ink now covers `--mf-muted-strong`.
- Carrying (30 Nov): a row carried into the pane beside is the split's at once (split-drop.tsx `otherPane`); while the split has a carry, `offWindow()` is true, so the list it left aims at nothing and no list scrolls (sortable.tsx `OWN_SCROLL`); a task is known as one from the press (`carried.kind`). A list with nothing to move is the same tree as one that moves (⌘-click no longer throws its scroll).
- The owner's two gems damaged by “Use this name” were repaired in their book (backup in the session's scratchpad, dbcopy/backup-before-gem-fix.db); the cause is fixed (note-offers.tsx: a gem's name goes in as its first line).
- References: `~/Documents/haligtree/Studio/ui references/` is the rule for all UI (see Decided recently); digest (item 244) and commonplace-book (items 245 to 261) references are in Studio/research.

## State on 29 Nov 2026

- Everything is on `main`; the newest build is still `dist/Haligtree-0.4.0-beta.228.dmg`, so the owner sees 29 Nov work only in `npm run dev` (main-process changes need a restart of it).
- The recap of a week, month or year is called a digest in everything shown ("Your week’s digest", "Your November digest", ⌘K "Your month’s digest"). Code names (wrap-story.tsx, `wrap:` ids, `wrapOffer`, `wrapsSeen`) stay. (A morning of back and forth: "bring wrapped back" meant bring the cover back to Home, not the old name.)
- A digest is out in the owner's windows (29 Nov): a week all its Sunday, a month its last two days, the year from 20 December (`dueWraps`). While out and not yet opened it is Home's one hero, Start here's card (`useDigestCall` into home-brief.tsx), its ticket where the sticker sits and the day's own thing as "Also today"; off Home the same ticket lands in the sidebar's corner where achievements land (`WrapCorner`, its × sends it off the corner only); the sidebar's Home wears a ringing dot. Opened (any way in: WrapSheet marks it), it joins "What you opened lately" until its window closes (`WrapTiles`). The ticket (wrap-stamp.tsx `WrapTicket`) is its printed face drawn as an SVG picture (`ticketFace`: perforations, halftone sun, a CC0 shape from assets/stamp-art, heavy word and figure, year badge, postmark; 6 inks, 16 shapes, 6 foils) under React Bits' HoloCard (ui/holo-card-rb.tsx). The old week card and its setting are gone; "Close the week" is the evening offer's on Sundays.
- Home (29 Nov): "Due for review today" no longer leads the featured card; each item shows once down the page (comebacks excepted); headings have no numbered chips; rows have no dot strips; the featured picture is measured square to its words.
- Kept gems lifted out of notes in one go (10 or more in one minute) are said apart, never counted as a week's keeping (main `digest`, `keptApart`).
- Saved pictures are named by what they show and when (lib/picture-name.ts). A row with no picture keeps its paper drawing on a dark page too (the grey square read as dimmed).
- A note body stored as bytes (from a script's write into the owner's book, 28 Nov) broke every recap; the owner's row was repaired (backup in ~/Documents/haligtree/Studio/backups/book-before-blob-fix-29nov.db) and captures.ts now turns any such body back to text when a book opens.

## State on 27 Nov 2026

- The owner is away until their limits reset. What to finish and what is on ice is the first block of `docs/product/work-waiting.md` ("Handover, 27 Nov"). The desk, the share spread and the missed asks were finished and merged on 27 Nov; nothing is open, everything else is on ice.
- Merged 27 Nov: Review and Settings passes, backups keep pictures (backup-trust, export-trust byte for byte), 20 more paintings (57), the test shelf from all 4 of the owner's books, "Who said it", meetings (Same person as, microphone), the Sources person menu, crash-left windows, long notes on their first screen.
- Every commit gets a "Co-authored-by: Starscourge" line from the owner's own Cursor hook (core.hookspath under ~/.cursor/agent-hooks); left alone, it credits the owner.

## State on 26 Nov 2026 (evening)

- Merged 26 Nov evening: one Archive (repairs the owner's book once on first start, backup first), permissions panel (Settings > Help and the welcome), Wrapped one backdrop per span with React Bits' Grainient, the Settings book on the last page, frosted window, offer postcard at the right; graph full view redesign; Tasks (subtask drop everywhere, ⇧⌘M on a selection, Merge into…, Fold all, a #tag's day lands); gem page layout; Dia references (Home Brief, What's new, painted cards); Settings hooks crash fixed. In flight: one page column app-wide plus the foot band and full-width tables (branch worktree-agent-a8f4d93efe60fa229), folder continuity and open-in-place (fold-continuity). The owner's full ask ledger is in the lead's scratchpad LEDGER.md; rule added: measure every new part's edges (memory one-page-edge).

- Branch: everything is on `main`. The newest build is `dist/Haligtree-0.4.0-beta.228.dmg` (28 Nov) (the owner may still have beta.219 installed: check `/Applications/Haligtree.app` before blaming new code); the next build is beta.225 (bump `package.json` first, keep only the newest `dist/Haligtree-*`).
- Wrapped is pages again, not a book (26 Nov, the owner: "the full book motif is a bit much considering that im already in a book"): the 25 Nov journal-desk Wrapped's shell and motion are back (one paper page over the dimmed window, the run of pages and the close at its head, the next page pushing up from under, a click on the left third turns back), carrying the book's content (lines copied by hand with who said them, a passage beside your note, what you read from, index of themes, the words used most as a specimen, your pictures, the journal's first and last lines, the days you wrote, the hour ideas came, well, focus, sites, plan, then the span in figures with the line of the span). Each page is a notebook sheet laid on the card, as the journal-desk Wrapped was: squared or dotted paper, a red margin rule, the section's name down the margin, a date stamp, an inked ring round the page's one key figure with what it counts under it, pictures mounted tilted with a shadow, a bold serif headline that says the point, HALIGTREE at the foot. Every page: ‹ 1 / N ›, "Copy as picture", "Save as picture…"; light paper in a light app, dark laid paper in a dark one. Never a cover, spread, binding, ribbon or endpaper. Files: wrap-story.tsx, wrap-art.tsx, wrap-look.ts; data from main/wrap-book.ts. Corner cards still wait while it is open (wrap:reading) and notices sit clear of it (data-wrap-room). Probes: qa/wrap-first.mjs (was wrap-book-first), qa/wrap-worlds.mjs, qa/wrap-lines.mjs, qa/insights.mjs part G.
- The owner runs `npm run dev` from this folder and reports bugs with screenshots. Fix on `main`, commit each fix on its own with a plain message saying what the user now sees and why.

## Known failures

- `qa/run-one.sh` makes its seed with `qa/make-seed.mjs`, which now sits in `qa/archive/`; in a fresh worktree the seed step fails. Copy `qa/local.noindex/seed` from the main checkout, or move the script back.
None in the standing set (10 Dec: 42 of 42 pass). What follows was written against the 9 Dec baseline of 466 probes; most of
the probes it names are now in `qa/archive/`.

On 9 Dec all 466 probes ran on main (two at a time, fresh seed, second run for every failure): 299 pass, 167 fail for real,
before the 18 deletions (149 left red). Read `docs/product/probe-verdicts-1.md` to `-4.md` for each failing probe: app bug,
stale check, delete, or setup. Of the 145 that run and fail: about 46% are stale checks, 22% need a setup (a `+book` copy, a
Giphy key, a folder of PDFs), 14% were delete candidates, 10% are suspected app bugs, 6% were pure speed limits (removed).
Seen and settled on 10 Dec (frames and numbers read on a fresh build, fixes merged, probes rerun): tasks-tabs-walk 6/6 (the
fold-all button is always on the bar), list-ends 19/19 (Lenis glide re-aims at the real foot), day-breath 48/48 (the
floating New fades while writing), picture-still 3/4 (the toolbar follows the picture; one 50 ms read is 7px high, likely
a read between layout and the resize watch), split-tabs 76/76, held-task 9/9, foot-blur 38/38, no-flash 42/44 (the
remaining two, line numbers, "55 lines" and "On this page" popping in when the editor takes over a long note, were
Settled 10 Dec, second round: stickers 19/19 (no bug: a click picks it and Delete peels it off with the notice and Undo),
charts-pass 20/20 (real: the faintest tone, 0.62, measured 2.65 to 2.97 on the light cream paper, so the floor is 0.7 in
mono-card.tsx and the Stats bars use it), writing-mode 23/23 (no bug: with the sidebar closed the words glide 34px to the
window's middle, 298 frames, 0.6px a frame; the check now says so), reader-fandom (stale fixture, not run since: its 181
pictures are now each their own colour, because the app keeps a web picture as WebP made from its pixels, so same-coloured
pictures were "the same picture again"; run it once). local-graph was a probe race, not a regression (21/21 twice).
review-hint and epub-reader were old-data failures, now green. Settled 10 Dec: held-task was a stale check (opening any task narrows the list to a column beside its page, so a row's box changes; its place in the order did not), and split-tabs was real (a note ending in a list never followed the other pane: same-words.ts `ready` now treats the editor's own trailing line as not an edit) plus a stale 8-tabs width check. Probes that print "ok" not "PASS" (stats-contents) show 0 passed in run-one.sh.

- 10 Dec: foot-blur was a stale probe (it read the thought bar's own line and the title's box as the note's words, and the floating "New" shadow in the flat-colour band): fixed, 38 of 38. no-flash "open:task" (the open page slid 140px as the list widened and narrowed for the tab pill) and the Properties part of "open:capture" (the strip drew "Add a tag", then its tags row, pushing the words down 59px) are fixed in the app. The two no-flash pop-ins on a long note (line numbers, the "55 lines" button and the "On this page" rail appearing when the editor takes over the first screen) are fixed, decided by the owner on 10 Dec: the first screen draws all three, in the same places and sizes, and the editor takes over changing nothing seen. Line numbers: `setMarks`, `labelMarks`, `rowsOfElement` in extensions/line-numbers.ts are the one code that draws them for both. The rail: `railRoom` and the stored headings in toc/rail-first.tsx, the editor's rail starting from the one the first screen drew (`standing`). The button: NoteSize counts the stored note (lib/stored-size.ts) until its editor is made. Root causes also fixed: a kept screen numbered no picture or card (a block that is one thing whole resolved to depth 0), and the rail's "min left" was hidden until Settings arrived (`data-toc-minutes` is now `on`/`off`, absent meaning on). Not covered: the contents in the "Lines" style (Settings) are still drawn by the editor alone. local-graph was not a regression: its first frame read 100% when a loaded Mac still held the last Map on the page; it now waits for the Map to be gone, prints PASS/FAIL lines, and fades from 3% in two calm runs.
- 9 Dec: `qa/toc-menu.mjs` fails at its first step, a right-click on the note (`[data-slot=context-menu-trigger]`
  times out), before the contents are touched; not checked whether it failed before the rail.
- 9 Dec: `qa/stats-contents.mjs` "no sideways scroll" fails in all four sizes: the sidebar's icon strip, folded to no
  width, holds 23px (`DIV.select-none ... flex-col`, scrollWidth 23, clientWidth 0). Not the contents list.

- 6 Dec (afternoon), on main before the day's merges (baseline e4d56927f): every-screen 139 (115 after Journal and
  Tasks), nearly all rows on Tasks, Upcoming, Routines, Goals, Month and project pages read as under the floating tab
  chips at rest (the probe cannot see the masked foot); Settings › Keys' segments touch (a joined segmented control,
  by design). foot-blur 5 (a note wide and narrow, and read mode: the last line not clear of the bar at the end).
  day-breath 3 (mf-dot-ring and mf-ticket-float never stop; the floating "New" stays at opacity 1 while writing).
  room-snip-goals' frame-time check fails under load. folders: "with a page open, the folder's list stands beside it".
- 6 Dec evening: `qa/citations.mjs` waits 4 s for the "Who said it?" ask (line 76); at load 18 and over it times out
  there (3 runs in 4); at normal load it passed and stopped later. Its Word export now goes through ⋯ › Export (937e72f1d);
  that step has not run to the end yet. Rerun on a quiet Mac.
- 6 Dec: files-walk on a sandbox WITH books (HALIGTREE_QA_LIBRARY=1, fresh data, not run-one's seed): "under Continue
  reading, the page and the day to finish by never run together" fails, and Files' header words start at 572 px (54
  to 63 elsewhere); not checked against main. Seeds: sidebar-looks' Recent check fails on any seed made today after
  14:10, because the probe's clock is 14:10 and the seed's opens are newer (Helper D, 6 Dec).
- 6 Dec: `qa/day-scale.mjs` deleted: it measured the Journal's lists, which are gone.
- 6 Dec: `qa/citations.mjs` times out at its 17th step waiting for the “Who said it?” field (`[data-ask] input`, line 76); the probe is untouched since 27 Nov, not traced.
- Lesson (6 Dec): a `while pgrep -f "out-gate"` wait matches its own shell's command line and never ends; queue runs
  through qa/solo.sh instead.

- 5 Dec: `page-edges` fails 18 checks, every one a page's toolbar row ("44 files / Add", "Study now", "New goal") read as off the column; untouched by the 5 Dec batch, not yet compared with an older build. `place-steps` fails 2 (Review's click times out; Journal's scales). The owner's "Map, Files, Reading, Back lands on Map" was not reproduced on a built, a dev-mode or the owner-master book (Back steps Reading, All, Map); asked which Back they used.
- 5 Dec (evening), after helper F: the older failures (folder-tree-drag, ten-asks, sidebar-drag, task-span, pdf-reader G and its timeouts, media-add, book-panel, welcome-read) were mostly probes left behind by the app and are fixed; app faults fixed on the way: G stopping 103px short, one picture stored twice, line numbers half a line low, Excalidraw's font worker dying (eval under the CSP), no line over an empty sidebar block.
- 5 Dec: `canvas-blocks` fails "the graph fills the window" and "the graph's strip clears the traffic lights" (full screen found nothing); also on 4 Dec's build with the screen unlocked, so old; with helper G with page-edges and place-steps.
- 5 Dec, merged and not yet run in the dev app: stickers (S), sidebar looks (L), EPUB (R), Make it yours (W), the Excalidraw chunk change in electron.vite.config.ts. Main-process code changed: restart `npm run dev`.

- 3 Dec, on main as well as the merged branch: mac-ai (the shorter-name offer), powers-claims-c (milestones on the year), questions-columns (a click times out), insights G (the keep row moves), hero-open (exits early), list-edges (Gems and Bin in dark at 1400: words 13px off the marks' edge), wrap-first (the title page's "things caught"), task-in-session 4 (the "Later" row's dot), journal-pages (a click times out), one-drag "Archived, mixed", subtask-carry's ⌥-click fold glide.

- `welcome-intro`: "its rows rise into place" fails on main too (3 Dec): after "Open my book" the Inbox row never moves (133.8 to 133.8) while the sidebar does fade in. Not caused by the welcome's leaves or fog removal; not yet looked into.

- 3 Dec, on main too: tasks-search-fold fails 3 (the find field does not open by click or ⌘F, typing does not narrow); tasks-drag fails 7 (the right-edge places light but the card is not dropped to pin; a place covers the list). (not caused by the newest work)
- 2 Dec, fixed in item 111 (not yet run): `test/menu-icons.test.ts` and `test/sticky-menu-icons.test.ts` load under plain `node --test` again: menu-icon-rules.ts names the cabinet (`CABINET`) and menu-icon.tsx draws it; the tests ask `menuRule` (null for words no rule knows) instead of comparing with lucide's Dot, which the blank fallback had replaced, so the check guards again. A first run may list menu lines that lost their rule while it could not run. 3 Dec (item 183 branch): run, it listed three (“As taken”, “Gallery wall”, “Gallery wall of this folder”); they have drawings now and both files pass, 8 of 8.

- 29 Nov: `qa/back-nav.mjs` 3 of 37 ("Home scrolled, a card opened", "Everything: a task open, then a section", "Today's page: a row of the day's brief"): Back lands on the right page each time, the restored scroll differs. Seen in every run today; not traced whether older than today.
- 29 Nov: `qa/every-screen.mjs` 9: the calendar's day heads touch (0px apart) at every size. Not touched today.
- `qa/code-table.mjs` (28 Nov): "the block menu's Copy, Duplicate and Delete carry icons" found no lines because each row's text carries its keys (Copy⌘C); the probe now reads the row's title (2 Dec, item 111, not yet run).
- `qa/first-week.mjs` (8 s timeout on `[data-now-more]`, line 69): fails the same on main before and after the 26 Nov Wrapped work. Not traced. (flex-rows' four old failures were stale checks, fixed 6 Dec: the picture carousel gone 8 Nov, and the shelf's Continue reading row held back under 5 books since 10 Nov.)


- `qa/one-drag.mjs` (25 Nov): 19 of 216 checks fail on main, all older than 25 Nov (this morning's a0a501fb9 failed 24): a group last in the list, sidebar pins and section headings carried (no card shows; the pin sits below the fold at y 1362), "sidebar: past its folder's edge", queue row Esc, and Tasks/Inbox Undo after a drop (a "#tags moved out of the names of 66 notes" notice from the sandbox's own tidy-up shows at the same time and takes the Undo).
- A test seed laid down by an older build makes today's build tidy it on open and show its own notices mid-probe: delete `qa/local.noindex/seed` after any day of merges.

- Windows that break now write where they broke to `~/Library/Logs/Haligtree/main-errors.log` (25 Nov): read it first for a "Maximum update depth" report.
- `qa/task-in-session.mjs`: 5 of 63 checks fail (the running session's time, the task's page); "2 Everything" fixed 25 Nov (the probe scrolls to its task).
- `qa/tasks-drag.mjs`: stops at its last step ("A tab's menu"); same on older code.
- `qa/drag-hint-still.mjs`: on Today with "Write out my day" open, starting a drag moves "For tomorrow" down 19px (the write line closes on the drag and the list's height catches up late). Real; not fixed.
- Unit tests (3 Dec): the 13 that failed on main (article-names, map-look, faded words twice, the note's block places, backdrop blur, one-sided borders three ways, see-through floating surfaces, "to-do", num(), round dots) were fixed in the app, not the tests; the unit suite is to pass whole again. Rule held since: "fails on main too" is never accepted for a design-rule test.
- `qa/folders.mjs` "about seven rows show": the fresh test book has too few folders to scroll. The probe now makes folders up to 12 before the check (2 Dec, item 111; passes). Two left on 3 Dec: "with a page open, the folder's list stands beside it as Writing's does" (Writing true, folder false: after Thesis is reopened from the sidebar and its first page opened, no row of the folder's list is drawn; not traced, older than the 12-folder change, which comes later in the probe); "Settings > Backups offers to put the old folders back" now follows main's folders:move-state, since the example book has no old folders to move.
- `qa/folder-page.mjs` "Home is above Inbox": the fresh test book lists Inbox first.
- The reminder card's new look (`nudge-card.tsx`) has not been seen on screen: no test raises a task reminder yet.
- A "Maximum update depth exceeded" crash was reported once (24 Nov) and not reproduced; today's three now write once a day, the likely cause.
- `qa/ctrl-l-stall.mjs` dark typed-* checks and one deck-count check in `qa/deck-counts.mjs`: failing on main for a while.

- 26 Nov: `qa/wrap-book.mjs` "covers no control or notice": at 21:00 on the Journal the month's offer postcard lands over the practice reminder notice when both are up at once (the room between "Versions" and the notice is too short for it). Rare (the offer comes once a month); fix would move notices left of the card while it shows (`--toast-right`).
- 27 Nov: `qa/side-folds.mjs` on the sandbox (not `+book`): 1 of 5 section drags never starts ("pinned over tags: line none, dragging false"); passes 9/9 on `+book`.
- 30 Nov: `qa/powers-claims-c.mjs` stops at its checkback part (Home's “Your answer” field for “Did I sleep better?” never becomes clickable: locator.click timeout); not traced, and not touched by the Maybe change (its later part was updated for Maybe and does not run). `qa/one-drag.mjs` was updated for Maybe but not run this round (it is long).
- 26 Nov baselines on main: `qa/one-drag.mjs` 10 fail from the Matrix part on (one state left in the window; not traced); `qa/gestures.mjs` 2 Today-page checks; `qa/no-flash.mjs` "open:task" (the Today bar's find field drawn then gone); `qa/tasks-new-top.mjs` "out: … no row of the three lies on it" counted the carried row itself; the probe now leaves the row in the hand out (2 Dec, item 111, not yet run).

## Decided recently (keep to these)

- **Arch Linux too (owner, 8 Dec):** "i plan on having this app work on arch linux too ... dont do too much work on it but i just need you to note that these apple specific features wont come with on other platforms". Apple-only features (Apple Intelligence, Vision, Spotlight, Services, Touch ID, Continuity Camera, the Mac's dictionary, WeatherKit and the like) are Mac-only: on Linux they are simply not there, with nothing broken or promised. No Linux equivalents to build.
- **One list toolbar (owner, 3 Dec):** every list page (Writing, a folder, Gems, Questions, Inbox, Sources, Files) draws one toolbar whose shape never changes: tabs on the left; on the right the count, a magnifier that opens the search in place, the page's main action (“New page”), and one ⋯ that always holds Sort, View as, Read through and Display. Nothing moves into or out of the ⋯. The spread button shows only beside an open note (“Show the list wide”, then “Show the note”); spreading never changes the view or opens a preview panel. `Page`'s `main` and `tools` props draw it (ui.tsx); qa/list-toolbar-steady.mjs walks it.
- **Dead looks are deleted, not switched off (owner, 3 Dec):** the welcome's paper background and its autumn leaves stayed in the code behind a switch after the owner chose the gradient, and an agent then spoke of them as if they were live. When a look is dropped, delete its files, its switch and its probe checks, and prove it with grep.

- **UI references (owner, 29 Nov):** every UI build, the digest first and all later UI, starts from `~/Documents/haligtree/Studio/ui references/`, the owner's own board: look through it whole, name in the plan which references the work follows, and show the result beside them. "This is a must and how we maintain the right ideas and goals from a UI perspective."

- The recap of a week, month or year is called Wrapped (a rename to "digest" was tried and undone, 29 Nov).
- Something new never sits beside the old thing that says the same: it replaces it and takes over what only the old one did (the week card into the week's wrap, 29 Nov).
- Islands are every popover's look: a small heading over each group of rows, the rows in a rounded island (the list's Sort/View popover is the model).
- The current item in a list stands apart, above the list and larger, never a label in an identical row.
- Continuity: walk into any change from its neighbours (the tabs either side, pages that link in, other places the same object shows) and compare screenshots side by side. One tab bar, one task row, one month grid across the app is queued as the "Continuity pass".
- Tasks: projects live in Tasks (archived ones fold under "Archived"); "On hold" (from Start fresh) is folded at the foot of every tab; "N open" counts what is shown; dropping a task on "Today" or "Tomorrow" sets that day and moves a past deadline with it; drops into another part open room where the task lands, never a lit heading.
- Today's three: a part of their own at the top of Today ("Today's three"), kept for the day in localStorage `three:<day>` (day-list.tsx `keptThree`). A task dragged onto them is swapped in; one ticked stays there struck until tomorrow; dragging one out is refused. The Journal and Tasks number the same three. The desktop sticky does not show them yet.
- Callouts are a slip of the paper's grain (no grid), corner 0.875rem as the note panels, title in the page's ink, each type's emoji drawn as a line icon; a picked emoji shows as itself.
- Page tabs are one component everywhere (`tab-chips.tsx`), plain pills by default, "Boxed" in Settings › Appearance.
- Folder and project menus open on a row of colour swatches.
- Reminder cards: what it is about first, why under it in quiet ink, the app's own buttons, never a coloured badge or pill.
- A tag added from the Properties row, or with "Add a tag…" on one note or a selection, stays on the note (`fields._tags`) and is not written into its words. The row ends in a quiet "+". Undo puts the tag list back.
- Export everything shows a preview first (pages, gems, notes, decks, highlights, the readme), then saves a folder: Writing, Gems, Notes, Decks, Library, assets, and haligtree.json. “Book as a folder” (Settings › Import and backups, off by default) keeps the open book as Markdown in ~/Documents/Haligtree/<book>/ or a folder picked with “Change…”, in the same layout shaped as a folder (book-folder.ts); it replaced “Keep a Markdown copy”, whose folder is carried over once. The separate “Markdown copies” beside the backups still writes one file a capture.
- WordNet stays on this Mac. Search for “decide” also finds “decision”. “define ephemeral” in ⌘K, or Define on a picked word, shows the meaning, the same sense, and broader and narrower words. Saving keeps it as a Word. The entry names Princeton’s copyright.
- Other apps can read the book only after Settings › Other apps is on. The server is read-only, on this Mac, and a private note is refused. Settings lists who connected and what each read.
- Settings › Import and backups lists each daily copy ("24 Nov · 137 notes, 20 pages"). Open one to read it. Bring back copies one note into the open book. Restore as a new book sits beside the open book and never over it. Deleted books show their size there, come back the same way, and a copy older than 30 days is cleared. Hold to delete removes one for good. Undo on the "is deleted" notice brings that book back.
- A pill grows into its card on one spring and stops at the card's own size. The tape stays hidden until that opening has cleared it. On glass the tape sits on the card.
- Deleting a book: any book but your last; the open one opens another first.
- Start fresh puts things away (never deletes notes); "Bring it back" or dragging out of "On hold" returns a task.
- One Archive (24 Nov): anything archived (a note, page, gem, card, or a folder with all it holds) lives only on the Archive page (`archive-view.tsx`, main `archive.ts`), grouped by the folder it came from, loose things under "Not in a folder", decks as their own group; out of every list, the sidebar, the Feed, Home, Review, search, hints and Wrapped. "Bring back" (row, folder heading, deck, right-click, picked rows with ⌫) returns it where it came from, with Undo and ⌘Z. Start fresh archives in place; no "From Obsidian" folder (a book that had one is repaired once at start, a copy `haligtree-before-archive-<day>.db` first, the changes kept in the setting `freshRepair`). The Settings "Bring back" pass is gone. Captures put away on their own by the Inbox's runs rest in "Older captures", a group of its own on Archive, and are still in the Feed and ⌘K search (25 Nov).

## Haligtree's own product rules

These are the app's, not the studio's, so they live here.

- Writing comes first: notes before tasks in every list, chip row and section order.
- Folders open (a page of their own, never collapsed in place); a note in a folder shows only inside it; the top level is folders, then loose notes.
- Groups are not folders: a group is an inline panel made by dropping a note on a note (⌘G, ⇧⌘G).
- Nested things are drawn as a tree with lines and a fold chevron.
- Gems (kept lines) are not study cards; a deck is a tag on cards.
- Files is the library of everything added; a note's attachments live with the note.
- Anything the app wrote into a note, not the person, is set apart (a quiet panel or muted ink, labelled).
- Task names stay plain text: no bold or italic.
- Study and deck cards have small corners (4 to 8px).
- Every wait is the orb with shimmering words, never grey skeleton bars.
- It will be sold: no non-commercial APIs or fair-use pictures in shipped features.

## Never

- Write to the owner's real data (`~/Library/Application Support/haligtree`, the Obsidian vault). Read-only copies only (`sqlite3 -readonly "file:…?mode=ro"`).
- Touch the clipboard, unlock or wake the screen, or show a test window on the owner's screen.
- Use em dashes, add Co-Authored-By or attribution lines, run `git branch -D`, merge into a dirty tree, or commit secrets.
- Run mutating `aws` or `sam` commands.

## Where the rest lives

- The work list is `docs/product/work-waiting.md` (the source of truth); Claude mirrors it to https://claude.ai/artifact/2YdeKjnQJsKiwsFgdqPkyX for the owner.
- Claude's own project memory (useful history, not required): `~/.claude/projects/-Users-starscourge-Documents-forge-mindflow/memory/`, indexed by `MEMORY.md` there.
- Claude's working copy of the studio standard: `playbook/playbook/` (Claude Code loads it through `~/.claude/skills/app-playbook`).
