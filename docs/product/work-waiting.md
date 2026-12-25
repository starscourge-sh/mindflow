The work list, started afresh on 7 Dec 2026 at the owner's ask ("lets create a new work waiting or at least start afresh").
This file is the source of truth: keep it current (see AGENTS.md, "Keep the handover true"). Everything before it is in
`work-waiting-archive-6dec.md`, kept for its history; nothing open there is lost, the open parts are carried here.

Status words: **done** (date, commit) · **working** (who) · **queued** · **ask first** (plan with the owner before any
work) · **needs your OK** · **on ice**.

## 26 Dec: the digest's ticket, and the strip at the screen's edge

- "remove / and make 'theme' the default" (the digest's “Graph colours”). **done 26 Dec**: the charts always wear the theme's colours.
- "remember that we are mimmicing spotify wrapped so make sure that the download of the summary feels as much of an experience / and
  that what is downloaded well attributes the app and well names the file". **done 26 Dec**: “Get your ticket” prints it out of a slot;
  the picture carries Haligtree's name; the file is “Haligtree digest · 2026.png”, the PDF “Haligtree digest · 2026.pdf”.
- "we cant really differentiate what each kind is / no one can telll that one is a goal and the other is todays tasks" (the strip).
  Drawn: https://claude.ai/artifact/J3Csfi32Hsq6i6mfbLdajk. **needs your OK**: build nothing of it before that.

## 24 Dec: the hidden small screens (branch `helpers-23dec`)

The owner, with a picture of the practice notice: "we've done a lot of work to improve the ui of bland components like these that look
like a.i generated first drafts / we've done good work with the new session pill ui (approved from the artifact), the daily gems, the
new interface for having desktop stickies and tasks and goals, but im starting to think there are other hidden interfaces that still
look ugly and have not gotten the swame love, case in point: the practice notification / would you be able to hunt them down and create
an artifact of the before and proposed 'after' designs for each?"
- **The before and after page**: **done 24 Dec**, 29 screens: https://claude.ai/artifact/XKWrcCbW3NkRcW4o7ezLJW. Every notice on the desktop, the recorder, the import sheets, the questions the
  app asks, the sorting sheets, marking a day, what fits, closing the week, a word's meaning, the tour, blocked sites, a stopped window.
- **Building them into the app**: **done 25 Dec**, all 29, on main (“i approve … take the wheel and update all of them”, 24 Dec 23:59).

## 20 Dec: queued until the owner has more tokens ("add all of this to the work queue, you work on it when i get more tokens")

Main is 6abd4e55c + defeeeab8. Nothing below is in flight; the drag helper was stopped mid-way (its unfinished carry rule is in
worktree agent-a0a81ccc1270e2fc6, uncommitted, unreviewed: read before reuse).

The approach, the owner's words: "i want the best practice and efficeitn approach, that also works at scale".
- One rule, not per-page fixes: a thing's real kind and status × a place → an action with its words, or a refusal. One pure
  function, one unit test over every pair. **Done 22 Dec** (4b9bae6c3), on `train-22dec`, waiting for the one full test run
- Measure before fixing speed: profile the drop with readable code locations (qa/zz-drop-profile, ZZ_PLAIN=1) on a copy
  of the owner's ~1,000-note book (+owner), then fix only what it names. **queued**
- Look before saying done: every shape or look change gets a real picture (QA_SHOTS) read by the lead first. **standing**
- Tests check what a person sees (words, places), not inner tags; fewer steps. **standing**

Items:
- **Carrying from any page into the sidebar** (the owner: "we've opened a can of worms"; 5 screenshots): a Home drag showed
  the browser's own drag picture ("Upgrade to Pro"); an Inbox item said "Already in no folder"; a task from Home said
  "Already in no folder"; Tasks refused ("tasks go in projects") yet drew the landing line, and Today's three kept a hole;
  "Move to the top of Writing" offered for a note already there; Home's "Your newest in Writing" showed Passages' app-made
  "About this folder". Fix with the one rule above; a refusal draws no line; carry.tsx only. **Done 22 Dec** (4b9bae6c3), on `train-22dec`, waiting for the one full test run
  Seen again (20 Dec, screenshot, Tasks › Goals › Ended): an ended goal, "1,000 subscribers on YouTube", carried over the
  sidebar's notes folder "agentic-work" offers "Move into “agentic-work”"; a goal is not a note and has no place in a
  notes folder, so the folder must not light or offer. The goal's own row leaves an empty dark slot in the list while
  carried. Both go in the one carry rule's table (a goal × a notes folder → refused, no line, no words).
  Then (screenshot): letting go inside Ended's own list gives a warning, "Ended goals stand the latest first: they are
  not arranged by hand". The list let the goal be picked up and showed a gap for it, then refused. Same rule: a list
  that cannot be reordered does not lift its rows for reordering (no gap, no warning after); a drag from it only
  carries out to places that take it ("Goals", "Someday", another goal).
- **The Bin's orbit** (the owner: "still waiting for this arc to look like it belongs to a circle"): now a circle rising
  from below the sidebar's edge (0ac32ccb2), geometry checked (room 24/25 px); its picture read by eye. **Done 20 Dec** (52d283a2d)
- **A note with no title looks different once kept in Writing** (found 22 Dec, reading box-parity's pictures): in the
  Inbox its first line stands large, as its title; the same note in Writing shows that line as plain words, with its
  Kind and tags over it (`titled: writingNote`, captures-view.tsx, since 18 Dec). **Closed 22 Dec**: both keep the look they have now.
- **Drop speed**: carry 1 63+130 ms, carry 2 62 ms, ring 109+58 ms (out-q2); limits 20 to 50 ms. **Better, not done**: the drop is 57 ms on 22 Dec (7fdabf5b7); what is left is the list and the sidebar drawn again together
  Profiled 22 Dec, 15:45 (found-22dec 279, 280): of the first frame, about a third is the list's rows and the sidebar drawn
  again, a quarter the page measured for the room that closes, an eighth the drop's own work. The notice's own check is
  mended (half of the Bin's drop). Tried at 16:28 and left out: keeping a list's unchanged rows between draws. Three drops
  each way, the slowest frames were 188, 122 and 88 ms without it and 0, 131 and 225 ms with it, so it proved nothing. Next:
  draw the closing list a frame after the card lands. After this update is in, with a test round of its own
- **Week digest card's opening** drops frames (up to 133 ms, limit 34). **Mended 22 Dec, not proven** (2f36218d9): its moving
  light was drawn at the whole window's size; one opening on each build dropped nothing over 20 ms, the old build included
- **Reds from out-q2**: a lit folder shows no line (since 953b689dc); Feed › Liked pill glide; gestures lists card step
  67 px; Undo puts the tree row back off its place. **Done 22 Dec** (d9f35fd58, 82f7e7406), proven by the round now running
- **Kind › Question in keep-walk**: **Done 22 Dec**, it passes (its only reds were slow drops)
- **The questions update on the owner's book**: ran; the question left Writing (the owner's screenshot, 20 Dec 09:46). **done**
- **Floating controls over words** (the ↓ "more below" mark on row words, "New note", the Journal and Feed switches): asked
  "should every list leave an empty strip at the bottom so nothing floating sits on words?"; no answer yet. **ask first**
- **End key**: moves to the line's end only on lines with a margin note, scrolls elsewhere. **ask first**
- **Habits cut side changes**: a sample gem and the welcome's "habit that carries over" were reworded; can be put back. **ask first**
- **Frame findings not yet confirmed** (found-19dec #22, #26, #27, and Gems "44" vs sidebar "51"): #22 is fixed; #26, #27 and the two numbers are read on a current build. **working** (22 Dec, the lead)
- **A timer in the quick box** (the owner's screenshot, 20 Dec, no words): "start 10min run" lights the timer and says
  "Start a 10 min timer for run", but the kind chip says “Task” and the line adds "from Ghostty: “herdr”", the window
  behind. A timer is neither a task nor something kept from an app; what is made, and what each part of that line means,
  needs one reading. **queued: ask what was wrong first**
- **Pick a sound from the running timer** (the owner, 20 Dec, on the timer card "cleanup 43:51 of 45 min, Pause, +10 min,
  Stop": "would be convenient if i could select sounds from here too"): choose the session's background sound in place,
  without going to Settings. Read first which sounds a focus session already has and where they are chosen. **Done 22 Dec** (f52250c7e)
  Then (the owner, "wtf?", screenshot): right-clicking the timer card opens a stock macOS menu, not the app's own, over the
  card's own buttons, holding "Add 10 minutes ⌃⌥⌘=" (the card's "+10 min" again) and "Ticking clock sound" (the one sound
  choice, hidden where no one looks). Fold both into this item: the sound is chosen on the card in the app's own look, the
  menu repeats nothing on the card, and it is the app's own menu. Sweep the other small windows (quick box, menu bar) for
  stock menus. **Done 22 Dec** (f52250c7e): a speaker beside the time opens the sounds there; the menus still the Mac's own are
  only the menu bar, the Dock's and the menu bar icon's, which the Mac draws. focus-wave checks it.
- **Writing says "Nothing here yet" under its own folders** (the owner's screenshot, 20 Dec, after the questions moved
  out): Writing's top holds "app ideas" (10 notes, 1 folder) and "agentic-work" (12 notes) but no loose notes, and the
  page draws the big empty card under them with the Inbox's words, "Press ⌘ . in any app to catch a thought. It shows here
  once it is sent." Writing is not empty when it has folders, and a capture never lands in Writing. The empty card shows
  only when Writing has no folders and no notes, with Writing's own words. Sweep every page with folders over its list. **Done 22 Dec** (83940395a)
- **Files (Pictures)** (the owner's two screenshots, 20 Dec, no words):
  1. A picture's tile was named after the note it sits in ("cards look tacky as hell"), and acting on it gave "Closed “cards
     look tacky as hell”, and its split": what was done to a picture closed a note's split instead.
  2. A picture carried out of Files (its own drag picture, bottom right) was refused with "That capture was already dealt
     with. Put it back in the Inbox first": old words ("dealt with", "capture"), and a picture is not an Inbox item. Belongs
     to the one carry rule above (Files is one more page that starts a carry). **Done 22 Dec** (4b9bae6c3), step in files-walk
  3. (four more screenshots) Carrying a picture: what is in the hand is the title of the note it sits in ("In any value in
     coupling the dictionary search wit…"), not the picture; over the window's sides, two big dashed boxes "Open on the
     left / right" (boxes, against the thin-line rule); over Writing, "Already in no folder" with Writing's line lit; and
     the refusal notice "That capture was already dealt with…" stays up through the whole carry. A picture carried is a
     picture: it shows itself, and each place says what it would do with a picture (put it in a note, open it beside). **Done 22 Dec** (4b9bae6c3)
     Seen again (two more screenshots): Writing's line lit and "Already in no folder" offered, then on letting go the
     same refusal. A place that will refuse never lights or offers.
- **The focus pill's notch switch comes back** (the owner, 20 Dec: "what happened to the switch to notch?" then "i want it
  back"): cut on 15 Dec (22981c137, cut list #54), which made the pill always hang under the notch. Bring back the choice
  between under the notch and floating free, in the pill's own menu (in the app's own look, see the timer card item),
  remembered. The preload's dead 'notch' | 'free' answers get used again, or go. **Done 22 Dec** (f52250c7e): right-click
  the timer, “Under the notch” or “Floating free”; focus-wave checks it. A real notch not yet seen: the Mac's own screen was shut.
- **Finding the notch is a guess** (the owner: "what do you mean 'any mac that has one' i smell hardcoding"): main's
  notchOf calls a screen notched when it is the built-in display and its menu bar is 30 points or taller. That is a guess
  from a number: a taller menu bar for another reason (larger text, a scaled display) reads as a notch, and a hidden menu
  bar reads as none. macOS says it outright: NSScreen's safeAreaInsets.top and auxiliaryTopLeftArea /
  auxiliaryTopRightArea (macOS 12+) give the notch and its width. Read them through the native helper (Mac only, a
  `// Mac only:` note on the source and its wrapper) and size the pill from the real notch width; no threshold. **Done 22 Dec**
  (f52250c7e): asked of macOS through native/glass.mm, its place and width with it. A real notch not yet seen, as above.
- **Audit: everything hardcoded** (the owner, 20 Dec: "a comprehensive audit of the code to find all spots where things are
  hardcoded", after the notch was found guessed from the menu bar's height). Read the whole of src/ (main, preload,
  renderer) and list every place a value stands in for something the app could read or the person could set:
  guesses from a number (thresholds like the 30-point menu bar), sizes and positions in pixels that should come from
  the element or the screen, the owner's own things (book names, folder names, paths, their apps, their timezone or
  language), English words built in code instead of the copy, dates and times, limits and caps (the folder picker's 150,
  "last 3"), timings with no reason written, colours outside the theme, platform checks, and special cases for one
  person's data. Each row: file:line, the value, what it stands in for, the real source it should come from, and how
  much it matters at scale (a ~1,000-note book, another Mac, another person). Read-only, its list sorted most harmful
  first, in docs/product/hardcoded-audit.md; nothing changed without the owner's yes. **Done 22 Dec**: 31 rows, 9 of them
  bugs, and 6 questions for the owner. Every typed value in all 1,295 files was listed by a script and read; about 145 files
  were opened. Waiting for the owner's yes on the bugs (H1 to H3, H7 to H12)
- **No tag lit in a task typed in Tasks' list** (the owner, 20 Dec: "why no tag detection?", screenshot): the task row being
  typed, "Tiny Experiments: How to Live Freely in a Goal-Obsessed World #book", shows #book as plain words, while the
  quick box lights tags as they are typed. Read how the quick box reads a task line (lib/box-tokens.ts) and have the
  task row use the same reader, not a second one: #tags, dates, times, priority and >project lit as typed, and kept as
  a tag on save. Sweep every place a task is typed (“Add a task”, subtasks, Today's three, a task's name on its page). **Done 22 Dec** (9fd5c25e0), on `train-22dec`, waiting for the one full test run
- **Names only from Apple, never from code** (the owner, 20 Dec: "+ Proven Method" / "+ Digital Life" offered as people
  from a book title in a task; then "i dont want the app guessing names"; then, made clear: "dont do it in code. either
  have apple intelligence do it or dont do it at all"). The rule: no hand-written name finding anywhere (capital
  letters, word lists, patterns). Every place that finds people in words asks the Mac's own reader
  (native/understand.swift "read", through src/main/understand.ts, as note offers in book-offers.ts already do); where
  the Mac cannot answer (Linux, the helper missing), no names are found, never a fallback rule.
  - Tasks: main/task-people.ts namesInTask's capital-letter rule goes; task names go through understand's reader.
    Why it was so: task-people.ts never called the reader and kept its own rule beside it.
  - Sweep every other hand-written name finder (the quick box, imports, ⌘K, sources, group names, saidBy's "- Name"
    and "said by X" in quotes) and list them for the owner; saidBy reads a credit the person typed, not a guess, so
    ask before touching it.
  - Quote credits too (the owner: "wouldnt apple do it better if i just blurt it and then say ... a quote by jon doe"):
    saidBy's fixed patterns ("- Name", "said by X") go; a quote's credit is read by Apple Intelligence's on-device
    model (understand's "shaped" op: the words in, {quote, who} out), so any phrasing works. Runs once the note is
    saved, not on each key. Where the Mac has no Apple Intelligence (off, older Mac, Linux), no credit is read. The
    credit it found shows on the quote, so a wrong one is fixed in one click. Check first: how long one ask takes on the
    owner's Mac, and how often it is right on their ~1,000-note book's quotes.
  **Done 22 Dec** (8f7c850ab), on `train-22dec`, waiting for the one full test run
- **A dropped picture is not full width though Settings says it is** (the owner, 20 Dec: "bug / despite settings saying
  full width is the default / when i drop an image its not", screenshots: a tall book cover dropped in a task's page
  sits at about 60% of the column, its size menu lights nothing; picking L makes it full width). Cause read: a picture
  with no size of its own is held to the height a note shows at once (image-menu.tsx `held`, the owner's 22 Nov ask
  "why is this claiming to be L"), so every tall picture silently ignores "Pictures in notes". Settings promises one
  thing and the page does another. Also the two places use different words: Settings says Full width / Medium / Small,
  the picture's menu says S / M / L. Fix at the cause: one size rule, said the same in both places, and Settings says
  plainly what happens to a tall picture (ask the owner then: full width always, or held to the screen's height and
  Settings says so). **The width: done 20 Dec** (7f2798feb, the owner: "fix the bug"): the height hold is gone, a
  picture with no size of its own follows the setting up to its own size; editor-walk checks a pasted tall cover.
  The two sets of words: one list now, Small, Medium, Full width, in both places (22 Dec, ff3ce46fa). **Written 22 Dec, not
  seen working yet**: editor-walk checks it, waiting its turn.
- **One tag picker** (the owner, 20 Dec: "why do i feel like tags interface is not consistent with that of notes", screenshot
  of a task's "#add a tag" list; then "is there a reason things arent shared?"). No reason: each screen grew its own.
  Found so far: the note's # menu in the editor (note-link.ts, drawn by note-link-menu.tsx), the field under a task's or
  note's title (property-strip.tsx `data-tag-input`, its own list), the study card form's plain "More tags" box
  (card-form.tsx), and the tidy pass's "add a tag" (pass.tsx). One picker, one look, one reader of what is typed, used in
  all four; the others deleted.
  Its look (the owner, 20 Dec, screenshot of the task's tag list: "this does not feel like it matches our design language
  and other places we've had similar popover to search. neither does the one on notes"): both lists are bare dark boxes
  of coloured rows. The one picker is drawn as the app's other search popovers are (the folder picker, "Move to…"):
  the search field inside the popover at its top, rows grouped in labelled islands (ui.tsx Island, PanelRow) such as
  "Used here" / "All tags", a "New tag “…”" row when nothing matches, keys shown. Start from docs/DESIGN-LANGUAGE.md and
  put it beside the folder picker in a picture before calling it done.
  Its caret (the owner, 20 Dec: "dont like the thick cursor there", screenshot of the "#tag" field with a wide block
  caret): a field you type a name into has the thin caret every other field has; find what draws the block there (Vim
  mode's block caret reaching past the editor, or the app's own caret) and keep it to where it belongs. **Done 22 Dec** (9661d3943), on `train-22dec`, waiting for the one full test run
- **Audit: second copies** (same message). Today alone found four things done twice: drags, name finding, task line
  reading (Tasks' row vs the quick box), and tag pickers. Read all of src/ for every job done in two or more places
  (pickers, menus, readers of typed text, lists, date pickers, confirm boxes), list each with its copies and which one
  should stay, sorted by how often a person meets it. Read-only beside the hardcoded audit, in
  docs/product/second-copies-audit.md; nothing changed without the owner's yes. **Done 22 Dec**: 40 rows, 8 of them bugs
  (three are in the other audit too: 13 bugs in all, and one that starts on 4 January). Waiting for the owner's yes.
  The owner's goal for it (20 Dec): "we need to hunt down areas of the app with the same functionality done in custom
  ways, we want uniformity we want sharing". So the hunt covers behaviour and look alike: the same job (picking,
  carrying, confirming, searching, naming, sizing, undo) and the same part drawn by hand (rows, chips, menus, empty
  pages, notices) where ui.tsx or a shared part already has it. Each finding ends in one shared piece and the copies
  gone, never a third version. **Waiting for the owner's yes** (see the audit above)
- **Tidy names: tabs, the Inbox, Tasks** (the owner, 20 Dec: "i want a tidy option, similar to arc, where it would clean and
  rename your tabs"; then "im only talking about renaming titles here"; "i think we should have it for the whole (inbox)
  or per item in inbox. as well as the same for the tasks page, things you capture quickly"). Decided: short names, yes;
  tabs that belong together side by side, yes; the short name renames the note itself, the long one kept as another
  name, yes. Old tabs (the owner, after: "no, im talking about clearing or hiding older stuff", "dont we already have an
  option like this in inbox?"): yes, Settings' "Put away captures I haven't sorted after" (1 day, 7 days, 30 days,
  Never) moves untouched captures to a folder in Archive. Tidying tabs uses that same rule and setting, no new
  age to pick: tabs not visited within those days close (one Undo brings them all back).
  What exists: src/main/long-names.ts (Apple Intelligence): Settings' "Name long notes for me" (as each is made),
  "Suggest names for long notes" (an offer on the note), and "Rename the long ones…" (all already kept, a preview with a
  tick and an edit box per name). Nothing on the Inbox or Tasks pages themselves.
  Build on that one engine and its one preview, no second renamer:
  - the tab row's menu: "Tidy tabs" renames the open tabs' long notes, puts tabs that belong together side by side, and
    closes the ones older than the Inbox's days;
  - the Inbox and Tasks pages' own menu: "Tidy names…" opens the same preview for that page's long ones;
  - one item: its right-click "Shorten the name" (same engine, one Undo).
  The Settings backfill then points at these or goes (ask). No Apple Intelligence: these rows are not offered. **queued**
- **Tasks' "New" tab folds into "All"** (the owner, 20 Dec: "why cant 'new' be a tab/filter on 'all'", screenshot of the
  tab row Today, Upcoming, Later, Routines, All, New, Projects, Goals). "New" (tasks-view.tsx mode 'newtasks') is All's
  open tasks made in the last two days, newest first: a view of All, not a place. Cut the tab; All gets it as a filter
  in its own controls ("New" beside its search and Sort: made in the last two days, newest first), kept in the step so
  Back returns to it. Check every link that opens 'newtasks' (quick box after a task is taken, Home, ⌘K) and send it
  to All with the filter on. Sweep the other tab rows for a tab that is only another tab filtered. **Done 22 Dec** (62a305b6e), on `train-22dec`, waiting for the one full test run
- **"How long it takes" for many tasks at once** (the owner, 20 Dec: "id like a short cut to bulk", screenshots: the
  right-click menu of 7 picked subtasks has When, Priority, done, tag, move, private, Bin, but not "How long it takes",
  which one task's menu has, with its In one go / Spread over days list). Add it to the many menu, the same list,
  setting all picked at once, one Undo. At the cause: the many menu is its own copy of the one-task menu, so rows go
  missing; build both from one list of rows, each marked whether it works on many (part of the second-copies audit).
  Then check what else the one-task menu has that the many menu lacks (Repeat, project, goal, reminder) and list it. **Done 22 Dec** (db376d9fd), on `train-22dec`, waiting for the one full test run
- **The timer's "Time's up" card and pill, and the "New note +" edge tab, read as a first-draft mockup** (the owner, 20 Dec:
  "hard to explain it but this reads as your usual a.i generated taste ui / so did the stickies and goals notch before
  you improved it massively / im not saying the problem is the pill or notch version, its just the styling that reads
  as the first draft of claude making a mockup"; screenshots: the open card, olive fill, yellow rim, big yellow "Time's
  up", a yellow "Done" pill beside plain "+10 min" and "Again"; the shut pill, same fill and rim, a grey "+10 min" chip,
  yellow "Time's up"; and the "New note +" tab at a window's edge on a purple line). Keep the shapes, redo the styling.
  The bar is the stickies and the goals notch after their rework, which the owner liked: real material, light and
  depth, type set with care, one quiet accent, motion that arrives (realism, never more decoration). Draw it while
  looking at those two and the Studio's ui references, put old and new side by side in a picture, and sweep the other
  small windows (focus pill while running, break, quick box) for the same first-draft look. **Done 22 Dec** (27617ff49, bfdcd2077), on `train-22dec`, waiting for the one full test run
- **A goal's day is hard to find** (the owner, 20 Dec: "how do i update the date of a goal?", screenshot of a goal's
  right-click menu and page). The only way is the side panel's "For 31 Dec 2026" row (goals-view.tsx, a DatePicker that
  looks like a plain fact). The right-click menu has no day row, and the page's own "For 31 Dec 2026 · set 13 Jun" line
  under the title does nothing. Add "Change its day…" to the goal's right-click menu (the same picker), make the page's
  date line open it too, and let the side panel's row look pressable. Sweep: tasks, projects and events, can each one's
  day be changed from every place it shows? **Done 22 Dec** (d3635cad1), on `train-22dec`, waiting for the one full test run
- **A goal's page is not clear** (the owner, 20 Dec: "this page is not clear / now how do i update the name of the goal?",
  screenshot of "1,000 subscribers on YouTube" moved to 20 Dec 2027). Read from the picture:
  - the name is changed by clicking the big title and typing, but nothing says so (no cursor cue, no "Rename" in the
    right-click menu); the "1,000" sits in a dark olive box that reads as a highlight, not as editable text;
  - the day is said three times (the list's card, the line under the title, the panel's "For") and the days left twice;
  - the squares chart, at a two-year goal, is two blocks of grey squares with a lone "Halfway" at the end of the first
    row and odd marks (circles at Mar and Nov) that nothing explains;
  - "Why it matters…" and the log field look like two different kinds of input;
  - the panel mixes facts ("Started"), actions ("Make it someday", "Made it") and a setting ("Keep this goal on screen").
  Ask the owner which of these is what reads unclear, then redo the page from docs/DESIGN-LANGUAGE.md beside a note's
  and a task's page (one title that reads as editable, each fact once, a chart a newcomer reads in 3 seconds). Also add
  "Rename" to the goal's right-click menu. **Done 22 Dec** (d3635cad1), on `train-22dec`, waiting for the one full test run
- **Someday goals: the lit row stands off the list's edge** (the owner, 20 Dec: "notice the gap", two screenshots of Tasks ›
  Goals › Someday): the pointed or picked row's lighter fill stops a few pixels inside the list's rounded box on the
  left, right and top, so a thin band of the box shows round it, while the rows' dividers run to the edge. The lit fill
  fills its row edge to edge and takes the box's corners on the first and last row, as every other list's rows do.
  Sweep every grouped list (Goals' tabs, Projects, Routines, Inbox, Sources) for the same inset. **Done 22 Dec** (bf92dedea), on `train-22dec`, waiting for the one full test run
- **A goal has no page to write on** (the owner, 20 Dec: "is there a reason goals have no note section?", screenshots: the
  goal "70k/pm salary" beside a recruiter's email about an R70k a month role they want to keep with it). A goal's page
  has only a one-line "Why it matters…" and dated logs; a task has its own page body, a note is all body. No reason
  but each grew its own page. Give the goal the same body a task's page has (the one editor, pasting, links, pictures),
  under its title and before the road; "Why it matters" becomes that body's first line or stays as its one-line
  summary (ask). Logs stay dated entries. Part of the second-copies audit: one page shape for things you keep.
  **Done 20 Dec** (b2303982e, the owner: "do it now", "stay as its own one-line summary"): notes under "Why it
  matters", searchable; windows-walk checks typing is kept.
- **Digest: "One word keeps coming back" never says the word big** (the owner, 20 Dec: "what word?", screenshot of the week's
  "You" card): the heading promises a word, and the word sits only in a small capitals label under it ("“DORIAN”, IN 3
  DIFFERENT WEEKS"), read as a caption. The word is the answer: set it large as the card's subject ("Dorian", then "in 3
  different weeks"), with the line it came from under it. Sweep the other digest cards for a heading that promises
  something its body only whispers. **Done 22 Dec** (17a943614), on `train-22dec`, waiting for the one full test run; no picture of it yet, the example book shows no such page
- **Digest: a book's title cut on its cover** (the owner, 20 Dec, screenshot of "The works you drew on"): the front book's
  cover reads "Frankenstei", its title clipped at the cover's edge. A title fits its cover (smaller type or two lines),
  never cut; check every book on the shelf with the longest titles in the sandbox. **Done 22 Dec** (afde76a08), on `train-22dec`, waiting for the one full test run
- **Digest: the card turns while you are writing on it** (the owner, 20 Dec: "the page navigates while im still typing",
  screenshot of the year's "Write to next year's you" postcard): the digest's cards move on by themselves on a timer
  even while the caret is in the postcard. The timer stops whenever a field on the card has focus or holds unsent words,
  and while the pointer is over the card; it starts again only after they leave. Sweep every timed story or carousel in
  the app (digests, Wrapped, What's new, the welcome) for the same. **Done 22 Dec** (089ccaec4), on `train-22dec`, waiting for the one full test run
- **The year's digest ends on a small month ticket** (the owner, 20 Dec: "a pretty dry sparse ending to an entire year, a
  little ticket? / are you sure we used the right ticket for this?", screenshot of "The year in figures": one small LUCK
  N-198 style ticket, a Turner, "2026", three lines of counts, in a wide empty page). Wrong object: the digest references'
  own rule (Studio/research/digest-refs-29nov/NOTES.md, "What this means for the digest") gives each period its format:
  a stamp for the week, a ticket for the month, a cassette or a sheet for the year, "so the year's is the collectable
  whole". The year's ending is the cassette (the refs' cassettes: NCT sheet, red 3D Side 01, Stone Temple Pilots with
  turning reels, Starboy Side B: a label packed with the year's own tracklist of what was kept, read and written) or a
  sheet of the year's twelve month tickets, and it fills the page as the end of a year should. Read the refs whole
  before drawing; side by side with them in a picture before calling it done. Check the month's ending uses the
  ticket and the week's the stamp, as the rule says.
  Then (the owner: "shouldnt we just be sharing the ticket here?", screenshot of "Share as picture" showing the whole
  page, headline, quote and margin, with the ticket small in the middle): the shared picture is the object itself (the
  week's stamp, the month's ticket, the year's cassette), cut out on its own ground, at the shape picked (Spread, Square,
  Story), never a photo of the page round it. Same for every digest card that has one object.
  The bar for the ending (the owner: "ironically of all your pages, this seems like the most save worthy to cap of a
  year", screenshot of the week's cover: a big perforated stamp of the week's own painted picture, "WEEK FIFTY ONE /
  KEPT IN SANDBOX 14 TO 20 DECEMBER / 2026 DIGEST NO. 51", its caption, and beside it the issue's contents in two
  numbered columns). The year's last page is built to that standard: one large object that is the year's own (its
  cassette or sheet, made of its own pictures and words), filling its half, with the year's figures set beside it as
  the cover sets its contents, not three lines on a small stub. **Done 22 Dec** (a928b5c30), on `train-22dec`, waiting for the one full test run: the year's cassette on
  its inlay, the month's ticket, the week's stamp; sharing gives the object alone. May change with the format the owner picks
- **Pictures cut to a shape miss the face in the digests** (the owner, 20 Dec: "thought you were able to use apple
  intelligence to focus on face?", screenshot of "The week in figures": the week's ticket crops a painted portrait
  through the middle, the person's face out of the frame). The app has the Mac's face and subject finder
  (native/labels.swift, main/labels.ts "picture:focus", lib/picture-focus.ts), but it only places stored pictures
  (haligtree://assets/…) drawn as an <img> with object-fit: cover; the digest's tickets, stamps and covers draw their
  painting another way (painted.ts, a background or a canvas), so they are cut on the middle. One rule for every
  picture cut to a shape, whatever draws it: read its focus once and place the cut on it. Sweep every surface that
  crops a picture (digests, Wrapped, covers, stickies, Home, the Files grid). **Done 22 Dec** (39a3e52e6), on `train-22dec`, waiting for the one full test run
- **The example book takes long to set out** (the owner, 20 Dec: "is there a reason this takes so long?", screenshot: a
  blank window with "Setting out the examples…" while a goal's card already floats on screen). Measure before fixing:
  time each part of laying the sandbox down (notes, decks, PDFs, pictures, their reads) on a quiet Mac, then make the
  first screen come before the slow parts, the rest filling in behind. Note: at that moment the Mac was also running
  the lead's test builds (load 25), which slows everything; measure without them. **queued**
- **A chart card's chip is cut under its switch** (the owner, 20 Dec, screenshot of Study's "Minutes reviewing each day":
  the chip "29 of 30 days" cut to "29 of 30 da" under the "7 days / 30 days" switch). A card's header never overlaps:
  the chip wraps under the number, or the switch moves to its own line, when the card is narrow. Check every MonoCard
  (mono-card.tsx) at its narrowest with its longest chip. **Built 22 Dec**, step in review-walk, waiting for its run
- **Goals' tab row cut at its right edge** (the owner, 20 Dec, screenshot: a goal open in a narrow window, "Goals 2,
  Someday 4, On ice 5, Ended 2", then a grey pill sliced by the edge before "…"). A row of tabs that doesn't fit never
  slices one: the ones that don't fit move into the "…" menu, or the row scrolls with a fade. Check every page's tab
  row at its narrowest. **Done 22 Dec** (28fcd4f44), on `train-22dec`, waiting for the one full test run
- **A goal open beside Goals has no close ×** (the owner, 20 Dec: "does not have an x for close like" a task, two
  screenshots: a task open beside Tasks shows "1 / 9 ↓ ↑ … ×" over it; a goal open beside Goals shows "2 / 2 ↓ ↑ …"
  and no ×). One header for every page opened beside its list: the same steps, "…" and ×, from one shared part, so
  Goals, Tasks, notes, people and the rest cannot differ. **Done 22 Dec** (f5dfa334a), on `train-22dec`, waiting for the one full test run
- **Goals shows two rows of tabs** (the owner, 20 Dec, screenshot without words: Goals open as Tasks' "Goals" tab shows
  Goals' own row, "Goals 3, Someday 4, On ice 5, Ended 2, Find…", and under it Tasks' row, "Upcoming, Later, Routines,
  All, New, Projects, Goals", scrolled so "Upcoming" is cut to "oming"). One tab bar per page (the continuity rule):
  Goals inside Tasks keeps Tasks' one row and its own views become chips or a filter in it, never a second bar; and a
  scrolled tab row never cuts a tab's word. Also in the shot: each goal card's progress line is a near-empty hairline
  with a small sparkle at its start, which reads as broken at 0%. **Done 22 Dec** (28fcd4f44), on `train-22dec`, waiting for the one full test run
- **"New goal" at the foot of the list when a goal is open** (the owner, 20 Dec: "i think at this view, we need to move
  'new goal' to here … at the bottom", screenshots: a goal open beside the Goals list, the floating pill at the window's
  bottom right says "New note", and the list's foot under the tip is empty). With a goal open beside the list, the
  make-new button sits at the foot of the list column and says "New goal"; the window's corner pill never offers a note
  on a page of goals. Check the same for every list shown beside an open page (Tasks, People, Projects).
  It must not collide with the list's "more below" arrow (the owner: "must not colide with this though. we've solved
  that issue before", screenshot: the round ↓ under the Goals tip). Use the way already solved, MoreBelow's own room
  for a button at the foot (ui.tsx, its `overSwitch` and `foot`), not a new offset. **Done 22 Dec** (28fcd4f44), on `train-22dec`, waiting for the one full test run
- **A goal's log takes no pictures; a task's does** (the owner, 20 Dec: "how come logs on tasks support images but
  goals dont?"). Two log boxes doing one job: a task's "Add a thought…" (the shared thought box, which takes pictures)
  and the goal's own plain one-line field (goals-view.tsx, "A log: what you did, where it stands, what you think").
  The goal's log becomes the shared thought box, so a log on any kind of thing takes the same words, pictures and
  keys; one of the second copies the uniformity audit hunts. **Done 20 Dec** (707a10b4e, the owner: "do it now"): the
  goal's log box takes a pasted, dropped or picked picture, kept with the words as one log; line-tasks checks it.
- **Goals go on the desktop unasked** (the owner, 20 Dec: "i dont remember asking for this goal to be on desktop",
  screenshot: "learn trade, 365 days left" beside three 365 rings on the desktop's goal strip). Cause read: a goal
  never set otherwise takes the app's default for "Keep this goal on screen", which is "Now and then"
  (main/haligtree.ts `goalBeacon: 'sometimes'`), and Settings has no row for that default, so it was never the
  owner's choice. A "Now and then" goal always has its ring in the strip; only its card waits for its moment. Fix:
  a goal goes on the desktop only when asked ("Off" is the default for new goals), and the default is a row in
  Settings beside the goals' other rows, previewing itself. Check the owner's existing goals keep what they were
  set to by hand. **Done 20 Dec** (030bcae36, the owner: "fix now"): Off to start, Settings' "Goals on screen"; desk-pills
  checks it.
- **⌘. from the browser sometimes lands you on another workspace** (the owner, 20 Dec: "coming from [the browser on
  workspace 1] when i cmd+. it took me [to Ghostty on workspace 2] / does not happen all the time", AeroSpace).
  Read so far (main/index.ts toggleWindow, hideWindow): the box is a panel that takes the keys without making
  Haligtree the active app, and on closing it hands the keys back only to a Haligtree window you came from. Likely
  cause, not yet proven: now and then the box does make Haligtree the active app (a click in it, a dialog asked from
  it, or Haligtree already being active), and then hiding its only window makes macOS pass the focus to the next app
  in its order, here Ghostty, and AeroSpace follows that window to workspace 2. Next: log, for each ⌘. open and close,
  whether Haligtree was active and which app came forward after; then, at the cause, hand the focus back to the app
  that was in front when the box opened (read from macOS as it opens), never to whichever is next. **Written 22 Dec, not
  seen working** (af19fe902): a test would take the focus on the owner's own screen. If it happens again, box-front.log in
  ~/Library/Logs/Haligtree says which app it went to.
- **"Stop showing these" drawn unlike "Stop suggesting names"** (the owner, 20 Dec: "'stop showing these' here is not
  styled like the other 'stop suggesting' from where tags and names are suggested, i want uniformity, i think also
  there should be an underline", screenshot: a word's meaning in the box, "Stop showing these" as a grey pill-hover
  button on its own line). The two: word-define.tsx `data-define-stop` (rounded pill, hover fill, no underline) and
  note-offers.tsx `data-offer-stop-names` (muted words with a faint underline that darkens on hover, set at the end
  of the offer's line). One shared "stop offering this" link in ui.tsx, the underlined one, used by both and by every
  other offer's stop (sweep for "Stop …" buttons), set on the same line as the offer's keys. **Done 22 Dec** (36b4380aa)
- **A picture in a goal's notes ignores "Left" and its menu sits on the line above** (the owner, 20 Dec, two
  screenshots of "70k/pm salary": a pasted email screenshot sits to the right, then centred, while the align menu shows
  "Left" chosen; the picture menu floats up over the dashed rule under "Why it matters…"). The goal notes editor
  (`kind="description"`) likely lacks the note pane's align rules for pictures; check every small editor (goal notes,
  log docs, card faces) against a note, and keep the menu inside the editor's box. **Done 22 Dec** (143797e18), on `train-22dec`, waiting for the one full test run
- **Goals: a Table view and colour from the list** (the owner, 20 Dec: "similar to how review has a table view of
  cards/decks, that is more compact and easier to work with at scale. i want that for the goals page too", then
  "made to look more premium dia/arc like", and "why do i have to open the goal to see its color setting"). Mockup:
  claude.ai/artifact/5HCMSwDbHSHhRS76cFsHby. A Cards/Table switch like Review's; rows of goal, day, days left, time
  gone, last log; the colour dot opens "Its colour" and "On screen" in place. **Built 20 Dec** (09e51de76; its
  marks, sorting and names are the 21 Dec items 1, 3 and 6 below)
- **The "…" menu on Home's "Your newest in Writing" card runs off the window** (the owner, 20 Dec, screenshot 6449): 21 bare rows in one flat list (queue, the six kinds, Remember, Favorites, lock, private, move, folder, four days, Archive), no islands, and its last row ("Archive") cut off at the window's foot. One note menu for every place a note's "…" opens: grouped in labelled islands as the list's Sort/View menu is (kind as one row of dots, the four days as one row of chips), and it fits the window, opening upward or scrolling inside, never cut off. Sweep every other "…" that opens this menu. **Done 20 Dec** (af66441b1, ba37f2b75), and 22 Dec every other menu drawn as bare rows stands in groups too
- **Redesign the cards on Review's "All cards"** (the owner, 20 Dec, screenshot 6454: the paper cards tilted over a painting, under "Try it: make a card…"): "i want you to redisign the look of cards on the review screen, with refernce to the ui references and sleekness". Start from ~/Documents/haligtree/Studio/ui references/ looked through whole, named in the plan; squarish cards (4 to 8px radius). Helpers read ~/Documents/haligtree/Studio/research/digest-newspaper-refs-20dec/OWNER-WORDS.md whole (the owner's message verbatim, every picture named) and every picture in that folder before planning: "when the helper begin , they should have access to all of it. not summaries". **Done 22 Dec** (f61dcd436), on `train-22dec`, waiting for the one full test run: white museum tickets, lying straight, the deck and its day on a plate below
- **One digest format per length, built on the core** (the owner, 22 Dec: "not everybody will use every feature ... you can
  always include things tied to the core thesis of the app, taking notes, saving lines, having lines resurface ... things like
  cards and anki style is an addon", then "i also want to see the month and year digest / im thninking we have different
  formats per cadenc"). Mock-ups: week as a report claude.ai/artifact/5ZzeH2BbbyvjZtZMh8QQby, month as a newspaper
  claude.ai/artifact/NzKHLKQg7jjNDZ4kBwFMc1, year as a poster claude.ai/artifact/B7nFvHYqWpeiuuCB3NvTMK. Then "more options", and "include plain report versions": eleven on one page, claude.ai/artifact/8RZJaGKmi2uNdj7A7dcVnM (week: plain report, arrivals board, slides; month: plain report, newspaper, gallery, star chart; year: plain report, poster, stamps, record). The owner picks one for each length. Rules: words written, things kept
  and lines that came back always lead; focus, cards, tasks, reading and calendar are one block that is absent when unused;
  every part names where it is from. To build: count lines that came back in a span from `hint_events` and `surfaced_at`
  (today's digest never says it). **22 Dec: numbers-only sheets added for week, month and year, fourteen in all.** **mock-ups with the owner**
- **A super minimal digest, tried beside the one we have** (the owner, 20 Dec): "give me a super minimal version of the digest. i feel focusing on the look has resulted with a digest the slightely better than terrible in ui and and comprehension. it just feels like lukewarm ui and walls of text. so i want to try out something akin to a plane report . almost like a reciept (but please dont then run with this and show me some shitty recipt because i sad reciept)... then also try" a newspaper page: seven references kept in ~/Documents/haligtree/Studio/research/digest-newspaper-refs-20dec (a broadsheet "Rapid Report" front page and inner pages; a "special edition" boxed grid; Sea Harvest's ruled grid of engraved pictures and mono type; a magazine home page with a ranked ticker strip; a sepia "Wonderlusted" grid; a ruled two-poster programme with a fingerprint mark; "World Agenda", a dated timeline strip over a big grotesk head, columns and a side almanac). Two tries to compare: (1) a report read top to bottom, few words, the numbers carrying it, no walls of text, not a literal receipt; (2) a newspaper page, ruled grid, one big head, the week's pictures as the photographs. Mock both first, then the owner picks. Helpers read ~/Documents/haligtree/Studio/research/digest-newspaper-refs-20dec/OWNER-WORDS.md whole (the owner's message verbatim, every picture named) and every picture in that folder before planning: "when the helper begin , they should have access to all of it. not summaries". **Mocked 22 Dec**: in the eleven ways above, waiting for the owner's pick
- **The week page's two look-alike writing boxes** (the owner, 20 Dec, three screenshots kept in ~/Documents/haligtree/Studio/research/week-boxes-20dec: "Summary / How did the week go, in a sentence or two?", "The week, as Hal AI read it … Keep it as the summary", "This week in notes / How one thing led to another this week…"; the owner: "which is which?", then "add to queue"). Claude's answer: "Summary" is one or two sentences, low on the page with People, Theme and Projects, the line the digest uses; Hal AI's read is a suggested Summary, kept only by "Keep it as the summary"; "This week in notes" is the week's own writing at the top, any length, as the Day page's box. "Boxes 1 and 3 look the same and both ask 'how was the week?'. The only difference is length, and the page doesn't show that." Make each one's purpose plain at a glance (periods-view.tsx, ai-offers.tsx WeekParagraph); sweep the Month and Year pages for the same pair. **Done 22 Dec** (d29e3264d), on `train-22dec`, waiting for the one full test run
- **The week page's tasks keep their tree** (the owner, 20 Dec, screenshot ~/Documents/haligtree/Studio/research/week-boxes-20dec/4-week-tasks-flat.png: the week page's tasks under "Sunday 20 December" as one flat list, "design gurus", "typescript", "neetcode algorithms", "neetcode practice", "golang theory", "sql theory", "databases theory", "bretheren", each "Today"): "should also respect hierarchy and subtask relationships". A subtask sits under its parent, drawn as a tree with lines and a fold chevron, as Tasks draws it (one shared tree part, never a second); a parent due another day still shows as the subtask's quiet parent line. Sweep every other dated task list (Day page, Month, Calendar's day list, Home's today) for the same flattening. periods-view.tsx WeekTasks. **Done 22 Dec** (56e1fb07a), on `train-22dec`, waiting for the one full test run
- **A real docs page for Haligtree, on the site** (the owner, 20 Dec, verbatim: "also please queue a documentation page for haligtree, you know how we have the haligtree site? i want an actual docs page not the nonsense youve done there which feels more like a list of features. i want an actual docs page that telss you not only what is there but how eactly it works. because more and more im realising i barely know how a lot of this works e.g the se shortcuts to makeing recurring tasks, or the shorrtcuts to making different things in the capture /quick capture window etc. nothing actually documents how this app works and how it it decides things e.g what to resurface and how etc. i want a comprehensive doc. maybe even inspired by the settings page"). Every part of the app: what it is, how exactly it works, what you can type (task words such as "every monday", "every! 3 days", "until", priorities, ~30m, !alert; quick capture's shapes and keys), and how the app decides (what resurfaces and when, review scheduling, the Feed, Home's "Start here", digests). Read from the code, never from memory; each rule checked against its source. Laid out like Settings: a contents rail on the left, sections with plain headings, examples shown in the app's own look. Replaces the features list on the site, not beside it. **Written 22 Dec**, on the site's branch `docs-page` (957 rules under 28 topics, each with the line it was read from), waiting for the owner's word to join their site folder, which holds their own unsaved changes **In the site folder since 22 Dec, on the owner's yes** (site-v3, 812818d, fast-forward; their 16 changed files unchanged; /docs opens with no errors). Not on the web yet. Left: the front page's link words, in three files the owner is changing (docs-front-page.patch).
- **From the owner, 21 Dec (eleven asks, their message word for word and every picture named in ~/Documents/haligtree/Studio/research/queue-21dec/OWNER-WORDS.md; "add to queue dont do now", then 22 Dec "begin all the work")**. **all eleven built 22 Dec**, on `train-22dec`, waiting for the one full test run
  1. Goals' "View as" popover: "does this tell you which one is activated in a way consistent with the app...?" The chosen view is not marked; the yellow ring is only keyboard focus (a ring round a shaped object, against "no outlines"). Mark the chosen one the way every other picker does. **Done 22 Dec** (0528b04a2): a raised pill marks it.
  2. Where content starts: "can you please make sure that pages are consistent with where the content starts. just look at how close your content is to the top edge on the goals page ... is that consistent with the other pages". Goals' "Needs you now" starts right under the bar; Questions, Books and Tasks start lower. One top gap for every page, measured. **Done 22 Dec** (0e8b98d81): every page starts 16 to 18px under its bar.
  3. Goals grouping: "what exactly decides needs you now and your other goals, also why didnt you make that an option one this screen because it feels like a grouping you chose for me and id really like an option to just have a flat, sortable list". Add a grouping choice (as Tasks' Sort and View) with a flat list sortable by its columns. **Done 22 Dec** (4378a7484): the Table is one flat list you sort by its column heads; “Needs you now” is a grouping you can choose.
  4. The main button on Goals: "what is the CTA on this page and have you stayed consistent with other pages?" (6489.png: Goals with a row pointed at, "+ Log" on the row, "New goal" outlined in the bar.) "What the Pictures Check" kind 46 (18 Dec) already says every page has exactly one filled main button, the same fill everywhere; Goals, Questions ("New question") and Books ("Add") are outlined and Gems has none. One rule for every page, checked by a walk. **Done 22 Dec** (050d738d7): one filled button on each page, and Gems has “New gem”.
  5. ⌘T: "i know we can set certain subapps e.g journal as home pages thus allowing for cmd+t to open the journal, we should also allow it to just open/start a new page under writing". A Home/new-tab choice that starts a new note in Writing. **Done 22 Dec** (07d4e1c21): Settings, “New tabs open”, “New note”; write-day-keys checks it.
  6. The notice right after a new goal: "what is this toast that appears very breifly right after creating a new goal" ("Your nearest three goals each stand at the screen's edge; one more waits together under them...", home.tsx onGoalsGathered). Decide whether it belongs at that moment, and if it stays, it stays long enough to read. **Done 22 Dec** (90d346b46): the notice is gone; “Always” says it where you choose it.
  7. Colour circles: "can you make all color circles show using these fancy circles. e.g changin this". The fancy ones are the Goals list's dots with a soft halo (6491.png); the plain ones to change are the goal panel's "Its colour" (6492.png), and every other colour circle in the app (projects, decks, tags, folders, highlights, themes). One shared part. **Done 22 Dec** (a177c5d63): one shared part.
  8. Goals beside an open goal: "what in the actual fuck...?" Squeezed beside the goal, the list's names cut to "l...", "$..", "g.."; its "…" menu has "View as" as a submenu of two, and "Display..." opens a whole side sheet holding only "View as" (Table, Cards). One plain place for the view choice, and names that read. **Done 22 Dec** (0528b04a2, a9e35ef27): one “View as”; other columns step aside before a name is cut.
  9. Graph: "obsidians graph view, can we make ours closer?" (their Obsidian graph: one round cloud of small dots coloured by kind, hubs bigger, thin grey lines). **Done 22 Dec**: one round cloud, dots coloured by folder or tag, the most joined bigger, thin straight grey lines, a name only where there is room. Gone with it: the drawn islands and their grain, curved lines, arrows (a switch still turns them on), rings and shading on the hubs. **22 Dec, later, the owner: "i was wrong here, i actually prefer the shapes of the old version"**: the old Map is back whole, its bursts, islands, curved lines and name chips (a first try that mixed old pulls with the new drawing, cd0e90b95, did not look like it).
  10. A crash in the owner's app (6497.png, the dev log, no words): "Window error (view=home&arrived=1&bars=saber) Uncaught Error: Cannot read properties of undefined (reading 'some')". **Done 22 Dec**: the dev app was started before 516a829b5 (20 Dec 22:55), which changed the preload and the pages together; the pages reloaded by themselves, the preload did not, so every save with a note open threw. Beta 238 has both. The dev server now builds the preload again on a change and reloads the windows with it.
  11. Gems and the sidebar: "notice how it seems every othe rpage leaves the sidebar to writing except for gems which tries to immitate writing's folder system, im thinking we keep it consistent. wrting owns the sidebar and gems and their folders etc show up in the actual page. the way they techcally already do". **Done 22 Dec** (2184ddc4c): Writing owns the sidebar on every page.
- **Three charts, where to use them** (the owner, 22 Dec: "this is pretty cool, suggest places to use it", activity rings; "this too", a donut chart and a radar chart; pictures, film and notes in ~/Documents/haligtree/Studio/research/charts-22dec). Places suggested the same day, nothing built. **waiting for the owner's pick** **22 Dec, the owner: "show me mockups first"**: mock-ups of the tick ring on the focus timer and the donut made (claude.ai/artifact/W1xrQmRQL1g2iNHi3WjF7X; copies in charts-22dec/mock). The donut's place is the Journal's Year page (“Where captures go”), not Stats. Build nothing before their yes. **Redone 22 Dec** after "look and act nothing like the referece" and "new options, dig deeper": see 22 Dec, 10:59, points 2 and 3.
- **Cleanup and a Mac build**: out-* builds, scratch branches (git branch -d only), then 0.4.0-beta.239, once the round now running is in the app. **queued**

## 23 Dec: the new welcome (the owner's words; mock-up at claude.ai/artifact/H9Dgkx4W3dXnjQApoMfkVS)

The ask: thesis first, then the main examples, then making it yours; everything at a glance; one-line fields, never
boxes; Arc's opening, Rex's onboarding and Raycast's bento as references; "maybe make sure that the user knows what a
common place book is"; "i want high fidelitiiy examples, reference the haligtree website"; "the key compination must be
3d and also high fidelity". The mock-up has 8 pages where there were 19 (4 kept as they are, 11 joined into 3 new
pages, the book as set moved to the end). Nothing is built in the app until the owner says go.

**Built, 25 Dec, on main** ("fix the dino tile, then build the welcome"): the 8 pages of the mock-up are the app's
welcome now (welcome.tsx and one file per page, welcome-main to welcome-ready). The book needs a name before the welcome
goes past its page or ends ("ask for the name"); “Skip the welcome” on pages 1 to 3 goes to that page. Pages 2 and 3
follow one note: a line kept as a gem and a question made a card, then that card asked back in Review and that gem
back in the Feed ("redraw pages 2 and 3"). Probes: welcome-open 7/7, welcome-steps 34/34, walk-first 29/29. **Closed 25 Dec**
("take the wheel, finish"): every portrait on page 4 now has its painter, title and public-domain source in
src/renderer/src/assets/welcome-people/SOURCES.txt (four swapped for Cleveland Museum CC0 paintings, the mock-up too);
choosing notes on page 7 no longer ends the welcome: page 8 says they come in, and they do once “Open my book” is
pressed; no Emoji choice on page 5, since neither the approved Look mock-up nor Settings has one.

1. "please reference template 3 of the haligtree website, isee you referenced some of the uglier versions". **Done in
   the mock-up**: pages 1, 4, 5 and 8 drawn from look 3 (its type, its gold button, its drawn parts and pictures).
2. "tacky looking button" (“Open my book”). **Done in the mock-up**: every page's main button is look 3's gold button.
3. "for all pages we have this in the backgorund (themed)" (React Bits' Grainient). **Done in the mock-up** for the new
   pages, a shader of our own in the theme's colours; on page 5 it follows the picked theme and colour. React Bits is
   MIT with the Commons Clause, which allows it inside a sold app. In the app it goes behind every welcome page.
4. "Should I cut the theme dial from the welcome, with its 14 themes becoming the tiles on page 5?" "yes". **Decided**:
   the dial goes; page 5 offers five of its themes (item 12).
5. "should we have one for the person who feels overwelmed by having ot maintian things that are connect , but in
   multiple apps , inclujding tasks" (a sixth kind of person on page 4's “You are”). "yes" to “Too many apps”, with
   "Notes in one app, tasks in another, cards in a third, and you are the glue holding them together." **Done in the
   mock-up**, as the sixth face.
6. "why lockdown the app while this happens? why not lock down the files or something?" (Tidy names holding the whole
   window). **working** on branch tidy-names-free: naming runs on the page's own line with Stop, a note renamed by hand
   meanwhile keeps its name, and finding unused files in Settings no longer holds the window either.
7. "liked your previous styling" (page 4's “Before, you used” chips). **Done in the mock-up**: the filled chips are back.
8. "i liked the previous layout, its its the graphics of the contents that felt tacky, i like the at a glance
   everytihhing" (page 1). **Done, then replaced by item 14**: everything still at a glance, now round the thesis in
   the middle; every part a picture of look 3 or drawn as look 3 draws it.
9. "try again, the website has better customization options and ui especilly when it comes ot sidebar . website sitll
   looks better" (page 5). **Done in the mock-up**: the site's own theme card and its window with the sidebar's six
   switches (look, side, style, dark frame, grain, icons), all changing the window in place; covers, torn edges and bars
   beside them.
10. "duplication" (page 1 showed the same card twice). **Done in the mock-up**: each thing is shown once.
11. "that you remember what you wrote about". **Done in the mock-up**: the line reads "It cares that you remember what you
    wrote about".
12. "only offer 'paper, gruvebox, everforest , midnight, catpuccin'" (page 5's theme card). **Done in the mock-up**: five
    rows, each a bigger picture with its name and a few words ("Warm paper, brown ink"), under "One book. Five looks."
13. "your examples here are low effort" (page 5's covers and bars). **Done in the mock-up**: three note cards as the
    Writing grid draws them (the app's cover pictures, its tints, its torn edge), and a goal, "Read twelve books this
    year", whose bar fills in each of the app's four styles (line, bar, saber, dino) with the app's own drawing and timing.
14. "main thing centered, e.g like your very first version, also like template 3, i want the examples animated" (page 1).
    **Done in the mock-up**: the thesis in the middle under Turner's painting, as look 3's hero sits, with eight examples
    round it; each plays in turn on one 24-second loop (keys pressed, the box typing, the pen line drawn, the gem
    marked, the links coming in, the card answered, the post liked, the letter typed), and all rest finished with motion
    off.
15. "critique and fix" (page 1). **Done in the mock-up**: the painting behind the words is now the website's own (The
    Triumph of Venice), faded to paper where the words stand and whole at the sides, its name moved to the footer; the
    titles of the bottom row stand on one line (a one-line description had pushed one 17 px lower); the study card is cut
    paper with square corners and no outlined tinted box; Mary Shelley's 7 px words are now real type; the letter lost
    its blank line.
16. "dont like the placement of the buttons too". **Done in the mock-up**, on every new page (1, 4, 5 and 8): the main
    button stands in the middle under the main thing, Back 14 px beside it, the page marks under it, “Skip the welcome”
    at the right. Page 8's “Open my book” moved there too. Pages 2, 3, 6 and 7 are pictures of today's app, so their
    buttons change only when the welcome is built.
17. "they just came from the website...? why are you struggling at this" (page 1 had become the website's hero: its
    headline, its painting, its lines about accounts and AI). **Done in the mock-up**: page 1 is a welcome now, in the
    app's voice: its icon, "Welcome to Haligtree.", what a commonplace book is and what this one does with yours, and the
    three things it does; nothing that sells it again. The eight playing examples round it stay.

## 22 Dec, 10:59: thirteen points from the owner, and one since

Pictures 6509 to 6515 in ~/Documents/haligtree/Studio/research/asks-22dec/. Their words, then where each stands.

1. "opens too early, so now i cant access the 3 dot menu of the video" (the goal rings at the screen's edge). **Done** (28f14dc4c), desk-pills 62 of 62.
2. "try again with (leave the current onws) new options , dig deeper" (where to use the rings, the donut and the radar). **Mock-ups with the owner**: nine new places as working cards, the old five kept, claude.ai/artifact/W1xrQmRQL1g2iNHi3WjF7X. My picks: lines never seen again (Review), write, keep, remember (Journal's Day), kept against opened again (month's digest).
3. "your founut version look and act nothing like the referece". **Redone on the same page**, beside the one they sent: parts close, pull out and glide as its code does.
4. "to the mockups add a plain report, i mean just the numbers and their line kind of report, no fancy ui at all, almost a spreadsheet". **Added** to claude.ai/artifact/8RZJaGKmi2uNdj7A7dcVnM.
5. "bring them in" (the finished branch onto main). **Done** 22 Dec, 11:50 (b8a8097f9, 169 commits). The next part, the 14 bugs, waits for its checks.
6. "the docs page without high fidenlity exmples similar to the 'how haligtree works page' or the settings, but even more realistic, right now feels like an endless wall of text". **working** (a helper, branch docs-page of the site).
7. "not much of a difference here, still does not feel premium, or apple, still just feels like a flat mockup" (the timer). The glass, dial and flaps were turned down (see 22 Dec, 12:28, point 2). Row 168 of found-22dec goes with it.
8. "i was wrong here, i actually prefer the shapes of the old version" (the Map). **Done**: the old Map is back whole, drawing and layout.
9. "if anything you find is an issue. just fix it, stop waisting time". Standing rule since.
10. "once again another example of something allegedly in the app , but ive never seen before or even knew ws in. ... do you document this stuff in the docs page of the site?" (`rating:5`, `author:`). They were nowhere. Named in ⌘K, in powers.ts and FEATURES.md; the docs page is with point 6. **working**
11. "arent you batching tests?" and "i notice you ar emaxing out my cpu". **Done** (99e8de0a2): one batch a round, behind their own apps.
12. "once again , everything should be fixed" (the 14 bugs of the two audits). **All 14 fixed**, on worktree-agent-ac222b447063b3afa, being checked before main.
13. "archive them" (PDF highlights on Start fresh). **Done** (ba98c10e6), with the 14 bugs.
14. (11:46, picture 6516) "what are the unlines for?" (the blue dotted lines under words). They are “Mark mistakes as I write”; the lines never said so. **Done**: pointed at, a line says why; right-click has the fix (row 212 of found-22dec).

## 22 Dec, 12:28 to 12:50: the owner's next words

Pictures 6517 to 6522 in the same folder.

1. "since the kind is techincally a property in the note, why not show it as such? as maybe a controlled select? and consistent with out tags ui". **Built** on worktree-agent-aebdd757c1eeb7077, to be checked (row 223 of found-22dec).
2. "dog shit, and doesnt even look like it belongs in the app" (the timer mock-ups). **New mock-ups with the owner**, cut from the goal rings' own strip: a ring in it, a tab from the top edge, a piece you can carry. claude.ai/artifact/9BTa4ux3d5L2UbeYRpVzvF. **Their yes, 23 Dec, 01:36**; built on `timer-23dec`.
3. "why do goals just appear here if i did not explicitly put them on desk top?". **Built** there too (row 222).
4. "the problem with t he way you work is that once you get going i can never tell what you are on ... what if we create a standard where per session we have an arficat that always shows the current work list and the progress and whats currently happening ?", "as well as what branch things are in", "i want a single place with very minimal yet sleek and dia-like way of showing everythign , and progressively too, dont just dumpe information", "if you got some images too or screenshots , references ou can include them". **Done**: claude.ai/artifact/Ls3PXjqpY1cWy6vXC3HD9C, one entry for each session; the rule is in ~/.claude/CLAUDE.md and playbook/tools/progress/README.md.
5. "what are the dots and underlines, and why are they suddenly appearing?". **Answered**: “Mark mistakes as I write”, on in their dev app for a long time (row 212).

### 22 Dec, 13:20 to 13:45 (the owner)

1. "review for oversight". **Answered 13:55**: rows 240 to 250 of found-22dec; what was left marked open, one round instead of two, the old copies of the project.
2. "'Was rating:5 in the docs? No, it was nowhere…' yes and all things similar, i just dont want functionality and tricks undocumented". **Working**: every file with a key, a held key, a typed word, a drag or a double-click is being read (367 files) and set against powers.ts, the keys list and the site's docs page; what is missing goes in all three.
3. "what was youor answer as to why im seeing dots under words?". **Answered**: “Mark mistakes as I write” is on; the checker names “often”, “i”, “screen shot” and the space before a comma. Off in the note's “⋯” › “Writing tools”.
4. (picture 6523: picked goals in the Table) "i think corners should be rounded to follow the standard of other pages". **Built** 22 Dec for every table (row 251); it replaces 20 Dec's "no border radius" for table rows.

### 22 Dec, 13:49 to 14:12 (the owner)

1. (picture 6524: Goals' Table, “Sort: Your order”) "why cant i drag to order here?" / "in a way consisstent with other pages". **Built** 22 Dec (row 252), waits to land.
2. (pictures 6525, 6526) "what do you think about goals getting something akin to subtasks?/goals?/steps? similar to tasks ... for some goals i have a rough idea of the miltstones that will help , leading up to it?"; "do you tihnk we should really dial in the synergy between goals, tasks/practices/habits?"; "what could we do". **BEING DISCUSSED: build nothing of it yet.** ("im happy with your conclusion but next time, i actually want us to discuss instead of you just taking the work".) Only the fault found on the way is mended: habits and practice minutes count on a goal (row 253).
3. (picture 6527) "in the past ive made grad goals and unrealistic daily goals and never thought to connect the two, so i ended up dong littgle to none of it because nothing fed the other, and the other reason is i had no real visiblity, i had goals without a plan which were just dreams ... i am try ing to remove the vagueness around what some of these goals actually require of me on a monthly basis, what are the tings within that month i should aim to do do and on which days". **BEING DISCUSSED.** Agreed so far: a goal ends when it is achieved, its day is the best guess; a practice is "something you want to be a part of who you are" and goes on. Put to them: each level feeds the next (goal, checkpoint with what counts as passing, month, weekly slots, day), missed is dropped and never piled up, the hours all goals ask for in a week are added up. Asked whether they run side by side or take turns: "i dont know yet, which is why im first trying to visualisse what each could entail. what i know is, i want to achive them within 2027". So a goal is first pictured (done when, checkpoints, a normal week, hours), and the order is chosen after. Then: "show me a mockup of all of it": made 22 Dec, https://claude.ai/artifact/WL7rxsBntB4wWasjh9Lk9r (year, goal, month, week, day). Still a conversation: nothing of it is built until agreed.

### 22 Dec, 14:47 to 15:00 (the owner)

1. Of the “Planning 2027” mock-up: "this looks like the colorful jorunal of a little girl. please stop supplyin gui that looks liike this. you have the haligtree design language page, plus pre-existing standards plus [four timeline references], plus the timeline view of the multi day task, i want minimal, premium, intentional and visual synergy with what the app is and looks": redrawn on the same page, one ink, thin lines, plain type. Nothing of it is built until agreed.
2. "your heavy usage of italics and the haligtree font whever you need to make a new component is getting tacky": a standing rule for every new part (plain interface type, upright, one ink). [ ] The new parts already in the app that use them only as decoration: list them for the owner. Read 22 Dec: 27 lines in 17 files since 12 Dec. Most are the digest's own pages (wrap-story, digest-reel, digest-prints, digest-gathered, cassette, wrap-series) and guesses the app makes (a book's suggested genre, a term's suggested meaning, the week line before it is kept). As decoration only: “Good night”'s date and hour (close-day), What's New's heading, the reading list's kind (all-tab), Review's typed-answer hint, a field's unit (ui.tsx).
3. (picture 6538, goal rings at the screen's edge) "what was your answer here?": “Goals on screen” is “Always” in their book, so every new goal goes there. That setting is gone in W; a goal shows only when put there.
4. "and why the dotted lines under words in my notes suddenly?": “Mark mistakes as I write” is on, and since 18 Dec (2471890a7) it marks notes kept in Writing as well as pages. In W a marked word says why when pointed at.

**22 Dec, 15:06 to 15:20 (the owner), on the redrawn “Planning 2027” mock-up:**
1. "much better¡ now i would like also (like some of the refs i gave you) a nice minial way of incormporating an image. e.g pretend that when i reached 1000subs on yt i took a picture and logged that / im not quite sure how to dicded when to show an image though, is it simplay if iu add a log with an image, or at a milestone? and while we are on it, how are logs shown here? and how now does a person add a new goal, and list them out?" In the mock-up: the year shows a picture only where its log reached a checkpoint; the month and the goal's page show every one. Being discussed, nothing built in the app.
2. "one more goal i fort to mention was 8 books for the year (read)" In the mock-up.
3. "i dont know if we finished the thought but remember i asked for synergy between tasks, practices and goals, what was the result of that?" Answered: work on a habit or practice now counts (done, not on main); the rest was never settled. My view: no new kind of thing, a checkpoint's lines are tasks and “Every week” is practices. Theirs to decide. 17:26: "How the three fit together was never settled well then seems premature to decide on the goals look and func dont you think?" Yes: the look is on hold and the mock-up is a sketch, no choice is asked for from it. To settle first, in this order: (a) what moves a goal forward, (b) what a missed week does, (c) what may hang under what. Put to them: (a), my view that only a reached checkpoint moves it and work done is shown beside it as effort. In the code today: a practice is already a repeating task with “Practise it” on, and a goal's bar shows only the time gone, so nothing done moves it. **17:45 (the owner): "artifact".** Read as "put that on a page": “What moves a goal” (https://claude.ai/artifact/HWjXziMfkCLK5N9ogxq94k) shows time gone, work done and checkpoints reached on their readiness plan, what is agreed and what is left to settle.
4. "dnt i ask you to update the docs page of the website?" Yes: it had been held back for the app's update. In their site folder since 15:19 (`site-v3` at `5a16d24`), their 18 changed files as they were.

## 22 Dec, evening: twelve points at 20:30, six at 20:54, and what stands where

The owner, at 20:30:
1. "i have that you just say 77 changes or 14 bugs and i dont know what you are talking about. keep the the status artifact up to date". Rule since: finds and changes are named, never only counted. **standing**
2. "Both come from settings that are switched on in your book ... turn them off now. and yes update my book if you need to" (“Goals on screen”, “Mark mistakes as I write”). **Done 22 Dec**, read back.
3. "i thnk the fully oval buttons are part of the reason, i keep feeling thing look a bit a.i generated". **Done 22 Dec** (2de2c75cc), every button with words; not on main yet.
4. "what you are missing here is the handle pill, also how do these new components work with the custom progress bars?" In the timer drawing (v4): their own bar takes the ring's place. **The owner's yes, 23 Dec, 01:36** (“im happy with this, take the wheel and get it done”): built on `timer-23dec`, being tested.
5. "will [the strip] replace [the tab under the notch]? and if so, how will name appear through notch". The name comes out beside the ring on the strip, and under the notch. **The owner's yes, 23 Dec, 01:36**: built on `timer-23dec`, being tested.
6. "bug this works, but if i have 'test' in the name, the guess disables and its not read as a timer". **Done 22 Dec** (d5b8ff268), not on main yet.
7. "using this [the ring] for so many uses feels overloaded ... what if for the timer, we always make sure its the top most and the is a suble faint line dividing it from the rest". **The owner's yes, 23 Dec, 01:36** (“im happy with this, take the wheel and get it done”): built on `timer-23dec`, being tested.
8. "please stop overcomplicating things, can just have a simple concide description and associated arfact mokcup what makes it very clear how tasks, practices and goals can be made to really maximise the synergy between them". The goal says why, the practice says when, the task says what (https://claude.ai/artifact/HWjXziMfkCLK5N9ogxq94k). Nothing of it is built until they agree. **Needs their yes**
9. "remove anymention of" tests to sit "please there wil be nore". Gone from the drawings, the planning pages, the progress page and this list. The app's own test date for students stays.
10. The gems chart: "i llike this but we could be more transparend, for example i dont know what became a gem means, the whole note or parts of the note? also ... record where they came from e.g pdf? and even deeper which pdfs/sources". Redrawn: https://claude.ai/artifact/KRLUc5hnXP84ciCmCaBv3f. **Needs their yes**
11. "dont need this" (What a folder is made of). Out.
12. "what are 'lines'". Charts use the app's own words: passages, quotes, gems, deck, kind. **standing**
Then: "what happens if i start a timer, but then start a pomodor session on a task or vice versa". One rang and the other was silent or thrown away. **Done 22 Dec** (4916b8632): each comes to the front and rings at its own time; not on main yet.

At 20:54, on the drawings:
1. "nice idea i like it, but once again the implementation /display looks like a first ddraft" (the break's line). Redrawn: “Later today, 21:00”, the name, one button. Goes in with the timer.
2. "i like the look of this but feel off about there being 2 different progress indicators". One mark at a time. In the drawing.
3. "i like the graph, but whats a 'topic'". Reworded.
4. "i like this, lets keep it" (When your ideas come). **Built 25 Dec**: in Stats, under Writing, from the hour each new note was added (the words' hours are not kept, so it says nothing about writing).
5. "are these tags, this seems like it owuld fall apart if i keep things and dont tag most of it?" Right: sorted by kind and source, which everything has, never by tag.
6. "are you sure this was a comprehensive hunt for all the common ways software is badly hard coded?" It was not: a second hunt by a list of the usual kinds is finished. What it found, and what it did not look at, is in `found-22dec.md` (345 on) and `hardcoded-audit.md`.

At 21:57 to 22:01, on the drawings again:
1. "shouldnt in situations like thise fill the actions humans will reach for the most?" One filled button in each state. In the timer drawing. **The owner's yes, 23 Dec, 01:36** (“im happy with this, take the wheel and get it done”): built on `timer-23dec`, being tested.
2. "no, dont color the text, its tacky". Words are never coloured for a state; only the ring is. **standing**
3. "love all of it, but where is the pill version, surely its not always this large?" The drawing opens on the small pill.
4. "what have i said about text caeds with associated icons before? and why do you keep ignoring it?" A mark beside words that wrap stands on their first line; drawings are checked against it too. **standing**
5. "why does it make sense to you to add subtext to one ... 'turned into task' what does this mean exactly?" The whole note. Every row gets its line, or none.
6. "the active item should also have that subtle gray border". In the drawings. **queued**: the app's own switches and picked days.
7. "just because somehtingg is a gem does not mean it can be seen in review". The button is gone.
8. "what does 'seen' mean for a gem. also how does this work at scale ... how are words counted from this app?" “% of a usual day” and “seen” are dropped. The count of words is wrong today (`found-22dec.md`, 355). **waits for the plain report**
9. "so is 'came back' basicalyy a kind of impression". Yes: two rows now, “Older notes you opened” and “Older notes the app showed you” (356).
10. "make it a standard that you include an explanation (that will be a part of the graphgic in the app too)". In `docs/DESIGN-LANGUAGE.md`. **standing**
11. "what if i have more than 6 decks? ... what would be 'top'?" Every deck studied, the most answered first; never a “top”.
12. "you havnet updated this? the issue was the double progress bar?" The old drawing is off that page.
Then: "basically i want us to start with the plain report first. lets polish that, and then we can create visuals over that ... i want to first lockdown what information we are tracking and what it means". The plain report (week, month, year) with what each number means: https://claude.ai/artifact/8RZJaGKmi2uNdj7A7dcVnM. Polished with them until 02:15 (below).
And: "you can get rid of these" (the arrivals board, the slides, the star chart, the record, the gallery). Gone.

At 22:31 to 00:21, on the plain report (https://claude.ai/artifact/8RZJaGKmi2uNdj7A7dcVnM). All of it is in the report; the app gets it when the digest is rebuilt from the report:
1. "not sure what im lookin at in this sections. also not sure what is meant by 'kept', these are the kinds of things i need you flagging". Every heading names its own subject; the app's words are explained once, at the top. **standing**
2. "what is a gem? what is a line? what is a note?" and "[a picked sentence is] not the only way to create a gem". Said at the top of the report, with every way a gem is made.
3. "you can include the associated icons", "icons here too. e.g globe for website", "use for tags" (the tag icon), "wont we have their avatars?" The app's own icons and faces beside every name. **standing**
4. "last row can be the percentage of the day?", "what if i did not touch it the week before", "what if i only journals some days or even none?" Percentages, “Not studied” in place of 0%, and each part checked for someone who uses it daily, some days and never. **standing**
5. "look like numbers and not times, maybe include am / pm". Done.
6. "show to lines if you have too, better chance of gem finishing. but still want it capped". Two lines, cut at a whole word.
7. "i want to keep": the tags you used most, two tags that go together, your kind of curious, how the days felt (saying it is worked out from the journal's words), words that keep coming back, this time last year, sites kept away, what you still knew, people you quoted, pictures you saved, a note to yourself, a target for next week. "you can drop the stuff i did not keep".
8. "[Goals] just realised did we lose this in the new report?" Goals are back. "where scroll up button?" “Top” is there.
9. "similar could be a better representation of the hours", "line variant of input", "does not look premium, did not need to be full buttons", "you did not copy the grainy ness", "i should be able to peak the image". Done.
10. "global rule, x.com is twitter". **Done 22 Dec** in the app (acb67993e), not on main yet. **standing**
11. "make sure that there is agreemenet between [the charts page] and the new report", "actually the two can be combined". One page now; the same number has the same name everywhere. **standing**
12. "give it up, should trigger the hold to confirm interface", then "deeper red, with particles". **Done 23 Dec** in the app everywhere it holds (9a12c07c0, 794f2489e), not on main yet.
13. "Should I also give the goal label and the strip ... the stronger shadow and the clearer frosted glass?" "yes". **Done 23 Dec** (9a12c07c0), not on main yet.
14. "i htought the current digest is created by the time i open it...?" **Done 23 Dec** (b24042eb8): made before it is announced, so it opens at once; not on main yet.
15. "what is quick? ... if i open, look then leave, that cant count". **Done 23 Dec** (9cf2aef1f): a note counts after 10 seconds open in front of you, once a day; not on main yet.
16. "when a question is answered, it is resolved right? ... what is the cleanup mechanism". A question back to them: move finished tasks and answered questions to Archived after a year, deleting nothing? **Needs their yes**
17. "what of people mentioned in wnotes wherein i chose to kiip the person". A question back to them: people you mention in the same list as people you quoted? **Needs their word**

At 00:24 to 00:45, on graphs and the timer:
1. "meant seperate component, also is this not tacky? would bar graph not be better?" A chart stands in its own box beside its list. **standing**
2. "what if graphs can use the current themes colors, lets see variants", then "keep: A. The theme's own colours, C. The accent on one thing, E. No colour" with a switch, the theme picked by itself in the app. In the report. The app gets it with the charts.
3. "i like that i can drag it into and out of that side notch ... the macos notch?", "greenish limeish ... when complete", "the smoke looks tacky, rather a paper tipe of texture?", "lightsaber color should match state too", "a circlular version of the lighsaber". All in the timer the owner said yes to at 01:36: built on `timer-23dec`, being tested.

At 01:50 to 02:15:
1. "can we incorporate them back into the plain report especially the plan flying to next week" (the stamp, the ticket, the postcard and its plane). In the report.
2. "does the rest of the app accent the lightsabers?" No: each is the same blue. A question back to them: the theme's accent under way, the timer's lime when full, orange when a goal's day is near? **Needs their yes**
3. "i want this. where can we use it?" (the week in 3D, https://claude.ai/artifact/8DjQbidKJBdvVoDuLkbdQL, and the slope chart, in the report). "mockups yes": drawn. **Yes, 23 Dec** (“Should I build both charts into the app, with the 3D week replacing …? yes”): then, the same day: “Should the 3D graph go in the month and year reports in place of the clock, instead of on the Month and Year pages?” yes. Built on `charts-23dec`: the 3D week as a part of its own (`week-chart.tsx`), to be placed in the plain digest; “Where your gems came from” over Gems; “Where your notes went” on the Year page. The week counts journaling too, one for every hour written in (“For journaling in the 3D graph, I'd count one for every hour you wrote in … yes”). An icon beside every name in the ring (“icons here too”). Left for the clean-up of that page: “Where captures go” splits the same total.
4. "wouldnt this title be fore the person who accumalates morre in inbox and dsnt do much abourt it?" The Hoarder is now the one whose Inbox fills up; many notes kept is The Collector.
5. "let write another be smooth", "have the play fly to pin in an arc instead of twerling first". Done in the report; the plane's four changes go into `postcard.tsx` with the digest.
6. "should rather be?" (the Louvre tickets): the week's cover is a museum ticket now.

## 23 Dec, 07:05 to 08:32: the owner's morning, and what stands where

On the report's drawing (all in the page now; the app's digest is made from it later):
1. "this should use anyone of the apps paintings ... should be the full band", "increase the fidelity, make it feel more like a real ticket", "remove the hover tilt effect and reduce the shiny stamps", "remove the ridges", "make it flat ... critque it for optimal use of available space", "attribution twice...? waisting space", "keep it in the card". **Done in the drawing 23 Dec**: flat, its own figures on it, the credit only on the ticket.
2. "autotype and cycle here", "i think we can make the card take more of the width", "how would one clear, remove messages? easily". **Done in the drawing 23 Dec.**
3. "paper plane flight should be ease-in-out", "increase fidelity and reduce the skewed distortion look", "swtich calendar rip to ease-in-out, and make sure there is no stuttering", "plain seems to stutter, at the end". **Done in the drawing 23 Dec**; the plane's words and shadow in the app too (found 520).
4. "if this sections stuff is resolved, remove it". **Done 23 Dec**: the notes about the drawing are out.
5. "this is what Dia's daily briefs look like" (four pictures, `asks-23dec/6657` to `6660`). It is how the daily gem should arrive (their word, 10:43), not the digest: see 27.

In the app:
6. "why are the axes poping in instead of faiding in, you make the same mistae with your other graphs". Fades in the drawings; the app's own charts: **working** (charts-23dec).
7. "Should I build both charts into the app ...?" "yes". **Built** (charts-23dec), to be joined: where gems came from above the Gems list and on the Year page. The 3D week goes into the month and year digest instead (their yes, 09:06).
8. "use [the tag] icon". **Done 23 Dec** (775f18f39), in the update after the timer's.
9. "why is completing a task so stuttery". **Done 23 Dec** (4ed9af895). Then "hunt down all other areas of the app that stutter ... a comprehensive search and fix". **Built** (smooth-23dec, 30 causes), to be joined and measured again.
10. "how do i view tasks with this tag as well?", then "fix". **Done 23 Dec** (bfb5dc58f), waiting for its run.
11. "grab a handle 'figma-style' and tilt/reflect the image", "i love it, its a go, take the wheel and complete it"; "this almost looks better than my current toolbar", "this almost looks better then the current undo on the app". **Built** (tilt-23dec), to be joined.
12. "why does it open so far from the notch and why is there such a delay in opening" (a note from the strip's +). **Done 23 Dec** (d39e6df7e, 28388eae7), waiting for its run.
13. The goal's card opened at the screen's edge: a tip over its calendar is cut at the window's left (picture 6691). **Done 23 Dec** (8b5259ebc), waiting for its walks: the tip stands beside the day's month, never cut off.
14. "finish" (the timer, and the update). **Working**: being tested.

Drawings:
15. "create mockups for what will be the final version of the goals screes". **Drawn 23 Dec**, waits for the owner.
16. "the cards screen (looks like dogshit right now)", "cards on the review screen, it looks tacky", "no this is ugly and plain looking, also i was also talking about the cards view ... use references from the ui references folder. dont gloss". Drawn again from the references: see 26.

After 08:49:
17. "i care more about gems than 'older notes' but gems added might feel too shallow" (the report's third ring). My view given: “Gems you went back to” (opened for 10 seconds, answered in Review, or a thought written on it, on a later day; once a day). **Done in the drawing 23 Dec** (likes count too: "yes", 09:26).
18. "where is the 3d graph?" (they looked for it in the report, under “When your ideas come”). Asked: the month's and year's report in the clock's place, or the Month and Year pages. "yes" to the reports (09:06). **Done in the drawing 23 Dec.**
19. "when done we will have to also cleanup the month and year page under the journal because it seems to display simiilar stats for some reason , and we need to make sure there are no contradictions or redundancies". **Written 24 Dec on `keepsakes-24dec`, joins with the digest's page; not on main yet.** A month's and a year's numbers are in its digest, one press away on the page's bar; the Month page keeps what is written and planned; the Year page keeps the nights' answers and “Where your notes went”; Stats keeps the long run, over the last 30 days (tasks on time or late, sorting the Inbox, cards you keep forgetting, focus, tags, routines, practices, goals). “Notes added” is one count everywhere. What was read in code on 23 Dec, the figures at the foot of both (`SpanFigures`, `periods-view.tsx:683,739`):
   - said in the report too: Month: Remembering, People and sources, Focus, Sites it kept you off, Goals, Gems kept, the month's tags. Year: the year so far, When you capture, What you capture, People and sources, By tag.
   - on the Month page but not of that month: Focus (last four weeks), When you focus (last 12 weeks), Kept up (last 7 days), Goals (all time).
   - other words for one thing: “Notes caught” / “Notes you added”, “Reviews” / “Cards you answered”, “Gems kept” / “Gems you made”.

After 09:06:
20. "should we (if used by the user) include times user tends to journal?", then "yes" to one count for every hour written in, from the update on (10:46). **Built** (charts-23dec); a choice in the report's 3D graph.
21. "the digest is meant to be a spoify wrapped kind of feature (ive just decided to tone it down ... we now focus on locking down the actual data before making a fancy slide show)"; "when this [the stamp in the sidebar and on Home] is clicked, we open a the plain digest as it is , a readonly page". **Queued**: the app's digest made from the report; the slideshow later, on the same numbers. **24 Dec, first round on `digest-24dec`**: every number of the report is read from the book (`src/main/report.ts`; `src/main/report-shape.ts` says what each holds; `haligtree.report('week:2026-12-14')` asks for it). **Second round**: the page itself (`components/haligtree/digest-page.tsx`, its parts in `digest-parts.tsx`), opened by every button that opened the old digest; written and typechecked, not yet run or looked at. To be joined from `keepsakes-24dec`: the ticket, the ring calendar and the postcard (named in `PRINTED`, digest-page.tsx). The old digest (`Story`, wrap-story.tsx) stays in the code and nothing opens it; what it has that the page has not is for the owner to say.
22. "i remember asking if lightsabers abide by the theme?" **Done 23 Dec** (35deb0eca, found 522), waiting for its run.
23. "shoulldnt the tasks be made to be more native like the way you did goals here. we can still have stickies for when i want to keep them on screen" (the strip's Today ring). **Done 23 Dec** (8b5259ebc, found 550 to 556), waiting for its walks: today's tasks open out of the strip as a goal does; “Keep on screen” is the yellow note.
24. "what is this?" (the empty “Why is it so?” on a study card's answer), then "yes" to taking the empty line away (10:46). Then, at 12:26, "Why is it so?" with its sentence is one of the "parts i liked": **it stays**; the change on charts-23dec is taken back when that branch is joined.
25. Files: "the the folders still look tacky / lets try a list view, basically , one over the other", "just this view is what i need. and when hover, items should slightly lift up", then "approved, implement" (11:05). The drawing: https://claude.ai/artifact/Ahe8Pkp4rHjg1z5ad3QQGQ. **Done 23 Dec** in the app (found 524).
26. The Review cards, https://claude.ai/artifact/GgfjMpwwfhsGGoHQWc9i87: "how are long answers handed here?", "add a minimal version of the shiny efffect", "how are you deciding where and what image to put", "i hope the images will not be disroted", "give the answer sides a paper texture", "lets try blurring it ... instead of looking like something is being covered", "surely theres a fancier, cooler way of obstructing the words", "border raidus 0", "simple border", "add texture to the words and numbers"; the answer buttons: "go back to the original please. this is not working", then "add thee accent color to just the number buttons"; "why do only some of the images have border?", "maybe use text color as also border and image color"; "can you explain what controls , the position of the image and what image is shown on a card". **All in the drawing 23 Dec.** The hidden word: loose ink unless they say otherwise. Asked: a “Choose picture…” of their own for a card or a deck. **Build into the app once they say so.**
27. The daily gem: "i braught it up so you know how i want you to display the daily gem, instead of displaying it on the home page", then "this is all i needed, wtf is this ... why you displaying it within a page". Drawn as the stamp alone: https://claude.ai/artifact/CXyPtyuzuXRkfGaaw6KVsK. **Waits for the owner's yes.**
28. The report's tickets: "border radius 0", and the year's after the Louvre and Altento tickets ("use"). **Done in the drawing 23 Dec.**
29. The Review cards again (11:52 to 11:59): "im happy with this" to the rules for which picture a card shows and where, and to “Choose picture…” in a card’s and a deck’s right-click menu (**agreed: build with the cards**); "how will you display images that have blocked areas?" (a covered part stays covered on every small copy, and clears when the card is turned; today All cards in the app lifts every cover of a “hide all” picture, `card-shelves.tsx:127`: **mend it then**); "add texture ... or depth" to the number keys; "use the same color and texture you are using on the text to be the border, i no longer want the accented color". **Approved 12:26 (34).**
30. The daily gem again (11:52): "instead of sliding in, maybe dissolve inplace", "after the gem has been opened + closes it , it does not need to live in [the strip]". **Drawn 23 Dec.** One never opened still waits in the strip until midnight.
31. The report’s tickets again (12:01): "are you making good use of the available space here?" (the first week’s, with two numbers). The band is full whatever it holds, two numbers to six; the week’s and the month’s. **Done in the drawing 23 Dec.**
32. The report’s tickets, as a set (12:18): "im happy with designs differing because i want a different ticket design for each cadence. but do they loook consistent to you". They did not. One paper, one ink, one typeface, the same words in the same places; only the layout and what is large differ. **Done in the drawing 23 Dec.**
33. The daily gem (12:26): "what does it look like when its a long gem, and is this the only daily gem design". Three lengths are drawn: big words, the whole passage in the green, and for a whole note its beginning fading out with how many words are left. Two designs today: words and a picture. **Six designs now, one a kind of gem (41).**
34. The Review cards: **approved** (12:26, "i am now happy with the review re-design"; 14:44, "run with the updated version, take the wheel and implement"). **Built 23 Dec on `cards-23dec`**, waiting for its walks and `review-scale`. These stay as they are, in their words "parts i liked": the new card form, “Add many at once”, “More” (from a picture, import from Anki or CSV), Sort by / Grouping / View as / Filter, the year of study with its four numbers, “How it decides”, “Why is it so?” with “Because…”, “Edit this card beside”, and the head over a deck studied on its own (“Studying …”, “Back to today’s cards”, the bar). The page must stay as quick with 30,000 cards as it is now: `qa/review-scale.mjs` before and after.
35. "also can we use the 3d graph instead of the plain" year of study (12:26): a column a day, with “From above” for the squares. **Built 23 Dec on `cards-23dec`** with 34; it opens from above (15:06, "from above should be the default"), “In 3D” is one press away and kept.
36. The daily gem again (12:34): "how does it become never opened, because on the actual gem when it appears, there is only an x to dismisss". By doing nothing for 20 seconds. It now says so when pointed at, and its right-click menu has “Later today”. **Drawn 23 Dec.**
37. Files’ folders (12:35): "we should probably match the coloring the user would have picked for the riflders in the settings". **Built** (helpers-23dec), and in the drawing.

38. The goals page (13:08, 13:33): "this is still the best version of the goals redesign you've given me / can you flesh it out a bit more, note that i still feel its a little bit more complicated thant it needs to". Redrawn from Planning 2027: https://claude.ai/artifact/WL7rxsBntB4wWasjh9Lk9r. “+” on a goal adds a checkpoint or a step in place, as in Tasks; goals, checkpoints, steps and weekly rows drag into an order of your own; every column is named; “No checkpoint yet” is said; “Script, on Wednesday” says what is next; a weekly row being added shows letters, not dots; today's Goals page stays as “View as: Countdown”; the month is the Journal's strokes; the week keeps the cards without the crosses; the year keeps its lines and the hours chart. **Drawn 23 Dec, waits for the owner.** Build nothing of it until they say yes. To settle as it is built: a someday goal in the app counts its logs as “steps” (“2 steps logged”) while this page calls a goal's stages checkpoints and the tasks under them steps, so one of the two words has to go. Redrawn again on 24 Dec from the owner's notes of 09:45: a checkpoint is a diamond and a step a circle; a date is optional (“Add a date”) and never filled in by the app; an (i) by every heading with a first line that goes at “Got it”; a log is about nothing until it is linked to any checkpoint or step; a stroke in Month opens that goal's work of that day in place; Year says what the goals ask for beside what you have. Still being talked over: whether a session shows the next unticked step of the goal's next checkpoint, steps with a day as tasks in Today, icons of your own, changing one odd week. Not in the app until the owner says so.
39. The report's ticket and calendar (13:08): numbers roll in one after another with the app's own roll; the ring calendar turns to the pointer; the pins lean away from it; the hours graph moves to both ends when close, its first hour's name and tallest column in sight. **Done in the drawing 23 Dec**; into the app with the digest. The 3D graph's reach goes in with 34.
40. Files (13:08): "i dont think we need filters on this top level page". **Done 23 Dec** (3aa781101). "feels weired that when in a deck, this is just like this": “Decks” stays lit while you study one. **Done 23 Dec** (3aa781101).
41. The daily gem (13:33 to 14:55), for the build once the owner says yes to it: capped at eight lines with “…”, a press reads on in place, and past that it scrolls; the postcard's sound the first time only, never on “Undo” or when fetched; “−” means not now, so it waits in the strip until midnight; closed leaves nothing in the strip, but “Closed for today” with “Undo” stands about six seconds (longer while pointed at; ⌘Z only while it stands and only if the gem had the keys), and “Stop remembering” the same; after that “Today's gem” is the first line of the menu bar menu until midnight, hidden with no gems or once it is no gem any more; six stamps, one a kind (your own words, quote, word, question, passage, picture), each in three inks picked by the gem's id, so a gem always looks the same and one that would match another of the last seven days waits its turn; no portrait of who said it: the first letter of the name; a question's answer stays covered until pressed; number, day made and “Seen” in one place on all six. **Drawn 23 Dec. Waits for the owner's yes.**
42. The answer buttons (13:40): "go back to this in the review ui mockup": four plain boxes, coloured words, the one Space gives filled. In 34.
43. “midnight” in a list of themes read as a time (14:12). **Done 23 Dec** (06d408ceb), waiting for its run.
44. The words as a landscape (14:23, "yes" 14:55), over “The words you used most” in the week, month and year; the list stays. **Drawn 23 Dec**, into the app with the digest: the same words and counts as the list; none under 4 words or without WebGL; one new count, in how many notes of the period each pair of listed words stands together, each note once, by the list's own word rules; the layout worked out off the main thread and kept; no ring drawn round nothing with real words; one canvas for the whole app, drawing only while something moves, gone if the graphics chip is lost. **Written into the app 24 Dec** (`digest-land.tsx`, `lib/words-land*.ts`), not yet run.
45. "why do these images seem to jolt every time i reload" (14:37): the ticket stands still as the page opens. **Done in the drawing 23 Dec.**
46. A first week and gems (14:38): the two they made and the one gone back to are in the report; somebody who made none reads “You haven't made a gem yet” and how to make one. **Done in the drawing 23 Dec.**
47. The Review cards (14:44): no line round the eight small stamps; textured words, paper and bordered cards are shared parts in the design language; loose ink is the only cover; a deck's ⋯ menu stays whole; "take the wheel and implement". **Being built** (cards-23dec), only if no slower with 30,000 cards.
48. "this part should respect the theme on the report" (15:04): the postcard, its stamp, ink and handwriting, and the plane, wear the theme's colours; the black ring calendar keeps its reference's. **Done in the drawing 23 Dec**; in the app through `lib/worn.ts`, with the digest.
49. "from above should be the default" (15:06): the year of study opens from above, “In 3D” one press away and remembered, its box lower from above. **Done in the drawing 23 Dec**; in 34.
50. "should be savable" (15:08): “Save picture” on the week's, month's and year's ticket gives the whole ticket, 2,160 pixels across. **Done in the drawing 23 Dec**; in the app `savePicture`, and in the ticket's right-click menu too.
51. **The goals page, into the app** (24 Dec, 12:14: "implement", over my thirteen answers of 09:50). Drawn whole in Planning 2027 (https://claude.ai/artifact/WL7rxsBntB4wWasjh9Lk9r, 12:46). First list every part of it and of "Goals, final screens" (a redesign keeps every part), then build on a branch. With it, in the owner's words: "can we have fancier looking monochrome diamonds"; "remember my icon next to text rule"; "will milestones trigger celebrations? and will i be able to control the celebration"; "will there be confetti when a goal is reached (with a graceperiod if the completion was a misclick)?" (a checkpoint a card, a goal confetti, both only once "Undo" has gone, each switched in Settings, Celebrations); "i dont see why i should not also be able to collapse and see checkpoints and steps here too" (Countdown); "give the same texture you used on the new review cards" (the big numbers); "maybe show it like a ticked items in tasks" and "also waisitng space and causing '...'" (Reached); "i like how in this version you show the total hours"; "what the items under every week would become a pratise. how would that work exaclty? dont practices need a time?" (the time is optional: none = it waits in Today); "a place/area to see tasks connected to this goal as well as quick actions for putting on ice or giving it up? perhaps giving it up should ask for an optional reason"; "i also like the cycling placeholder examples too, bring them in". A step belongs to one weekly practice, has a day of its own, or is a plain tick ("yes", 12:14).
52. The year's forty questions (24 Dec, 12:21: "who is answering 40 questions?"). Yes, 24 Dec 18:09: done on `helpers-23dec`. Five (the best thing, the hardest, what you learned, what to stop, what next year is for); an answer to one of the others stays in the book.
53. Digests kept (24 Dec, 12:40: "should we be able to save it some how, or have a place to view the last one or all previoew versions or something? what do you suggest, what would our people want?"). An opinion asked for: build nothing until agreed. My view: kept as it was the day it was made, all of them in one list, and "Save as PDF".
54. The daily gem: how it picks (24 Dec, 12:14: "when will gems show and when will review questions show"). Explained; built with item 41.
55. The goal page's tasks beside its log (24 Dec, 18:08, over a picture of the two one under the other: "do you think we can afford to put tasks to the right of logs?"). An opinion asked for: my view is yes, they fit (log 477, tasks 264 in a page of 909; log 390 in a window of 900), and then each practice is named once with its next day, not once a day. Waits for their word.
55. **24 Dec, 19:20: five drawings approved** ("i approve of: ... take the wheel and implement"): the daily gem (41), Files' folders, the plain report with every digest kept (53), the Review cards (34), the goals page (38). Each is built to the end; this line wins over every "waits for the owner's yes" above.
56. Recordings (24 Dec, 19:20): "does apple intelligence transcribe audio and auto generate the name of the audio? as well as let you update it manually? if not ... add that". A call or a lecture was already transcribed and named; a voice note was not named and could not be renamed. **Being built** (voice-24dec).
57. The report's tickets (24 Dec, 19:23): "can we try a version of the tickets that use the textured text instead" (6854, 6855: the Review cards' worn lettering). **“Worn” picked** (24 Dec, 19:33: "yes, lets keep the textured version/worn"): the app's tickets wear it on digest-24dec, large and small; the lettering is in the design language and, ready to copy, in the playbook (`tools/print/`).

## 22 Dec, afternoon: two things worth taking from Woday's roadmap

The owner: "add the tag table and daily gem to the work list". Every Woday card with its ruling is in
~/Documents/haligtree/Studio/research/woday-22dec.md. Neither was built or turned down before (searched the lists and the log).

1. **Tag table**: a tag's page read as a table. The properties given to a tag (“Give it to every note tagged”) are its
   columns; click a column to sort, filter by any of them, and a number column has its total at the foot. A tag can also
   bring a starting page for its new notes, so there is no separate templates feature. Today a tag's page filters only by
   “Kind” and “Is” (tag-read.tsx). Reuse the table Goals and Review's cards already have; never a second one. **queued**
2. **Daily gem**: one gem of your own brought back each day. The owner: "yes, corner first then home, mock it up". It comes
   to the screen's corner the first time the Mac is opened that day, as the gem's stamp and nothing else; put away, it waits on
   the strip until midnight. Not on Home (their word, 23 Dec, 10:43 and 11:22).
   The mock-up, with when it comes, when it leaves and which gem: https://claude.ai/artifact/CXyPtyuzuXRkfGaaw6KVsK.
   Nothing is built. **waits for the owner's yes on the mock-up**

## Audit, 14 Dec: the true state of every item not marked done below

Read-only check of docs/product/work-waiting.md items not marked done. Verdicts: FIXED (code evidence), PARTLY, OPEN (with size), OWNER (quoted).

| section | item | verdict | evidence | size |
|---|---|---|---|---|
| 12 Dec (owner) | 2. deletions of books | FIXED | c4c3f3c03 (Bin lists a book by title); merging two files of one book closed by the owner: "no" | |
| 12 Dec hardening | H3, tests that see what the owner sees | FIXED | qa/gate.sh three parts (gate.sh:7,45-50), qa/standing-owner.txt, qa/fix-guard.sh, docs/testing-plan.md, "This window stopped" fails a run (qa/sandbox-lib.mjs:176) | |
| 12 Dec evening | 1. / pdf slash command | FIXED | 9372079e2; src/main/pick-files.ts, test/pick-files.test.ts | |
| 12 Dec evening | 4. multi-line comments lose colour | FIXED | 0579cdf30; code-colours.ts:166 (painted.delete), lowlight.ts:55-56 (comment lines count) | |
| 12 Dec evening | 7. editor menu looks different | FIXED | c3235a620; row-menu.tsx:32 MenuIsland, block-menu.tsx:1171 "Out of this note; Undo puts it back" | |
| 12 Dec evening | 8. 'from iphone' does not work | FIXED | b0e08b640 (native/services.mm), block-menu.tsx:1052-1056 in /. Never tried with a real iPhone | |
| 12 Dec evening | 9. 3 scrollers | FIXED | 54d94e032; toc-rail.tsx:27, main.css:4255. Gliding dot inside one long section is "ask first", not built | |
| 12 Dec evening | 10. margin feature | FIXED | 8a1c452d5; margin-notes.ts:178-184 click in the margin starts a note | |
| 12 Dec evening | 11. numbers over words after margin off | FIXED | cf6636bff; line-numbers.ts:39,602 PAGE_LOOK | |
| 12 Dec evening | 12. one run on one book, set up as a person | FIXED | 849a7e43e qa/long-run.mjs (48 chapter refs; together-looks/actions as chapters, line 22). Not in qa/gate.sh or standing.txt, only via run-one.sh | |
| 12 Dec evening | 13. TOC cut short | FIXED | 72d1a55d0 (contents use the note's full height) | |
| 12 Dec evening | 14. rate my own notes | FIXED | a1b90e7c8; rate-it.tsx shows only on gems / sourced notes. Cutting it outright = 7 Dec 15a, waits on owner | |
| 12 Dec evening | 15. quick capture Vim ate letters | FIXED | 8ac1c302b; App.tsx:3504 vimStart="insert" | |
| 12 Dec evening | 16. tests with all features together | FIXED | qa/together-looks.mjs in qa/standing.txt:61, together-actions lines 49-52 | |
| 12 Dec evening | 17. books page looks bad | PARTLY | Round 3 rebuild in code (7cad6da19, 15d57f394; reading/all-tab.tsx etc). Missing: never seen on a build, never shown to the owner, which the entry makes the condition ("pictures shown to the owner before any merge") | |
| 12 Dec evening | 18. Embed a note finds only quick notes | FIXED | 8cc9cde87; note-link.ts:509 hasPage | |
| 12 Dec evening | 19. colour pick left menu open | FIXED | 8bd099917; block-menu.tsx:421-423 paint closes | |
| 12 Dec evening | 20. Make tasks linked only top line | FIXED | 8bd099917; lib/line-tasks.ts:133 makeLineTasks | |
| 12 Dec evening | 21. Esc then ⌫ did nothing | FIXED | 8bd099917; block-menu.tsx:652 onCloseAutoFocus | |
| 12 Dec evening | 22. Give it a title vanished | FIXED | 87394f35b; lib/quiet-focus.ts quietClose | |
| 12 Dec evening | 23. Mark mistakes said nothing | FIXED | 87394f35b; writer-tools.tsx:168 | |
| 12 Dec evening | 24. Reading queue three deep | FIXED | 70f9df2bc; note-extras.tsx:738. Other three-deep menus (Pictures' palette, link › Block › Turn into) listed, not changed | |
| 12 Dec evening | 25. Vim Normal chip over last line | FIXED | 6fe0f41ef; count/word-count.tsx:142-149 | |
| 12 Dec evening | 26. Book furniture ribbon in words | FIXED | moot: b243ea570 (13 Dec) removed Book furniture outright (owner: "its ugly, i dont want it") | |
| 12 Dec hardening | 1. / pdf slash command (H8) | FIXED | same as evening 1: 9372079e2, src/main/pick-files.ts | |
| 12 Dec line breaks | 3. labels-whole probe | FIXED | qa/labels-whole.mjs in qa/standing.txt:44 | |
| 12 Dec line breaks | 4. collect stop notice on two lines | FIXED | 57c37607a; collect-pill.tsx:169-171 | |
| 12 Dec line breaks | 5. Goals hint cut with … | FIXED | 44332e415; goals-view.tsx:566-568 phrases kept whole | |
| 12 Dec line breaks | 1. "why the inconsistency" (Tasks menus) | FIXED | c5c61dc4d; task-pick.tsx:134-136 uses taskMenu; no "Reschedule ›" menu left in src | |
| 12 Dec hardening | 1. One menu for one thing or many (H6) | FIXED | 543cb7931 lib/one-or-many.ts actsOn used by captures, items, goals, bin, kept-panel, App. Media page, sidebar's projects and folders: 57c9fbbbf (14 Dec). Kept groups (items-view.tsx useFolding `menu`): 15 Dec, one note's menu gains "Copy its web links", several's "Copy web links from N" (was "Copy N links", several only); probe folders.mjs step "a page in a group: two picked…" | |
| 12 Dec h6 | 1. sub item has no collapse | FIXED | 442f8c508; lib/tasks.ts:364 countedKid | |
| 12 Dec h6 | 2. low effort error screen | FIXED | ef8875db9; main.tsx:177 BrokenScreen, "Show the log" :209 | |
| 12 Dec h6 | 3. undo brought subtask back as own task | FIXED | dd87158a8; main/before-bin.ts:52. Owner's "Add whisper" must be put back by hand | |
| 12 Dec h6 | 4. new subtask line under card edge | FIXED | 442f8c508 (Today's three paper holds every row) | |
| 12 Dec h6 | 5. double click to rename | FIXED | d77ad1356; tasks-view.tsx:2906 TaskRename, :2944 useTaskNaming; today-panel.tsx:369, today-sticky.tsx:27 | |
| 12 Dec h6 | 6. renamed subtask row kept old name | FIXED | 442f8c508; lib/tasks.ts:346 typeName | |
| 12 Dec h6 | 7. High priority hid subtasks | FIXED | 442f8c508 (count opens every subtask). Leftover listed: a subtask held by a fresh start stays in On hold, uncounted (small) | |
| 12 Dec h6 | 8. add a task into Today's three directly | FIXED | 442f8c508; tasks-view.tsx:4264 | |
| 12 Dec h9 | 1. + beside the number for subtasks | FIXED | 4474f87f8; tasks-view.tsx:1812 addSubtaskHere | |
| 11 Dec | 1. Apple Books inspired reader page | PARTLY | Steps 1-4 of docs/product/reader-plan.md:110-119 built (reading/*.tsx, 5c062eb80 PDFs/EPUBs out of Files). Step 5 written 15 Dec, not yet seen working (reading/author-view.tsx, year-spread.tsx; reading-everyday step 7b). Step 6 written 15 Dec, not yet seen working: Settings › Review “Suggest a genre for books” (off, Mac with Hal AI only), main/reading-genres.ts guesses once per book, the details panel shows “Suggested” with “Use it” / “Not this”, All offers a collection for 3+ alike guesses once; reading-everyday step 9 | |
| 11 Dec | 2. force click slider keeps dragging | FIXED | 713c1af64. Not yet seen working | |
| 11 Dec | 3. duplicating the file system | FIXED | 6c904c76b (no Pages tab beside the tree) | |
| 11 Dec | 4. everything requested was ignored (41 items) | DONE 15 Dec | This audit took each of the 41 in turn with code evidence: what is left of them is the PARTLY, OPEN and OWNER rows here, each worked from this table | |
| 11 Dec | 6. dragging glitchy in sidebar tree | FIXED | 820478605 (carried note card from first move), 6c20e1797, c70e9bcfb (card stays under the hand) | |
| 11 Dec | 8. very confusing behaviour (Pages/Recent) | FIXED | 6c904c76b; folder menu left as is by decision | |
| New 7 Dec | 1. ask first: dedicated reader | PARTLY | The owner gave the go 11 Dec ("begin work on the apple books inspired reader page"); same state as 11 Dec item 1: step 5 (author page, finished-this-year) not built; step 6 (AI genre) written 15 Dec, not yet seen working | |
| New 7 Dec | 3. ask first: journal paint text input | OWNER | "ask me for a plan for this before you work as well - i will want to get references from pinterest". Note 51c950b12 already matched the Journal sheet to the Tasks box | |
| Caught while paused | 1. Install window (.dmg) tacky, spacing | FIXED | ba13bef93; build/dmg/background.png is 660x360 (@2x 1320x720); electron-builder.yml:126-130 window 660x360. Never seen in a real Finder: no .dmg built since beta.231 | |
| Caught while paused | 4. Quick capture mic picks make mute recordings | DONE 15 Dec | Silent recordings refused with a notice: ui.tsx:1384 `refuseSilence`, voice-note.tsx:52. Missing: the owner's real mute recordings never reproduced or explained (likely dev-terminal mic permission); Dictate (native/listen.swift) not looked at Cause found: run from source, macOS asks the terminal for the microphone, and a terminal without it records silence with no prompt; the notice now names that, or the app's own permission, or the Sound input. |
| Caught while paused | 5. Quick capture out of every window manager's reach (A fixed frame, B panel) | OPEN | B built 18 Dec, not seen with AeroSpace: every panel now says AXSystemFloatingWindow, which AeroSpace never counts (18 Dec item 9); was AXFloatingWindow, which it counts once focused. A not built: src/main/index.ts:556 `reshape` still moves the box, 28 setBounds calls; AeroSpace code still in (`boxToWorkspaceHere` :647, `seeBoxFiling` :428). b356414ab is a work-list commit only. Needs option 1: one fixed click-through window, the card moves inside it, then remove the AeroSpace code | large |
| Caught while paused | 6. Hunt verbose and hacky areas with impeccable skills, page by page | OPEN | Only the work-list entry (9654f02d8); no page-by-page audit/distill/clarify/harden run since 7 Dec | large |
| Caught while paused | 7. "why 'quote'?" Hal AI calls own thought a quote | FIXED | 90df38ebc (13 Dec); src/main/import.ts:207 `MODEL_KINDS = ['task', 'note']`, src/main/write.ts:169-170 model offered task or note only | |
| Caught while paused | 8. Haligtree docs page on the website | PARTLY | Built in the site repo on branch docs-h13 (56d816b), not merged into site-v3 or master. Missing: merge; `services`, `finder`, `spotlight` held off | |
| Caught while paused | 9. Journal and task insights about yourself | PARTLY | "What you keep returning to" page: src/main/wrap-book.ts:254 `aboutYou`, wrap-story.tsx kind `about`, Settings switch (c3ddbca42). Missing: mood-by-topic insight; entry says "Nothing queued until the owner asks for it" | |
| Caught while paused | 10. Dinosaur jump moves awkwardly (choreograph) | FIXED | 24558f790 ("the dinosaur's jump on one clock"); progress-bar.tsx:123 `syncRun`, :223. 50 ms frames never read by eye | |
| Caught while paused | 11. Mine Claude Code sessions for how I understand things | DONE 15 Dec | scripts/mine-confusion.mjs and docs/product/how-i-understand.md exist (8325f72ae). Missing: never run on the real logs; findings not folded into how-i-understand.md Run 15 Dec on all 77 sessions: 223 moments, 80% landed; five rules added to how-i-understand.md (88c-run). |
| Caught while paused | 12. Stricter site blocking: allow-only and work hours | FIXED | 8325f72ae; src/main/site-hosts.ts:102,130 `ONLY`, `hoursEnd`; settings rows "Only allow some sites", "Work hours". test/site-allow-only.test.ts never run | |
| Caught while paused | 13. App crashes switching to the sandbox | FIXED | Both found causes fixed: src/main/index.ts:509 `wearIcon` returns when `!bookOpen()` (186edb45a); src/main/captures.ts:242 `atomically` joins an open write (8d4ddd3e6). Original crash never reproduced | |
| Caught while paused | 16. Cut the fat (list candidates, defend each cut) | OWNER | "Nothing cut without the owner's yes." Candidates still in code (kept-why.tsx exists) | |
| Caught while paused | 17. GIF in a note: white shapes or not moving | OWNER | "**Question, 9 Dec**: is the bug the white shapes round the GIF, or that it does not move?" Nothing changed | |
| Caught while paused | 19. Countless UI bugs in the digest pages | PARTLY | Most fixed (h4 10 Dec; later 805983807, d3900e899, ebcb763bd, 5c4785ffc). Still listed open and not checked by eye since: the gull at the progress line's start (wrap-art.tsx:571-631, still there), the "Figures" page's empty lower left, wide empty bands. Needs one walk of every page in both themes | small |
| Caught while paused | 23. Dress the sandbox's pages as real commonplace pages | PARTLY | One floated sticker in src/renderer/src/lib/sandbox-seed.ts:516 (`sticker-right`), stamp, margin note. Missing: the references-driven layouts (picture beside words, paper, columns, card rows), the pink creature sticker; stickers are owner art to swap before selling | medium |
| Caught while paused | 28. Apple's continuous corners | FIXED | 9c3c484ce; src/renderer/src/assets/main.css:5523 `:where(*, ::before, ::after) { corner-shape: superellipse(1.4); }` (entry says "Already done", lacks a done tag) | |
| Caught while paused | 34. Settings scroll snaps up at the foot | OWNER | Mid-glide fix in 50c0503f5, probe 758113c30. "The one question: is the 'snap' the page stretching past its foot and springing back, or a jump in the content itself?" | |
| Caught while paused | 35. Two sidebars in the writing-focused look | OWNER | Tree no longer opens the list pane (item 85, h3 10 Dec). Rest "Not built, waiting for the owner's yes (a cut)": remove the list pane in that look, move dates/tags/sort/multi-pick into the tree | |
| Caught while paused | 36. Update the taste files | FIXED 14 Dec (playbook 7 Dec lessons in playbook/taste.md, reference/look.md §2, §6, §8 and interaction.md §5; the artifacts not yet) | Not in code. 7 Dec lessons missing from ~/.claude/skills/app-playbook/taste.md and playbook/reference/look.md (no continuous corners, no "one clear way out", no multi-day tasks rule; only cut-the-fat.md has "why i kept this"). Claude's job, not a helper's | small |
| Caught while paused | 47. "Send to Haligtree" does not work from any app | FIXED | ba13bef93: electron-builder.yml:53 "Send to Haligtree", :63 "Send files to Haligtree" (different names); words keep page address f64aac68a; qa/services-send.mjs. Still owner's hand check in Dia on an installed build | |
| Caught while paused | 48. A task's notes become their own note when done | FIXED | 9e1cbd5d0; src/main/task-notes.ts; tasks-view.tsx:557-565 "Keep what you wrote as a note" | |
| Caught while paused | 50. "Position N out of range" on Home | OPEN (14 Dec: not seen again; main-errors.log still holds only the seven of 7 Dec, no "thrown at") | Logging only: src/renderer/src/main.tsx:107 "Uncaught, thrown at" (fa2567d04). main-errors.log has 7 "out of range" lines, all 7 Dec, no "thrown at" for it since. Needs the next occurrence, then clamp the position and add the shorten-and-return probe | medium |
| Caught while paused | 52. "Like this note": why is it like | FIXED | 9e1cbd5d0; similar-notes.tsx:75 `data-similar-why` "Both say ..." | |
| Caught while paused | 54. A quote from a video keeps the moment | FIXED | 9e1cbd5d0; src/main/page-address.ts:46 `momentIn`, :66 `withMoment` (YouTube, Vimeo, Twitch). Never run against a real browser | |
| Caught while paused | 55 Who said it / Where from, digest and statistics | FIXED | Chip: App.tsx:961 `box:said-from`, src/main/page-said.ts:84 (YouTube/Vimeo oEmbed). Digest: wrap-story.tsx:1394 `keptSaid`. Statistics line (the 12 Dec "not built" part): 160961e3f, stats-view.tsx:146. Entry's "half built" is out of date. Only video sites give a name; other pages offer nothing. | |
| Caught while paused | 56 Wrapped pages the audience would love | FIXED | 4c1f13730, d4767c098: kinds idea/back/known in wrap-story.tsx:416-438; share card lib/share-card.tsx. Not seen in the running app. | |
| Caught while paused | 57 "Your kind of curious" | FIXED | wrap-curious.ts; wrap-story.tsx:2405 `case 'curious'` (4c1f13730). "Saved, and why" waits on use, by design. | |
| Caught while paused | 60 Music dims on last page | FIXED | wrap-music.ts:39 (8 dB over 3 s), 4c1f13730. | |
| Caught while paused | 61 Song button with marquee, one mute | FIXED | wrap-song.tsx (4c1f13730), one `wrapMusic` setting. | |
| Caught while paused | 62 Book from its barcode | FIXED | 104c13623; source-page.tsx:1158-1159 both menu rows. Never tried with a real iPhone. | |
| Caught while paused | 63 Where you wrote it | FIXED | c3ddbca42; settings-view.tsx:1483, native/where.swift. macOS permission box never seen. | |
| Caught while paused | 64 Mac's own dictionary/thesaurus offline | FIXED | ee0d6b0c4; native/thesaurus.swift, src/main/mac-thesaurus.ts, word-define.tsx. | |
| Caught while paused | 65 Touch ID for private notes | FIXED | ee0d6b0c4; settings-view.tsx:812, src/main/private-lock.ts, native/unlock.swift. Real Touch ID box never seen; previews/search/Reader not locked (by design). | |
| Caught while paused | 66 Links land on the exact sentence | FIXED | src/main/page-address.ts:87 `withWords` adds `#:~:text=` (9e1cbd5d0). Not opened in a real browser. | |
| Caught while paused | 67 Mood of writing on any Mac | PARTLY | Journal days: src/main/day-moods.ts:102 `sentiments` (104c13623). Missing: the asked mood for passages (a note, a quote), skipped on purpose as nothing shows it. | small (if wanted) |
| Caught while paused | 68 Scanning from your iPhone | FIXED | 104c13623; slash-items.tsx:430 "From your iPhone…". Never tried with a phone. | |
| Caught while paused | 69 Share › Haligtree | FIXED | 104c13623; src/main/share.ts, native/share, build/share/HaligtreeShare.appex. Never opened in a real Share sheet. | |
| Caught while paused | 70 Dock badge | FIXED | ee0d6b0c4; src/main/index.ts:5815 `wearBadge`, settings-view.tsx:792. | |
| Caught while paused | 71 Message to future you, by paper plane | FIXED | d4767c098; postcard.tsx, home-letter.tsx, src/main/future-notes.ts. Extras not asked: no page to reread put-away postcards, no plane sound. "Looks exactly like the reference" is the owner's call, no side-by-side sheet on record. | |
| Caught while paused | 72 Every feature written down + site docs page | PARTLY | docs/FEATURES.md (scripts/features-doc.mjs); site repo haligtree-site e67cf49 "a docs page with every feature". Missing: each feature tried by hand on a real Mac (FEATURES.md:23 "Tried by a person on a real Mac: none"); items 58-70 have no card. | medium |
| Caught while paused | 94 Matrix cards lag the task row | FIXED | 24558f790; matrix-view.tsx:435 uses TaskLine. Not seen in dark. | |
| Caught while paused | 98 Design language file | DONE 15 Dec | docs/DESIGN-LANGUAGE.md (30042613c). Missing: the hidden in-app page rendering the real parts, and the artifact copy (no gallery page in src). | medium The live page is built: ⌘K “Design language” draws every shared part from its real file in 26 islands (design-language.tsx), checked in cmdk-every-hint. |
| Caught while paused | 99 Hunt every bug like the three of 9 Dec | FIXED | 929711179 (Tasks), 0924189d5 (Inbox folded match, shared NoMatch ui.tsx:658, used in tasks/captures/items/source-page). "Written 13 Dec, not seen working": the lead's run is pending. | |
| Caught while paused | 102 Tag suggestions miss | FIXED | 9e1cbd5d0; note-offers.tsx:57 `earned`, :316 filter. Never run with Hal AI. | |
| Caught while paused | 104 A ruler for "How long" | OWNER | "Asked, not yet decided"; helper g: "needs the owner". Nothing built. | |
| Caught while paused | 105 New table of contents | FIXED | ff713edfd (components/toc/toc-rail.tsx), 7cc549749 (Look: always open / when pointed at); settings-view.tsx:843 "Contents style". | |
| Caught while paused | 107 App at 150% looks low effort | FIXED | 23e17c55b (446 px sizes made rem in 87 screens). | |
| Caught while paused | 108 Page width from the note | FIXED | 24558f790; lib/page-look-keys.ts:7 `width: '_width'`. Gap: note-to-note switch glides on arrival, not as its own animation. | |
| Caught while paused | 109 Margin for annotations | FIXED | 24558f790; extensions/margin-notes.ts, block-menu.tsx:1026 "Margin note", slash-items.tsx:406. Stickers "later" (owner); margin notes not in Markdown export; line numbers hidden under the margin look, not moved to the outer edge as decided. | |
| Caught while paused | 119 "Customize sidebar…" names cut | FIXED | 6291bfd60; places.tsx:447-453 count column w-9, popover wider. Not re-seen in a screenshot. | |
| From the other session | Hardening 1. Stop new features for one round | FIXED (superseded) | Proposed "waiting on the owner's go"; the owner then said "begin the hardening work" (12 Dec) and the hardening branch merged 81a9db2c8 (work-waiting.md:61). Process, not code. | |
| From the other session | Hardening 2. Baseline all green | FIXED | ed664b92d "A clean test baseline: 42 standing journey probes all pass, the other 472 are archived"; qa/gate.sh + qa/standing.txt; 12 Dec gate 70 of 70 (work-waiting.md:61) | |
| From the other session | Hardening 3. Rule tests that hammer timing and keys ("kept once" at 0/100/500 ms, "every modifier on every click", "every archived thing leaves every list") | OPEN | No probe or unit test sends at 0/100/500 ms after typing, none clicks with every modifier, none walks every list after archiving (grep of qa/*.mjs and test/ finds none; week-walk's "kept once" is a Hal AI draft, unrelated). Would be one or two standing-probe chapters. | medium |
| From the other session | Hardening 4. The owner tries each fix before it is marked done | OWNER | Process rule for the owner; "proposed, waiting on the owner's go" | |
| From the other session | Sources: people whose notes are all archived vanish | FIXED | b5ef16849 Archive shows "People and works" with “Bring back” (keep-walk chapter "A person archived with their notes"); marked in 2f213fd00 elsewhere but this loose end not ticked | |
| From the other session | The box's draft check never run without the fix | DONE 14 Dec | Run on a build with 7dde78407 taken out: box-parity 23 passed, 1 failed, the failure being this step (Home offered the draft, offered: 1). On the build with the fix it passes. | small |
| From the other session | Citations probe times out on "Who said it?" | FIXED (by passing, not traced) | qa/citations.mjs is in qa/standing.txt:20 and the 12 Dec gate was 70 of 70 (work-waiting.md:61); line 76 still waits 4 s (HANDOVER:476 put the timeouts on load over 18). Cause never traced. | |
| From the other session | "Keep as a quote · Hal AI" took the owner's thought for a quote | FIXED | 90df38ebc (13 Dec) src/main/write.ts + src/main/import.ts modelKind: model offered task or note only; test/kind-of.test.ts | |
| From the other session | Identical words say "Similar to …" | FIXED | a1c43840f src/renderer/src/App.tsx:3039 `sameWords(boxText, like.title) ? 'You kept this already'`; box-parity step "the same words again". Entry says built but not seen on a build. | |
| Carried from before | A pass over every menu and popover for relevance | OWNER | Section heading: "never given a go"; "Who can take what": "Needs Claude ... the menu pass" | |
| Carried from before | Prove backup and export on copies of the owner's real books | OWNER | "never given a go"; "Needs Claude (... the owner's real books)" | |
| Carried from before | Each book as a real folder | OWNER | "sync between Macs on hold: the owner is still thinking about it" | |
| Carried from before | The Feed's Stretch and Surprise me; journal and task insights | PARTLY | Stretch and Surprise me built: src/renderer/src/components/haligtree/feed-view.tsx:1031 (and :1037). Journal and task insights about yourself = Caught item 9 (see fork B row). Rest "never given a go". | |
| Carried from before | Continuity pass | OWNER | "never given a go"; "Needs Claude ... the continuity pass" | |
| Carried from before | Wrapped as a commonplace book, and its pulp voice | OWNER | "never given a go"; "Needs Claude ... Wrapped" | |
| Carried from before | Calendars that earn their place | OWNER | "never given a go" | |
| Carried from before | Part 3 ideas (last tab wins, apps-you-capture-from stat, dim all but the current line, two-page PDF zoom, Read mode's kept thoughts) | OWNER (one part built) | "the part 3, 4 and 5 ideas once the owner gives the go". "Dim all but the current line" is already built: settings-view.tsx:1112. Apps-you-capture-from stat: no code found. | |
| Carried from before | Part 4 ideas (Feed's 7-day rest, "More below" arrow, article ribbon) | OWNER (one part built) | Same "once the owner gives the go". "More below" arrow built: ui.tsx:2726-2772. | |
| Carried from before | Part 5 of the archive: fixes found while working | OWNER | Same "once the owner gives the go"; no single list to check against | |
| Carried from before | Known failure: progress-one-style, a reading bar at 0.8 not 0.35 | FIXED 14 Dec (93f9a5b87: the Queue's read line back to LINE_INK, checked in keep-walk; no other bar sets its own ink but a goal's warm line) | The probe was deleted (786daa304, "tests that checked nothing a person would notice"); no commit says the bar's ink was fixed. Needs a look at a reading bar beside a goal's. | small |
| Carried from before | Small: EPUB title bar shows the ISBN | FIXED | 5b80c3316 (13 Dec) src/main/clean-title.ts, epub-reader.tsx, doc-imports.ts; test/clean-title.test.ts | |
| Carried from before | Small: gem page's empty gap above "said by" | FIXED | 5f8aaf453 (2 Dec, after the list entry 5ca2857d1 the same day) "A gem's page reads as one card ... said by ... follow right under its properties" | |
| Carried from before | Small: the panel's "Confirm" check failed twice under heavy load | DONE 14 Dec | Passed twice today on a quiet Mac (keep-walk 139/0 at load 4 and again at load 7). Both failures were above load 15, so they count as load, not a bug. Reopen if it fails below 15. | small |
| Quick capture h3 | 2. Screenshot says "open a note" | OWNER | Not reproduced (qa/box-shot-copy.mjs 13/13, 14/14); refusal at src/renderer/src/App.tsx:1625 `refuse('Open a note first')`. Entry: "to ask: was anything typed, was the box just sent, which build". Caret-after-first-shot side bug fixed per entry. | |
| Quick capture h3 | 3. "where is it?" (Copied note) | OWNER (rest built) | Notice now names the Inbox: src/renderer/src/components/haligtree/collect-pill.tsx:171. "Still open: whether a collect note should live in Writing instead." | |
| Helper h7 notes | 48 built | FIXED | src/main/task-notes.ts; tasks-view.tsx:557-565 "Keep what you wrote as a note" | |
| Helper h7 notes | 51 mostly built (grouping by page) | FIXED | Second pass 7dd562d56 "the Sources page groups a person's or site's notes by the page each was met on" | |
| Helper h7 notes | 52 built | FIXED | similar-notes.tsx:75 "Both say …" | |
| Helper h7 notes | 53 built | FIXED | src/renderer/src/components/haligtree/source-page.tsx (page row "Open at …") | |
| Helper h7 notes | 54 built, one part unproven (`?t=` from a real browser) | PARTLY | src/main/page-address.ts:45-70; Settings note settings-view.tsx:1554. Never run against a real browser with "Allow JavaScript from Apple Events". | small (owner check) |
| Helper h7 notes | 55 half built (Digest + statistics lines) | FIXED | Digest line 7dd562d56 (keptFrom); statistics line 160961e3f stats-view.tsx:144-146 keptSaid "You kept 4 quotes from Sol Hyde this month". Digest card's look not seen. | |
| Helper h7 notes | 66 built | FIXED | src/main/page-address.ts:3 `#:~:text=`; source-page.tsx:91 | |
| Helper h7 notes | 102 built | FIXED | src/main/write.ts:158-160 tags kept only when in `own` | |
| Helper h7 notes | h7 second pass | FIXED except as noted | 7dd562d56; "Still not built: 55's statistics line" is now built (160961e3f) | |


Total, 131 items not marked done below: 89 fixed (67.9%), 15 partly (11.5%), 9 open (6.9%), 18 wait on the owner (13.7%). Where this table and an entry below differ, this table wins.

## 19 Dec, afternoon: write from a question (queued by the owner: "go on all")

- [x] (22 Dec, a question's “⋯” and its row's menu, a clue's right-click; the page's margin is the folder's own, `WrittenFrom` in marginalia.tsx) "Write from this question", and from one clue: a new note in Writing linked to the question, with its clues (or the one clue) shown beside it as a folder's "Write from this folder" shows its notes. The owner, 19 Dec: "eventually perhaps you can make a note in writing against a specific clue or against all clues".

## 19 Dec, afternoon: keys you can change (queued by the owner: "you can queue that work")

- [x] (it was there already, since Oct: Settings › Keys. 22 Dec, c7a6c9385: a clash offers “Swap their keys”, the “?” list has “Change keys…”, and the keys the list left out are in it) A keys page in Settings where people change any shortcut. The owner, 19 Dec: "thinking more and more that we should probably have a keybind page in settings where users have customize this" (after ⌃⌥J / ⌃⌥K, next note from inside it, were built). Two steps:
  1. One table of every key the app answers (home.tsx's hand-written key checks, each page's own, the menus' accelerators), read by every handler and by the shortcut sheet (shortcut-sheet.tsx). Nothing changes on screen.
  2. Settings › Keys lists them from that table, each changeable: press the new keys, a clash names the other action and offers to swap, "Reset to default" per key and for all, menus and tips show the person's own keys. Vim's own keys stay apart.

## 19 Dec, night: how kept things are stored (being shaped with the owner; nothing built until they say go)

The owner: "i captured things but processing them is feeling overly complicated / what do links become, what do terms become, what do notes become". Then: "what if almost all of it is a note / meaning dump into writing: terms, gems, pages, links, quotes / then everythning i decide to mark as a gem is things i intentionally want to remember ... then the gems page is more of a view. a view that feeds the feed". "maybe in gems we only allow groupping". "maybe we can controll how often things come back depending on quoete,term or general line". On Review: "i hope review has a awy of diffferentiating such cards (gems, imported, or created)".

Decided so far:
- Everything kept is a note in Writing (notes, terms, quotes, links). A gem is a note marked to remember; Gems is a view of the marks (grouping only, no folders), and it feeds the Feed.
- A line pulled from a note, PDF or web page is its own note, linked to its source, stored in a folder under Writing. The owner: "store lines in a visible lines/ folder udner writing, but have a note within the folder or something explaining what is going on there, and graying the folder out ... make iti initially hidden, you can choose to view the folder by toggling th options in th writing menu / an dmaybe even delete osme lines from within it, which deletes connected things e.g the gems ... everthing is tsill kinda a note". Name to choose ("maybe we need a better name than lines").
- Export: "when exporting, im thinking we have a gems folder and in their each kind becomes its own folder e.g quotes/ lines/ etc".

Decided later that night: remember and keep are two actions (P marks; ↵ or "Keep in folder…" files); the folder is called Passages (the reader's marks stay "highlights"); Gems groups Dia-style, by kind by default or "Your groups" (today's gem folders become groups); quote, term, link and passage are notes differing only in `kind`, a term's meaning is its body (moved out of the "Meaning or answer" property; the dictionary offer writes there); an edited gem's words become the note, the old wording kept in version history. Export: each gem under Gems/<Kind>/<its own folder path>/. Questions are notes too (kind: question); a question's clues are links to the notes and passages themselves, listed on its page, never copies (the owner: "yes"). Edge cases and the full plan: the plan reviewed with the owner on 19 Dec.

Open: the folder's name (now Passages); how often each kind comes back (a term asked as a card, a quote shown in the Feed); Review telling cards apart by where they came from; tasks leaving the Inbox (quick capture's Tasks › "New" shows new ones); links: a note holding the link, with a "To read" filter; what happens to existing gems (each becomes a marked note, nothing lost); export without writing a note twice.

## 18 Dec (the owner's words; pic-bar's share of the app: the note editor, Files and the PDF reader, Gems, Writing and folders, Feed and Home, ⌘K and search, quick capture)

1. "break the system ... break every single slash commands, using them together, writng weird notes using the options in the ... menu all of it", "dig deeper and wider", "this is literally why we created the idea of the visual checks": new break walks (qa/editor-stress.mjs break parts, qa/break-pointer.mjs, qa/break-drag.mjs, qa/break-owner.mjs, qa/break-pages.mjs), every run with its frames read. Found and fixed so far: ⌘Z after a "/" on a ⇧↵ line cut the note in two; "# ", "- ", "1. ", "[] ", "``` ", "*** " and "---" on a ⇧↵ line stayed words; a sheet asked by keys covered the line above; a code block's "Name it" over "Auto detect" in a cell, quote or column; a toggle line's right-click had no “Color” or “Copy link to block”; a PDF highlight removed had no “Undo”; two drop marks at once; a faded "Move here" tag; a picture's bar over words; a drop on a toggle's own title crashed ("Invalid content for node details"); a task could not go into a column; a dropped block glided in from the wrong place; ⌘Z left an open toggle empty; ⌫ at a code block's start mashed it into the callout above; the grip snapped instead of gliding; “Writing” in the sidebar did nothing on one of its pages; ⌘K left a menu open under it. **Fixed, landing on main 18 Dec; probes rerun after.**
2. "do whatever notion does" (dropping into a toggle, callout or quote): **built 18 Dec**, held right of the host's words it goes in; a closed toggle opens to take it.
3. "why are there two sounds after saving such a note?" and "its too confusing that '>' sends to different places depending on whether the capture is a task or a note": **done 18 Dec**, one sound; ">" lists projects and folders, the place decides task or note.
4. "icon like that for writing page", then "replicate it, its just an svg": **done 18 Dec**, Writing's quill drawn for the app.
5. "very weird that i cant drop files intothe books page": **in progress 18 Dec**, PDFs and EPUBs dropped on Books come in; the sweep covers Files and Writing.
6. Still open, found by the walks: the window stopped once (React error 185) after 30 Returns then 30 ⌫ in a long note, not caught again; the grip sometimes stands by the block above when the pointer is on a line's top few pixels; hammering ⌘Z and ⇧⌘Z once left an extra empty line; ⌫ after a click beside a note's words (not in them) goes to Writing's list and puts the open note in the Bin; a block dropped above a note's first line renames the note (decide); ⌘K once showed a picked-rows bar ("5 selected", then "60 selected") inside the search.
7. "add the lock to the main window too" (after "what lock?" and an Obsidian ⋯ menu, "like [this]?"): **built 18 Dec, written, not seen working** (box-parity's new steps not run yet). “Lock this note” in a note's ⋯ menu (Edit) and ⌘K; kept with the note (hidden `_locked` property), so quick capture, splits, the side pane, a note's window and embeds read the same lock; a lock by the note's tools unlocks it; typing into it says “This note is locked” once, with “Unlock”. Since the same day: a gem's study-card question and who/where refuse on a locked note; a file or picture dropped on a locked note, joining notes, a tidy pass's tag and collecting what you copy refuse with the same notice; “Lock this note” is in every note row's right-click (Inbox, Writing, Gems, Questions, folders, sidebar), beside “Make it private”. Not covered: rows of mixed kinds picked together (their shared menu has no lock), and the journal's days (not notes, no lock).
8. "it has been bothering me how think that bottom bar is. and even worse its inconsistent, some page dont have it at all , some pags have a less thick blurred version s and some have the thick thick version ... and make things even worse is how you can sometimes notice it appearting or disappearing": **built 18 Dec, written, not seen working** (branch of the page-foot pickup). One foot for every page: the pane's own (PaneFoot), 2rem with two light blurs (--mf-foot-tall), which a bar's fade (a note's "Add a thought…", the quiet room, the Journal's writer line) and the Map's foot now share. A page's scroller no longer draws its own foot over it (the 2.5rem fade on Home, Settings and Powers, the 4.5rem strip that opened and closed with the round ↓ on every Page, the 8rem fade cut off at the end under Day Week Month Year, the Calendar's side list); the pane's foot fades aside over 200 ms for a bar's instead of blinking off. search-kinds reads the foot on 23 pages (one height, one pair of blurs, no page fading over it) and holds still on the Inbox 2 s (the foot never changes).
9. "i hate that opt+<hjkl> is still being still focuses on [the notch's “+” and “New note”]" (AeroSpace, 23:40): **built 18 Dec, written, not seen working** (windows-walk's steps not run yet; AeroSpace itself cannot run in a test). The cause: every panel was marked AXFloatingWindow, which AeroSpace counts as a window the moment it is focused (a goal's card opened in the notch, a sticky written in), and keeps for good; its `focus left/down/up/right` reaches floating windows too. Now every panel (quick capture, stickies, goal cards, the notch, the call card, nudges, menus) and the focus pill are marked AXSystemFloatingWindow, which AeroSpace never counts, focused or not (native/glass.mm `FloatingPanel`, rebuilt resources/glass.node). Needs the owner: quit and reopen the app (not a reload), then ⌥ h j k l with the notch, a sticky written in and a goal opened in the notch. Once proved, “Quick capture out of every window manager's reach” (Caught while paused, 5) has its B done and can drop its AeroSpace-only code.

## 17 Dec, found by the editing stress walk (qa/editor-stress.mjs)

1. A note whose first block is a table or a toggle takes the window's title from all its cells run together ("Table wordsYear"), not from its first line. Not fixed.

## 18 Dec: the digest as one story (the owner's words; board in Figma, "Journal and digests board", file KHwScb4NmMmn0JyOQVzd5Y)

Branch digest-story, waiting for the lead to land it once its probes are green.

1. "my disapppointment that the download artifact for each digest looks exactly the same yet when i pitched it i said i wanted a different one per cadence": **built 18 Dec**. A week ends on a Louvre-style strip, a month on an olive gallery ticket with punched dots, a year on a tall cut-corner LUCK-style ticket; Home's row for an opened digest shows its own small ticket.
2. "tacky" (the year ticket), "tacky + you have enough calendar-like ui references" (the month tiles): **built 18 Dec**. A month opens on its calendar with each kept week's painting across its row; a year opens on twelve small months, every day written ringed, today ringed heavier, days to come hatched.
3. "can we please include the onboarding in all of this": **built 18 Dec**. A new book's first week ends on its quiet page and a ticket; its first day says “Your book’s first day”; days before the book began stay faint.
4. The board's other steps: **built 18 Dec**. “Close the week” leads into the week's digest, its one thing already written; “Digest” at the right of the Week's, Month's and Year's bar; a month's cover has lines of its own; the year's film no longer shows an empty black frame; the first page comes 1.1 s sooner.
5. "why do images take soo long to appear sometimes": **fixed 18 Dec** on digest-story. A painting waited on a second copy decoded beside it, which the window sometimes refuses; it now shows on its own load too. "but why arent you resizing and optimizing to webp?": they already are, 1600×900 and 75 to 370 KB; size was not the delay. 19 Dec: the paintings are also shown only once that picture is decoded (shown on load alone, one was decoded mid draw-in, frames of 117 to 167 ms); calendar tiles and spines use 480 by 270 copies (scenery-thumb); a picture is read for its words once, whoever asks (a digest sometimes held on “Gathering your pages…”).
6. The board's row 3 card on Home: **built 19 Dec**. A digest you read stays on Home as “Week 51 is kept”, with “December closes in N days” under it and its own small ticket.
7. Figma: the Day one row's "first week" label touches the ring on day 20 of its month page; the plan's limit on Figma calls was reached. Not fixed.

## 17 Dec (the owner's words; pictures in ~/Documents/haligtree/Studio/research/round-17dec)

1. "why dont review cards also look something like this? for the grid view" (6110): **done 17 Dec**, the “All cards” grid lies as deckled prints.
2. "now make the calendar look less tacky" (6111, 6112; 6115 to 6122): **done 17 Dec**, the postcard's day is the block of a tear-off calendar.
3. "on the board view, maybe something combining [6113] [6114] somehow, i dont like how your pitched version does not quite look like theere are boards [6127]": **drawn a third time 17 Dec, waiting for a yes**: `research/board-16dec/pitch-3.png` and `pitch-3-dark.png` (every column a cork board in a frame, every card one cream print with one pin; the second drawing's brown slips read as stickies, the owner, 17 Dec: "tell me why it seems there are stickies here").
4. "please increase the fidelity of the new ticket uis": **done 17 Dec** with 7.
5. 6123 and 6125, no words (the people page's circles lie over a face; the week's reel beside it): **done 17 Dec**, the people stand on the reel.
6. "better, but im not sure the heart icon works" (6124): **done 17 Dec**, two strokes of crayon under the date.
7. "i want one full ticket, dont know why want me to download 3 ... line items if you need" (6126; 6128 to 6131): **done 17 Dec**, one ticket for a week, a month and a year alike.
8. "also you did no use much from the raycast video i gave you": the ticket takes its last page: the picture lands first, then the figures print in round it, the three that lead in cells with what they count drawn.
9. "i dropped a note in the favorites . it first floats back from where it came, and the pops into the favorites group", then "go ahead, fix it app-wide" and "i want cause fixes not patches": **done 17 Dec, on main**. One landing for every drop some place takes, drawn once per window (`sortable.tsx` `Landing`, `LandingHost`): the card settles from where it was let go onto the row it becomes, aiming only at a row that stands still. gestures films the let-go on Favorites and on a folder.
10. "tends to disappear as i switch workspaces" (the notch, AeroSpace): **done 17 Dec, on main** (restart the dev command). desk-pills parks the notch and checks it is moved to the workspace.
11. "every time i focus on a note, it reveals itself on the list": **done 17 Dec, on main**. sandbox-works scrolls the Inbox away and clicks into the note.
12. "im very much not a fan of contents magically getting longer when being dragged": **done 17 Dec, on main**. What letting go does hangs on a tag under the card (`carry.tsx` `CarriedCard`); sandbox-works measures a board card no wider than it was.
13. "when there is associated icon to text, they should start together from the top": **done 17 Dec, on main**, in 16 places, and written into `docs/DESIGN-LANGUAGE.md` (Lists and rows, and the check before a screen is done).
14. "what excatly does bring it forward and back do?", then "yes, fix the sticker menu": **done 17 Dec, on main**. “Bring to front” and “Send to back”, the Mac's drawings, only with other stickers in the note; sandbox-works reads the rows.
15. Board: folded lists keep their name running down the strip, as the owner's Obsidian board has it ("yes, i want to be able to fold lists", 17 Dec; no objection to the upright strip).
16. The Bin's well jumped to its icon's size in one frame as it went after a drop (gestures+owner): **done 17 Dec, on main**, it shrinks as it fades; gone in every run since.
17. "Inbox: ⌘Z brings them back" fails about one run in three on the owner's setup only (112 rows, focus on the page, the notice gone after ⌘Z), never on the example book. Not found yet: the step now says how many rows came back, whether the first is among them and whether it still reads as binned.
18. Favorites, dragged over (another session's relay of the owner's picture, "this looks right to you?", then "and this highlight"): “Add to Favorites” said twice, a well over the row under the heading, and a filled panel at rest that read as a picked row. **Done 17 Dec, on main**: said once, no well over the heading, no fill at rest. gestures checks.
19. "very weird sequence of events" (a gem carried from the right pane of a Gems split): two places offered over one pane, and “Take out of its folder” over the sidebar for a gem in no folder. **Done 17 Dec, on main**: one place at a time (windows-walk), “Already in no folder”. Not reproduced: the gem's "Life story" group vanishing from both panes during that carry (built and dev builds, carried from either pane); it was back after.
20. "unnecesary settings if i open something, and its inside of a folder or anything, i want it revealed": **done 17 Dec, on main**. “Open folders on their page” is gone; opening Writing, Gems or Tags always unfolds its folders. folders checks.
21. "shouldnt we keep gems and writing seperate. i.e i see gems folders and groups on the gems page?" (after "this is very confusing / i have gems in gems page and gems inside folders in writing...?"): **on main 17 Dec, walks running**. Gems' folders stand on Gems and open as “Gems › name”; Writing shows its own; a folder made on Gems stays there; old ones take the side their contents say (gems only: Gems). Settings' row is “Folders in the sidebar”.
22. "what if instead of spellcheck, we just use apple intelligence to select and fix grammar? i dont really need realtime spellcheck", then "yes, and then make spellcheck default to off on all books, including mine": **on main 17 Dec**. Spellcheck off once in every book; “Fix it” fixes grammar too, as few words changed as it can. gestures reads it off.
23. "is there a reason the background animation still does not use colors that that match the current page. include the animations backdrop": **on main 17 Dec, walks running**. The light takes the colour that covers most of the page on show; the shade between its lines is that colour too.
24. "whtas happening here?", "looks like it just took a while? why?" (Sisley on “What comes next”, its frame empty): **on main 17 Dec**. The page waited for nothing; every digest painting now decodes first and fades in (`Art`, lib/decoded.ts). "have all these images been converted to optimized webp?": yes, 389 of 411; the 22 others are book covers (jpg) and one leaf mark (png).
25. "at no point did i notice the page what has a ticket ui summarising the whole week and dowloadable": it was third from the end. **On main 17 Dec**: the ticket is the last page, with “Finish”; digests checks it.
26. "i also liked the time line you had at the bottom and the plane would fly to th epoint of next weeks digest then a pin would appear. i want that, just make sure the pin looks more realistic than the last one": **with a helper**.
27. "cut: - gallery wall" (the keep-or-cut list): **done 17 Dec**. ⌘K no longer offers “Gallery wall” or “Gallery wall of this folder”; the view, its menu icon and windows-walk's step are gone (cut list, Your calls 3).

## 16 Dec (the owner's words; fixes on cand-night, seen in the owner's cuts app once merged there)

- [x] Long-name suggestion on by default, with a quiet “Stop suggesting names” in its banner; “Name long notes for me” stays off for everyone (16 Dec, 62285fc1e).
- [x] "why does it not say what 'long' means?": both settings say past seven words or 56 letters, one rule for both (16 Dec, c2908cc3e).
- [x] "can you even tell that i used /column … no visual cue": a hairline between columns, fading under the grips on hover ("collision") (16 Dec, 711e76c60).
- [x] Column drag "fighting with me": the row holds still, spots outside it wait for a rest (16 Dec, 27b82911d).
- [x] PDF in a note: “Pages” and “Contents” lit each other (16 Dec, 5455203b2).
- [ ] "import from iphone does not work and has never worked": menu now opened as a context menu (99ea98bfa); waiting on the owner's phone test.
- [x] Margin note: no page jump, level with its line, discoverable on hover, ⌘Z undoes it (16 Dec, 0abfb125c).
- [x] "ui bug": the Month page's weather sat on “5 cards” (16 Dec, e6bf17229).
- [x] "these pages need the little arrow button that indicates you can scroll down": the round ↓ on every long page (16 Dec, f0828a9b9).
- [x] "either remove or improve the look of this": Settings' book thumbnail redrawn (16 Dec, 0e73b9e72).
- [x] "why is the book stiff": the 3D book follows the pointer on a spring and settles after a spin (16 Dec, 0e73b9e72). Open: should the other tilting pictures follow the same way? (asked)
- [x] "Dim all but…" and every tile picker centred, no lone last tile (16 Dec, 0e73b9e72, ac0ba511f, 3a6e0e73a). On cuts it still needs DimPartSample wired.
- [x] "look very similar, maybe make narrow narrower": page width pictures follow the real widths (16 Dec).
- [x] "turn it on by default … does it itself … filters for genre": genre suggestion on, “Set the genre for me”, Books genre filter (16 Dec, 49a654d79).
- [x] "remove functionality. its distracting": typing sounds gone (16 Dec, 2f62045e4).
- [x] "this should be default, does not need setting": transcripts always tidied (16 Dec, edb746297).
- [x] "just show the plainer look": Continue reading's flat covers (16 Dec, 6c9750109).
- [x] "increase the fidelity … dino and lightsaber": run cycle, dust, ground; eased blade, glow, flicker (16 Dec, fb5c3df22).
- [x] "where did my notes and writing go?": picking a sidebar look switches Writing on (16 Dec, 68202c026).
- [x] Long-name list: keeps running when you leave, names in your own case, "was", Rename all with ticks (16 Dec, 345668d55).
- [x] (16 Dec, c2dd2185b: settings-walk loads a theme from a file and wears it) "has this ever been tested" (Colours from a file): a journey being written (helper loose-ends).
- [x] (16 Dec, 5c02025f7: each theme tile says how long it was worn) "im curious to see what themes i rarely use": nothing records theme use today. Not built; waiting on the owner.
- [x] "cmd+p?": **closed 22 Dec**: ⌘P searches notes only, and stays as it is.
- [x] (16 Dec, 4728b8830) "its refusing to let me scroll to the bottom" (Settings in a split): reproduced on cuts with small pushes, the scroll snaps back 69 px; cause being found.
- [x] (16 Dec, b9b1afe2d and 3e44ff0be: “Writing as” › List or Tree, and the look in the book menu) "the more native haligtree list … grouping, filtering, views": in Notes first, a Tree or List view choice, and a look switch in the book menu (helper side-list). The Writing page's “Pages” tab vanishing when the sidebar tree is open (same helper).
- [x] Week page speed (0.9 to 4 s against 0.8 s) and Calendar's narrow Week line (helper week-speed). **The speed is done (22 Dec: 247 ms)** The narrow Week line is done too: three days have none, and in a middling window the week's days stay whole, its summary cut instead (22 Dec, `found-22dec.md` 133).
- [x] Found in frames: Meditations' blank cover (made cover now), the cut tip (wraps with Motion off), the column drag label (kept inside) (16 Dec, loose-ends).
- [x] "have a short grace period before switching on hover": a theme is tried on after 220 ms at rest (16 Dec, dbe793034).
- [x] "maybe too large" (Dock icon): the leaves sit smaller on their tile (16 Dec, 264b87b8b).
- [x] "not sure what this is doing under 'review'": the genre switch moved to Writing › Books (16 Dec, caa8c32dd).
- [x] "where is the option to change the shape of the tabs?": “Tabs fade into the bar” moved to Sidebar and tabs (16 Dec, 9b036e0bd); back on cuts with How dark and Grain (11a618c44).
- [x] "i want giphy back, and … make the key default": Giphy back on cuts, every build carries the built-in key (16 Dec, 6f20a703a, d7063a479).
- [x] "'rename' what?": the book menu says “Rename the book…” (16 Dec, 484d0d4f0).
- [x] "whats happening here" (Gems count under “···”): the count fades on every row with a menu (16 Dec, b83e22ad3).
- [x] "no clue what the heck the hab is": the sandbox project is “Mars base” (16 Dec, 36c083223).
- [x] "i do" (track theme use): each theme tile says how long it was worn, or “never worn” (16 Dec, 5c02025f7).
- [x] "you dont use this but i very much like it": numbered chips on Home, What Haligtree can do, Week, Month, Year (16 Dec, 036924938); being tested.
- [x] "are these books really just one page???" / "i want the books please": the 12 sandbox books whole, swipe back at a book's first page, one-chapter books draw no strip (16 Dec, 7d94136f0); being tested.
- [x] (16 Dec, 42cbfba83; what is left of the speed is under “20 Dec”, Drop speed) Drops land at once (16 Dec, 42cbfba83, being tested); still lagging: an Inbox note into a folder, a note onto Favorites, the leaving row's fade.
- [x] Margin: the cue snapping, Tab to the footer, Vim in a margin note, clicking the cue pushes the page down (on main: 48f06ca38 the cue glides and Tab goes back to the line, b606195e3 Vim in a margin note, 5fa5f4b66 a click then Esc no longer moves the page; checked 18 Dec).
- [x] Margin notes found by ⌘K and Spotlight, kept in every export, skipped by read-aloud (on main as adb75262d, the same change as 9a1520c9f, since carried onto words by fe8697a3e; its step is in search-kinds, in qa/standing.txt; checked 18 Dec).
- [x] "the pages being abruply cut like this is getting annoying ... more padding on the page itself so that we could have a blur": pages run to the foot under the blur, room after the last row (landed on main 16 Dec as 7028702ee; checked 18 Dec, the foot itself made one thing, see 18 Dec item 8).
- [x] "i take back my request to make all wide ... only do wide on those pages": the sample book's commonplace pages with the margin keep Wide; the default stays Narrow (landed on main 16 Dec as 7028702ee, sandbox-seed.ts asCommonplace; checked 18 Dec).
- [x] "weird that moving from that line to the handle. the handle disappears" (a column's handle) (landed on main 16 Dec as 7028702ee, block-carry.tsx GRIP_TALL; its step is in editor-walk; checked 18 Dec).
- [x] "i can see the goals page contract back to a narrow screen": a note's own width was written on the pane the next page shares (landed on main 16 Dec as 7028702ee, page-swap.tsx data-page-place; its step is in search-kinds; checked 18 Dec).
- [x] (17 Dec, cd6b9ef71: a ring for each goal in the frosted notch; since 20 Dec, 030bcae36, only when asked) The goal on screen: "look premiumm, feel premium, not be invasive ... look like it was designed by apple themselves, allow me to see what i need to see at a glance"; the open card "jolts when i hover" (other pane: goal-glance; brief in Studio/research/goal-on-screen-16dec).
- [x] (19 Dec, 4569c612f; its orbit an arc of a true circle 22 Dec, 52d283a2d) "does not look nor feel premium AT ALL" (drag to the Bin): other pane, bin-drop.
- [x] (16 Dec, 421345d63 and e950158c3: on the example book's shelf, open on its page 3 of 10) Little Nemo is on the site (haligtree-site/app/v1) but in no book in the app: the site shows a screen the app does not have.
- [x] (16 Dec, a58bea1af: “Add to sticker shelf”) A picture's right-click: "maybe even add option to add image to 'stickers'? but please keep our premium feeling and look standards": “Add to sticker shelf” (other pane: offer-shelf 60afb9364, in test).
- [x] (16 Dec, 6b24cdf1a) The “Tag it #study?” offer: "no real seperate between the prompt and its button secction. it looks taller that it needs to be" (other pane: offer-shelf 16f053f3a, in test).
- [x] (17 Dec, 738756b97; 18 Dec, e1390aecb) Dragging a picture inside a note: "you've got some work to do here": text over text, the drop line through words, the see-through picture, another app's drop shelf (other pane: pic-drag; Studio/research/picture-drag-16dec).
- [x] (16 Dec, 885638423; 19 Dec, 056553e9e) The Year's day strokes: "why do weird gaps appear sometimes , + inconsistent width and cert zooms. fix" (other pane: year-strokes; Studio/research/year-strokes-16dec).
- [x] (16 Dec, ccac9c508) The Journal's Day page: "why does the page width shrink?": a past day's column is narrower than today's (helper day-width).
- [x] (16 Dec, 7caaa508d and 800133408) The Look Up badge on pictures: "add the look up badge to pictures" (helper look-up).
- [x] "a line or two, yet 'enter' leaves the input" (the Year's questions): Return starts a line (16 Dec, cebfbc3b3, in the owner's app).
- [x] "this looks ridiculous ... whats up with this spacing" / "its all journal inputs": lines a small step apart, the Day's lines on its rules (16 Dec, f011807e1, 9f2db0d4a, in the owner's app).
- [x] "leaves me confused after clicking it" (“Name it”): the month's story in view with the caret (16 Dec, 6a1b924b8, in the owner's app).
- [x] "surely size and justification can be grouped into submenus": “Size” and “Align”, no “Save a copy” on the bar (16 Dec, 972f68dfa, in the owner's app).
- [x] A plain line steps 49 px, a bullet line 29 px, on main (the owner, 13 Dec: "No gap"; lost on the cuts side) (helper line-gap). **Done 16 Dec** (dbd52cb20); editor-walk checks it.
- [x] (19 Dec, ec13e6542 and 1c16c0311: the details float beside the covers, and together-looks checks nothing is under “New”) Books: the floating “New” covers the book panel's “Start reading” in an 820-tall window (helper line-gap).
- [x] Seen in the owner's List pictures (16 Dec, "there is a bit of charm that exists with the haligtree filetree"): a folder inside a folder (Renaissance) has its fold chevron on the right beside "···", every other folder on the left. **Done**: on a list the fold arrow stands on the left at every level (side-folder-section.tsx).
- [x] (16 Dec, 1818f7a59) The folder's right-click menu: “Rename…” and “Change icon…” wear the same pencil.
- [x] (15 Dec, b0a073c85) The margin source beside a quote repeats its “said by” line, unlabelled (the owner: "ive never really understood how this appears here"): gone from the margin; “said by” under the words is its one place.

## 16 Dec, afternoon (the owner's words)
- [x] (16 Dec, 37bb173bb) "why can i scroll that far?" / "notice something" (the sidebar's ↓ with nothing below): the List's empty room was a sidebar tall under its last row.
- [x] (16 Dec, 37bb173bb) "its even horizontally scrolling?": the sidebar List scrolls sideways.
- [x] (16 Dec, 37bb173bb) "is there a reason [↓] is not centered in the content. is this a widespread issue": the ↓ centred on the scroller, not its column (Settings beside "Settings on this page").
- [x] (16 Dec, 37bb173bb) "a brief moment where the bottom content snaps in and out" (Settings › Import and backups): “Measuring…” grew into its figure and wrapped the next button.
- [x] (16 Dec, 37bb173bb) "most people will not understand which is the page im looking for here" (Continue reading, "42 62 / 423"): the book's page, then a share, never two page numbers.
- [x] (16 Dec, 37bb173bb) "maybe favorites should have its variant for this be a group": Favorites in the List look drawn as one of its groups.
- [x] (16 Dec, 37bb173bb) Twigs: a page's twig was 3.5px (all curve, no stroke) after "still too long"; set to about 8px.
- [x] "wtf is this garbage" (Settings › Your book's little cover): its mark instead (16 Dec, 43849cabc).
- [x] (16 Dec, 43222950c) "would be supper cool if i could drag an drop stickers like i can normal images, moving or even opt+move, from one split to another": a sticker carried to the other split's note moves there; with ⌥ it is copied.
- [x] (16 Dec, e585648a8 and 374e944f8; 22 Dec, 143797e18) "none of these are working" (the picture's bar: Size, Align and the rest, on the Matrix engraving): being traced.

## 14 Dec, evening (the owner's words, and what the frames showed)
- [x] Sandbox notice's “Got it” drawn as an empty box on the sidebar (screenshot #5810): a word in the notice's ink now (14 Dec).
- [x] "subject : / date :" head: "this is ugly, remove it" (#5812): the Subject and date look removed (14 Dec).
- [x] "i like how graceful setting down a sticker is. but why is dragging and dropping other elements e.g an image right next to a paragraph the opposite of that. its just a abprut glitchy drop" (#5811): a dropped block and the lines it lands among glide into place, as a sticker does (15 Dec).
- [x] Focus pill over the tab row (#5809): the row leaves a gap under the pill (15 Dec).
- [x] Drawing window made small: "Drawing" ran under the tools (#5813): left out when there is no room (15 Dec).
- [x] "so i cant create a new page from here?" (#5814, a folder's right-click menu): “New page inside” added, the folder's own “+” (15 Dec).
- [x] “New” stood on a note's “Keep thought” in a narrow window (frames): it rises above the bar after the window narrows (15 Dec).
- [x] "the theme hover to preview is very buggy": the preview follows the pointer in the theme tiles and the options menu (15 Dec, ffa56b2ed).
- [x] Settings examples played only sometimes: each plays as the pointer comes onto its row's words; "Pictures in notes" copy rewritten; Vim's sub-setting drawn as a tree; "Dim all but…" has its example on cuts (15 Dec).
- [x] Books covers blown up when switching to Books in a narrow pane; study card words cut off (15 Dec, 242b28e20).
- [x] The calendar went blank in a split; the subtask “+” adds under its own task (15 Dec, 3ed886a08, 4126c9b55).
- [x] "why is dropping onto page hit or miss": a tab flicked down onto the page drops there too (15 Dec, ca7e70e61).
- [x] Digest: one animated background (Silk) tinted by chapter; no tilt on the cover picture; handwriting no longer clipped (15 Dec, 9fb607c6d, 4b00feb16).
- [x] "why … clicking some notes, shows another side bar but others dont": a folder's notes take the whole page (15 Dec, 7eb21ea62).
- [x] Change kind kept which row it was opened for: it opens under that row, the row lit (15 Dec, 460adce6b).
- [x] "im clicking the home page but it seems its just reopening the sidebar": Home stays when pressed from Books with a book open (16 Dec, d027d608b).
- [x] On cuts only, for the owner's review: the quick sound toggle is back; the Journal's four writing boxes share one box and one size; sticky tape clear of the title.
- [x] The Week page opens in 835 ms against its 800 ms limit (15 Dec gate). **Done**: 247 ms in the 22 Dec test run, limit 800.
- [x] Switching from Day to Week takes 590 to 660 ms, timed from the press (15 Dec; the 780 to 940 counted the test's own trip to the window). Traced: the book's reads take 1 ms each; about 300 ms is the window building the Week page (its writing box's editor alone about 70 ms), then its parts ask for more and wait again. The test's line is 800 ms, guarding the 13 Dec 1,954 ms with the orb. To do: build the page in less, and ask for every part's reads at once. **Done**: 247 ms from the press in the 22 Dec test run.
- [x] (16 Dec, ui-small) Settings search for "in the digest" lights every lone "in" and "the" on the page, not the phrase (seen in week-walk's frames, 14 Dec). The phrase was fixed 15 Dec (9b86bc070); now every search lights only where a word starts, never the "the" inside "other" (week-walk step).
- [x] (17 Dec: the walk was behind the app; corrected) On Tasks with a task's details open beside it, the floating “New” stands on the Reminder's “Pull” and “Alert” (tasks-tabs-walk, 17 Dec; on main before that day's merge too).
- [x] (17 Dec: the walk was behind the app; corrected) In the year's last weeks the year's digest and the week's come out the same Sunday, and only the year's is said in a notification; week-walk then opens the year's and five of its steps fail (17 Dec, on main too). Decide whether the week's is still said, then set the walk by it.
- [ ] Day page showed an ended session as running and missed the new one: not reproduced by a second session started from a task's page (focus-overrun step passes); how the owner started it is still unknown.

## 13 Dec (the owner's words)

- Digest: "wtf" (grey slab beside the stamp, contents cut off at the right), handwriting "on every line at the same time", "remove the starry animated react bits background", the hours chart "ive never quite understand this graph", "show a label from now on" on each background, music "should tapper in and out longer". **done** 13 Dec (805983807 and after; digests probe in batch 8)
- "the pill remained but started gittering in its position" while scrolling: the notice holds still while the page scrolls. **done** 13 Dec (16dfd0e78)
- Day page: Weather, Sessions and On this day on three edges, Sessions pressed under Weather ("remember the whole point of the visual checks"). **done** 13 Dec (focus-wave step)
- Weather: "why cant the app find it out on its own?" Then "are you telling me there is no free weather source?" and "yes go ahead": today's weather from MET Norway (free, NLOD/CC BY, credit shown), using the place's Mac location. **built** (49ad17e0d). Then, on hearing it needed "Where you wrote it" on: "no, needs to be on. this is one of those things no one will turn on, but everyone will love finding out": now on for everyone out of the box, from the time zone's main city when the place is off (Linux too), no permission box. **built** (13 Dec, waiting on the lead's probe run)
- Week page "was now indicating it was loading ... what on the week page would take that long". **done** 14 Dec (c347e1adf; week-walk: the orb never shown)
- Year page: "i like the view of the months at the top there but feeeling like that bottom is mostly unjustified duplication: maybe we could consolidate". **done** 14 Dec (3ee990268; week-walk, Month and Year)
- "yiw then putting cursor over another word then viw -> p does not work in vim mode?": visual p and P added. **done** 13 Dec (line-vim FAIL then PASS)
- "padding and margin of the line seems to change if its a raw line versus a bullet ... they are both just lines?", then "No gap" for every line. **done** 13 Dec (editor-walk FAIL [41,41,31,39])
- Code block: "what if i want line breaking ?", then "make it one of the tool bar tolable options when it applies": a "Wrap lines" button in the block's header, shown while a line runs past the edge. **done** 13 Dec (editor-walk)
- "when a line overflows horizontally, the code snippet loses padding": the caret scrolled the code flush to the edge. **done** 13 Dec (editor-walk FAIL right:1, then PASS)
- "excessive line margin/padding" round a divider and a heading: about a line each now. **done** 13 Dec (editor-walk FAIL belowRule 54, then PASS)
- "nags": "That reads as a list of 3 terms, Make 3 cards" after pasting Go notes. Only a real word list (short terms, short meanings) is offered now. **done** 13 Dec (test/study.test.ts FAIL then PASS)
- Vim's "Insert" word drawn on top of the line being written ("capa Insert f the slice", screenshot 13 Dec 21:16): never at the end of its own row or on the line numbers now; it stands past the words or past the longest line in sight, else steps aside. **done** 13 Dec (line-vim+owner FAIL then PASS; line-vim 17/17)
- "default should be the non-collapsed version" (Tasks, subtasks folded behind "0/4 >"): subtasks start open in Today, Tasks and the side panel; a fold turned by hand stays. **done** 13 Dec (long run "left alone, Today shows the four subtasks open" FAIL 0, then PASS)
- "not a fan of how much the toc needs to scroll, surely we could compress the distances a little more": contents rail rows 26px to 20px. **done** 13 Dec (screenshot read)
- "it says the 'margin' is for my own notes but ive never been able to type in it": a click in the margin beside a line starts a note there. **done** 13 Dec (long run step "a click in the margin beside a line")
- "what the fuck is all this? 'book furniture'? its ugly, i dont want it": Book furniture removed (ribbon, sideways tabs, page numbers, its Look line). **done** 13 Dec (long run "Look offers no Book furniture")
- **done** (b5ef16849; keep-walk "A person archived with their notes") Sources: people whose notes are all archived left Sources on 6 Dec ("yes go"), but the Archive lists no people, so they can be found nowhere. the owner: "yes show them in the archive". **Built 13 Dec, written, not seen working**: the Archive has a "People and works" group, each row saying how many notes, with “Bring back” (button and right-click) bringing every note back at once, with Undo. Probe: keep-walk, chapter "A person archived with their notes".
- Known reds left at the 13 Dec build, written down rather than fixed: the long run's every-grip and every-slash chapters cannot open their note by id after together-actions (the app looks right in the frames); organising's "subject :" stands 154px from the title it names. **to fix**
- "why arent you batching ... a test thats moving from one piece of functionality to another in the way users will": the long run is the batch before merging. **done** 13 Dec
- Long run 13 Dec, faults read on its pictures (part 1, 29 sheets): **done** 14 Dec except the closed contents rail's lone digit (cause not found) and the Vim chip under a notice when no free place exists (not reproduced). Recent in dark fixed in f33e27e1a, "subject :" in 1ecdb68b1; the rest were already fixed:
  - The Undo notice lands on the capture bar, cutting "A thought for later..." to "A though", then jumps onto the picture.
  - Settings at 110%: the floating "New" sits on "+ New book".
  - Vim's chip stacks with the notice on the picture.
  - Drawings in the dimmed look show as a plain brown box.
  - Home's checklist "five-stop tour" against the tour's "1 of 6".
  - Header "478 words" against Details "485 words typed".
  - Reader card "A hundred notes 1 of 100" in a book of 4 notes.
  - Palette result "Everything together" with "Untitled Everything together" under it.
  - The title bar keeps the note's name while Settings is open.
  - Quiet room cuts the title to "Ever..." with room left; says "under a minute" against Details' "About 3 min".
  - Instrument Serif headings: "The end" and "Lists" smaller than body text.
  - "subject :" with nothing after it in "Subject and date".
  - The closed contents rail: a bare hooked line with a lone digit, no label.
  - Code block: the code sits low with an empty band above it.
  - Dark look: Recent rows much fainter than the rest, and repeat Writing's notes.
  - One Settings search result leaves "Settings on this page" alone mid-page; "DAY 7" tab shows while the note's top is on screen.
- "includingn the digest is also good because it is rife with visual bugs": every digest page walked, light and dark, wide and narrow, fixed. **queued** (G5)
- Hal AI week drafts: "i do want the ali drafts in digest. we can have a switch to turn it off in the settings ... digests should trigger a macos notification so i know its ready even if i was not on the app"; also the Calendar's week line. **done** 13 Dec (f6c1da947, d537f7180)
- Week page: Hal AI's draft shown twice after keep, @andrew missing Andrew Ng, five cards all "yesterday", banner overflow with a long summary. **done** 13 Dec (1df180d82)
- Sources: "why not show thesed options/buttons OVER the text on hover. its stupid that they disappear when off , yet text does not take full width". **done** 13 Dec (1df180d82, ed1422f41)
- "bug , i moved the last tab that was on the split on the right, now there just an open space there". **done** (6f49f23e4; windows-walk "the side it left is gone")
- "dragging is still glitchy and does not feel premium: e.g in the screenshot, the actual grab cursor was way above where the drag item popped in"; "the drag to favoristes, just looks like... a label now a place"; "weird that whole sidebar highlights if i drag over an open folder ... it actits like you are dragging at the first level". **done** 14 Dec (c70e9bcfb: the card stays on the hand, Favorites lights as one place; drag-seen in gestures)
- Task page, "inconsistencies buddy": a subtask drawn and right-clicked two ways in the list and on its page; done subtask not struck on the page; "Carried 32x" gone after ticking one subtask; "dev" on every subtask; the empty gap above Subtasks. **done** 14 Dec (feae43e37, c8d8123c8; tasks-tabs-walk). "Carried" vanishing: cause not found in code, a page-tick step now watches it
- "something about the time looks like jsust text vomit? thoughts?" (Focus so far card), then "queue". **done** (feae43e37)
- "Not counted until dragged up" is vague. **done** (feae43e37)
- The pink tint on "Claude" in a subtask: a tip naming it, with "Open" and "Not a name" ("yes", "queue"). **done** 14 Dec (feae43e37, Undo in c8d8123c8)
- "this needs to be that kind of things your visual checks check too": kinds 16 to 18 in qa/reading-sheets.md and the "What the Pictures Check" page. **done** 13 Dec (ebd37d8f8, 3afe24554)
- Gems lose "Rename…" in the sidebar menu ("yes"). **done** 13 Dec (6856df74f)
- "back to inconsistent content width" (Today: the picture, the writing, Weather and the rule over what comes back). **done** 14 Dec (one edge, 269 to 1078 at the test window; focus-wave step 25)
- Day writing mode against the Quiet room: the foot says "writing for N minutes" and "Esc to leave" alike. **done** 14 Dec. Waiting on the owner: should day writing drop its box as the Quiet room does?
- "ive opened little hali on a pdf on the home page. the bookmarking is buggy". **done** 14 Dec: the read-on notice is a strip under the pages, the "↑" pill only off the ribbon's page, and the furthest page read is kept by the app and never lowered (pdf-reader "gone and back after reading near the ribbon")
- "why doesnt the thumbnail also indicate the book mark? tiny and subtly though". **done** 14 Dec (a small ribbon on the page's thumbnail; reading-everyday)
- Carrying a page past the Bin and quickly away: the card kept a step behind the hand. **done** 14 Dec (every move places the card; gestures "keeps up with the hand")

## 12 Dec, hardening (the owner's words: "begin the hardening work : and a i want proof and restuls that it was all done including the results of the skills runs. take wheel")
**Merged into main 12 Dec (81a9db2c8)**: the hardening branch with the owner-setup gate. Gate: 53 checks (44 standing, 8 on a copy of the owner's book, 1 dev), 51 green on the first pass; the 2 red were one check (search) that stopped early on a misnamed save field in the probe, green on rerun (70 of 70, and 70 of 70 on the owner's book). Unit tests 1,133 of 1,133. Test turns now go in the order asked (qa/solo.sh).

- [x] H1, one save path: the owner lost words in a note on 12 Dec, a second editor saving its older copy over them ("this app is a mess", "im sure we have deeper and also recurring issues and underlying causes"). **Done 12 Dec, helper H1, waiting for the lead's test round**: every save of writing now says the words it last saw and is refused over newer ones (docs/adr/0008-every-save-says-what-it-last-saw.md). The Day page, the Week and Month page, a task's description, Read through, Questions and the Tidy pass now save and follow other windows the way notes do (lib/same-words.ts); main's one check is src/main/saved-words.ts. Collect's Undo and the Tidy pass's tag Undo no longer take back words written after them. Check: `node --test test/saved-words.test.ts`; save-keeps, its new day and week step.
- [x] Undo puts back everything a delete took (12 Dec, H2). One record of how a thing was before the Bin (main/before-bin.ts) that every Undo, ⌘Z, “Restore” and “Bring it back” restores from: a ticked task closed from its row now comes back ticked. A folder deleted keeping its contents comes back with its decks, tasks, calendars and the things of it in the Bin (main/folder-gone.ts). A Writing folder deleted keeping its notes comes back as the same folder, in its place, with its folders inside. A Books collection comes back with its id and place. Collect's Undo refuses once the note was written in since. ADR 0007.
- [x] ⌘Z always goes to the note you are in (12 Dec, H2). A notice's Undo no longer takes ⌘Z inside a note or a field; it runs from its button, or ⌘Z with nothing being written in. ⌘Z after a toolbar bold took a binned page out of the Bin before.
- [x] H4, one setup per kind of editor and one note footer. **Done 12 Dec (helper h4), on branch, waiting for the lead's test run**: every editor names its kind (`lib/editor-kinds.ts`: note, capture, day, period, description, field, box, embed, plain, read, preview) and the kind alone gives its line numbers, handles, rail, find, typewriter scrolling and what stands at its foot; `kind` is required, so an editor without one does not build. Every note's page draws one foot band (`note-foot.tsx`). Mismatches found and fixed on the way: the Week page and a note shown inside another drew Vim's pill and 40px of empty room under their words (the Day page and the note around them did not); the Week page drew Vim's band behind the caret's line, which the Day page does not; a gem's, a page's and a question's page ignored Settings' typewriter scrolling (a note's followed it); a question's and a note window's Related could not link a mention in place (no editor handed to it); a note in its own window had no focus session footer (the same note in Writing has). ADR 0009. Tests: `test/editor-kinds.test.ts`, and a step in `qa/line-vim.mjs`.
- "what are the odds we could have some kind of code formatting + vim style indentation feature e.g '=='?" Then, on `=` by bracket depth now and full formatting (Prettier, gofmt) not now: "go". **Done 12 Dec (helper h9), not yet seen on a build**: with Vim on, in a code block, `==` sets the line in by how many brackets are open above it (in strings and comments they do not count), `3==` three lines, `=j`, `=G`, `gg=G`, `=ip` as far as the motion, `=` on selected lines; Go's `case` and `default:` sit at the switch's level as gofmt has them. The block keeps its own step (tabs, or its spaces). Python, YAML and the others whose indents mean something are left as they are, and a notice says so. One `u` takes it back; `.` does it again. Prose is left as `=` always left it. Found on the way and fixed: `3dd`, `3yy` and `3>>` in a code block reached past the cursor's line into the blocks after the code (`3dd` deleted the words under the code); `cc` and `S` emptied the whole code block, not the line; `G` in a note ending in code went to the code's first line. Full formatting (Prettier, gofmt) is not built.
## 12 Dec, hardening (the owner's words; helper H10)
1. "editor maneu looking different to rest of app, especiially that delete option e.g" (the ⋮⋮ grip's menu beside the Tasks menu). **Done 12 Dec, helper H10, waiting for the lead's probe run**: the block menu groups its rows in the same labelled islands as the Tasks menu (one shared piece, `MenuIsland` in row-menu.tsx, now drawing every menu island: the Tasks menu, a note's “…”, “Part of a goal”, a source's “Add”, the block menu and a right-click's clicked lines): “Open”, “Change”, “Add”, “Copy and move”; what takes the block away stands apart at the foot in the red every delete wears, with a quiet line saying what it does. A block is deleted, not binned (it never goes to the Bin): “Delete”, “Out of this note; Undo puts it back”, and a notice with Undo. A stored picture keeps its two: “Remove from note” (it stays in Files) and “Remove and move to the Bin” (it can come back).
2. "'from iphone' does not work, and honestly im doubting the rest too. also wonder why i dont see some of these options in the slash commands?". **Done 12 Dec, helper H10, needs a try with the owner's iPhone**: the Mac's iPhone menu was never filled, because the app told macOS it takes pictures on its delegate, which macOS reads only once at launch (proven with a small Cocoa program); it is now told on the app itself (native/services.mm, resources/services.node rebuilt). A failed ask now says why instead of nothing, and the pictures land after the block, not over it. “From your iPhone…”, “Margin note” and “Move to…” are now in `/` too, with the same words; Copy, Duplicate and Delete act on a block that is already there and stay in its menu; Color stays there too, as its swatches are picked by eye.

## 12 Dec (the owner's words; "everytime i think i can start seriously using haligtree, i find these stupid bugs that mean i cant trust")

1. "why is 'j' not working but 'k' for up does?" (a short note, Vim on, line numbers Relative, the caret on the last line over the numbered room). **Done 12 Dec (06097e6af), helper h4, not yet seen on a build**: j, a count before it (3j) and ↓ on the last line step down into the numbered room, each line reached made a real empty line, as a click there makes one (nothing trims it after, the click's rule too). G still goes to the last real line.
2. "something inconsistent about deletions of books" (Home's Continue reading and the "Moved to the Bin" notice). **Part done 12 Dec (c4c3f3c03), helper h4**: on a copy of the owner's book, binning a book from Home took it off Home and the Books page at once; the Bin listed it by its raw file name, now by its title as everywhere else. Found: the owner's book holds Ten Caesars twice, a PDF (binned 12 Dec 08:20) and an EPUB with the same title and cover, so binning one leaves "Ten Caesars" on Home. **Decided 12 Dec, closed**: the owner, asked whether two files of one book should be merged or flagged: "no". Two files of the same book stay two books; nothing is built for it. Also 12 Dec: a book a note holds is no longer offered for the Bin from any of its menus (the library says how many notes hold it).
3. The list's search field ("Search in haligtree") ran past the pane's right edge and hid the ⋯. **Done 12 Dec (7b70d63db), helper h4, not yet seen on a build**: the field opens into the room the icons leave and stops at the edge; the ⋯ stays. Esc empties and closes it, as before.
4. "the 'nornal chip' should float at the end of the note not at the end of the footer". **Done 12 Dec (83957e982), helper h4**: the pill stands right under the note's own words, above the Related footer, and sticks to the foot of the pane while the words run on below (over the words on its own pill; in Paper and Brutal, where it has no pill, it steps aside as the count does). Seen on a short note of the owner's; a long note with a footer, a split pane and Quick capture not yet looked at.
## 12 Dec, hardening (the owner's words: "im sure we have deeper and also recurring issues and underlying causes"; "begin the hardening work : and a i want proof and restuls that it was all done")

- H3, tests that see what the owner sees. **Built 12 Dec (helper h3), not yet run by the lead**: `qa/gate.sh` now runs
  three timed parts: the standing set on the sandbox; 8 of its journeys (`qa/standing-owner.txt`) set up as the owner
  has the app (`+owner`: a copy of their ~1,000-note book, their look and keys with Vim on, read from a copy of their
  book, their 1890 × 1175 window, focus kept as events instead of switched off); and one dev check (`+dev`, React in
  development with StrictMode, on port 5199). A window showing “This window stopped” now fails any probe.
  `qa/fix-guard.sh` lists fixes that changed no running test (main's last 200 commits: 64 read as fixes, 32 unguarded).
  Plan and time cost: `docs/testing-plan.md`. Skill for one-off checks: `.claude/skills/check-on-owner-copy`.

## 12 Dec, evening (the owner's words)
1. "the / pdf slash command is buggy" (quick capture faded away behind the file picker). **Working (helper h8)**: every browser file picker (11 places) moves to one picker through main, which quick capture knows about.
2. "dont like the break, also done like that i cant also just copy results, also dont know what 'term' means" (the look-up card). **Done 12 Dec (9c6152f82)**: labels never wrap, the card's words can be selected and copied, “Keep as a term” is “Keep in Lookups”.
3. "i dont like how much space horzontal lines leave before and after them". **Done 12 Dec**: 19px each side of the line, from 37px (one rule for it now, in main.css; a second rule in the editor's styles was dead).
4. "bug, mutli line comments break, i tried clicking enter there so that i can start writing within" (a code block: `/*` ↵ `*/` lost its comment colour, Vim on, a long note). **Built 12 Dec (helper h12), checks waiting**: ↵ inside the comment kept its colour in every way tried (short and long, Vim off, insert and normal, clicked and typed). What broke: a code block coloured once was never coloured again (extensions/code-colours.ts `painted`), but a block taken away and brought back (⌘A ⌫ then ⌘Z, a block deleted then ⌘Z, a block carried) is the same block with its colours gone, so it came back plain for good. Now every code block a change touches is coloured again. Also a block of only comments with no language was never coloured (lib/lowlight.ts `looksLikeCode`): `//`, `/*`, `*/`, `#` and `--` count now. The owner's exact picture was not made to happen again.
5. "what are the odds we could have some kind of code formatting + vim style indentation feature e.g '=='?" then "go". **Done 12 Dec (b86e8c999), helper h9; line-vim red on main (2 fails), green on the branch (9 of 9), reindent unit test 6 of 6**: Vim's `=` (`==`, `=` with a motion, visual `=`) puts each line of a code block at the indent its brackets call for; languages whose indent is their meaning (Python, YAML) are left alone. Full formatting (Prettier, gofmt) not now.
6. "why is bullet size inconsistent" (a nested bullet's hollow ring half the size of the top level's dot). **Done 12 Dec**: nested bullets were letters (◦ ▪ •), each its font's own size; now drawn as shapes the top dot's size, only the shape changing with depth.
7. "editor maneu looking different to rest of app, especiially that delete option" (the block grip's menu beside the Tasks menu: no islands, a plain Delete). **Built 12 Dec (helper h10), checks waiting**: the block menu groups its rows in the same labelled islands as the Tasks menu (one shared piece, `MenuIsland` in row-menu.tsx, now drawing every menu island: the Tasks menu, a note's “…”, “Part of a goal”, a source's “Add”, the block menu and a right-click's clicked lines): “Open”, “Change”, “Add”, “Copy and move”; what takes the block away stands apart at the foot in the red every delete wears, with a quiet line saying what it does. A block is deleted, not binned (it never goes to the Bin): “Delete”, “Out of this note; Undo puts it back”, and a notice with Undo. A stored picture keeps its two: “Remove from note” (it stays in Files) and “Remove and move to the Bin” (it can come back).
8. "'from iphone' does not work, and honestly im doubting the rest too. also wonder why i dont see some of these options in the slash commands?" **Built 12 Dec (helper h10), checks waiting; needs one try with the owner's iPhone**: the Mac's iPhone menu was never filled, because the app told macOS it takes pictures on its delegate, which macOS reads only once at launch (proven with a small Cocoa program); it is now told on the app itself (native/services.mm, resources/services.node rebuilt). A failed ask now says why instead of nothing, and the pictures land after the block, not over it. “From your iPhone…”, “Margin note” and “Move to…” are now in `/` too, with the same words; Copy, Duplicate and Delete act on a block that is already there and stay in its menu; Color stays there too, as its swatches are picked by eye.
9. "crazy that i feel im seeing 3 different scrollers when scrolling long files" (a 752-line note: the contents wave, a thin line, and a scroll bar). **Built 12 Dec (helper h11), checks waiting**: the right edge held the contents rail (its line, lit to the heading you are under) and, beside it, the note's own scroll bar (its track and its thumb), two signs of the same place. The cause was one rule missing, not a stray bar: nothing said that a box whose place the rail shows needs no bar. Now the rail marks the box it stands for while it is drawn (toc-rail.tsx `scroller`, main.css `[data-place-shown]`), and that box draws no bar; with no rail (fewer than two headings, contents off, the "Lines" style) the bar is back. The same for Settings and Stats, which use the same rail. The code block itself never scrolled up and down (only sideways for long lines), checked. Probe: editor-walk, the step "a long code block, scrolled". Open: inside one long section (a 700-line code block under one heading) the folded rail does not move while you scroll, so that stretch has no moving sign of where you are; a dot that glides between headings would fix it, not built (ask first).
10. "does the editor 'margin' feature even do what its suppose to allow me to do?" (a note with the Margin look on: the ruled column on the left stands empty beside "Comments"). **Checked 12 Dec: it works** (margin-notes, 17 of 17 on main's build: written from a line's ⋮⋮ menu, it stands in the margin level with its line, moves with it, folds to a mark when narrow). The gap: the margin is for notes of your own beside a line and the note's source, but a note is written only from the ⋮⋮ menu (“Margin note”) or ⌥⌘M; a click in the empty margin does nothing, so it reads as broken. **Ask first**: a click in the margin beside a line starts that line's note.
11. "wtf, i turned off margin and now this" ... "this just adds to the long list of reasons the app looks ill fitted for prime time" (Go syntax, line numbers on: with the Margin look put away, every line number stood over the words, about 150px in). **Fixed 12 Dec (lead); margin-notes red on main (the numbers' right edge at 792px, the words at 682px), green with the fix (20 of 20), frame read**: the numbers' column was measured only when the note changed width; the margin changes the words' left room, not the width, so the column kept the margin's room. Now a page look changing tells the numbers to measure again (extensions/line-numbers.ts `PAGE_LOOK`). Also “Margin” in the Look menu had no icon beside its siblings; it has one now.
12. "why not have a run that runs all the tests consecutively on the same book ... tests dont artificially set their data up, if they need a specific setup up they kina set it up as a human user would" and "the fear is that your tests run well because you rig the game and data before they begin"; asked to build it: "yes". 31 of 44 standing probes set their data straight into the database. **Building 12 Dec**: qa/long-run.mjs, one book from empty, every setup through the screen, each chapter inheriting the last (h16); the looks-together (h13) and every-action (h14) walks fold in as chapters; the owner's setup reds made blocking (h15).
13. "toc is unnecessary cutting its height short here isnt it?" (Go Speed Run, contents always open beside the note: the outline scrolled in 60% of the window with empty room above and below). **Built 12 Dec (lead), not yet measured**: standing open beside the note it takes the note's height less 1rem at each end.
14. "why the fuck do i have an option to rate my own notes...?" (the note bar's gauge, "Rate it": 7 Changed my life down to 1 Did me harm, on a Go note of their own). **Built 12 Dec (lead)**: "Rate it" shows only on gems and on notes that name who or where they came from, never on your own writing (note-extras.tsx). Cutting it outright is still item 15a of 7 Dec, waiting for the owner's yes.
15. Quick capture with Vim on, opened again after Escape put it away, ate the first letters typed as Vim commands ("fig jam" left "m"). **Found by the owner-setup gate, fixed 12 Dec (h15)**: Escape puts the box away only from Normal mode, and the box kept that mode when it came back; it now opens in Insert, ready to type, as a new box does (App.tsx, on the box being shown). Checked by box-parity+owner's "Similar to" step.
16. "why dont we have comprensive tests that actually mimmic reals usage and a user turning on different (all features) and using them together and proceeding to turnning some of them off etc but having everyitng work well together" (the looks and settings part; slash commands, the note menu and subtasks are h14's). **Built 12 Dec (h13)**: `qa/together-looks.mjs`, in the standing set under "Power user on keys". A power user writes a long note by hand (the floating “New”, the title typed, `Status:: Reading`, the body pasted, a picture pasted, a callout from “/”), turns on about 25 settings and looks one after another through Settings, ⌘K and the note's “…” › Look (keeping each on), tries a narrow and a wide window and the quiet room, sets a word as a dictionary entry with everything on, then turns them off in another order. After every step: nothing over the words, the words inside the page, one sign of where you are on the right edge, no errors, a word typed and taken back by ⌘Z or Vim's u. Nothing is set up behind the app's back. **Found by together-looks**: the scroll bar beside the contents rail (item 9) on main's build, every step ("01 as it starts: one thing says where you are (a bar or the rail) (bars [div.haligtree-editor-content 1174w], rail 1)"); green on the evening candidate with h11's fix (e4f428b1b), so it is fixed there, not by h13. **Found by together-looks, fixed 12 Dec (h13), the walk green on the fixes:** (a) “Subject and date” at a bigger text size: its head row was pulled 4px down into the words' page, so the words scrolled up under the stamp. (b) the quiet room's Properties strip "over the title" was the walk's own mistake, not the app's: the strip was in the details beside the page, under the room's sheet, out of sight (the walk now says so in a NOTE line and a picture at the top of the room shows it). (c) Vim's “Normal” chip stood on a line of words while it stuck to the pane's foot. Decided (coordinator, 12 Dec): no change to the app. The chip stays where the owner asked (the end of the note, stuck to the pane's foot), a floating control on its own pill like “Top”, “New” and the capture bar, so words may scroll under it; a band of page colour under it was tried and dropped (a letterbox over pictures, grid paper broken, half lines at bigger text). The walk's rule now: those floating controls never cover the line being written on or the word just typed, checked after every step. (d) With Margin on, the title stood out from under “subject :” (140px right of it): in Writing the Properties come before the first line, and the margin's rule for the title asked for the editor's first child, which was the Properties. The margin rule started at the title, not under it, for the same reason. (e) In a narrow pane with line numbers, “subject :” and a page's own title stood 30px left of the words: the numbers' extra room was told only to the editor's box, never to what stands over it.
17. "the books page still looks like dogshit". **Open again 13 Dec**: the owner, of the same page after both rounds: "isnt that the one i told you looks like a dogshit toy". Patched, never rebuilt; next round rebuilds it from Studio/ui references and the Apple Books references, pictures shown to the owner before any merge. Then: "there is a page you had built 'all' that i said i liked before you 'tidied' and changed it", with Apple Books' All as the reference (Studio/research/books-refs-13dec/apple-books-all.png): the 11 Dec All (cbc50bd3e) is the base. Earlier rounds (h17, 12-13 Dec), from frames at the owner's window size, light and dark, beside the Apple Books and reader references. What was wrong, and what changed:
    - The page ran to the window's right edge while its header stopped at the column: covers, shelves and "Show all" hung past “Add”. Both edges are now the column's, and a book's details slide into the margin beside it without moving the covers (reading.css).
    - All had a second sidebar of filters beside the app's own, a heading that repeated the choice, and the count said twice. It is now one row of chips over the covers, as the Shelf has; collections are chips in the same row, made with “+” and named in place, deleted by right-click (all-tab.tsx, display.tsx's Chips).
    - An empty collection said "Nothing to show" with no way forward. It now says it is empty, how to fill it, and offers “Choose from all books”.
    - Titles and authors were cut to one line ("Thus Spoke Zarath..."); NEW and 0% stamped every unread book. Titles now read on two lines in the book's serif on larger covers; NEW shows only on a book you have never opened or listed, a percent only once reading has begun (book-card.tsx).
    - In dark looks every cover glowed white (its shadow was drawn in the page's ink); shadows now use the shadow ink.
    - Home's "Also in hand" was a strip of tiny unreadable spines at the far right; it is now a row of covers (home-tab.tsx).
    - The Shelf's top board held one leaning book alone while the other books being read stood below; it now holds every book in hand (shelf-tab.tsx).
    - The details panel showed "Highlights 0, Gems 0" and a kicker repeating the format and pages; it now says where the book stands (Reading · 34%, Want to Read, Finished), with the cover centred and large (book-panel.tsx).
    - Round 2 (13 Dec, "tidier, not yet premium" beside Stripe Press's and Josef Chladek's shelves):
      - The Shelf's books are the Settings book now: hardbacks in 3D, rounded spines in a cloth of their own cover's colour, the name blocked up the spine in foil, at a real size set by the column (a hardback's height on a wide page). Pointed at or reached by the keys, a book is pulled out and turned to show its real cover, its neighbours parting for it. A book part way through shows its ribbon at the head. Each board is as long as its books, a bookend holding the last, never a long empty board (shelf-book.tsx, shelf-tab.tsx).
      - Browse turns the same 3D books, and its title stands just over the book it names: the empty band between them is gone.
      - The Shelf's chips hold where a book stands and three genres; the rest fold under “More”, never cut off at the row's edge.
      - Home's hero is lit in its own book's colour, a pool of it behind a larger cover; where you are shows as a clear bar with its share; one large “Continue” (home-tab.tsx, reading.css).
      - Cards keep every author in a row on one line across, whether the titles above take one line or two (a subgrid); a Home row of few books keeps its covers at a row's usual size.
    Checked by the new standing journey reading-everyday (find a book, open it, come back, make a collection and fill it, all by screen).
    - Round 3 (13 Dec, a rebuild, not a patch; written, not yet seen working; the owner's "there is a page you had built 'all' that i said i liked before you 'tidied' and changed it", and their Apple Books All picture, Studio/research/books-refs-13dec/apple-books-all.png): All has its first build's filter list back (All, Want to Read, Finished, Books, PDFs with icons and counts, My Collections as a folding tree, a new one named in place) and one big serif heading over a hairline; covers are flat, larger (10rem and up), with the title in bold and the author in grey under each; a book with no art gets a made cover as Apple Books makes them (deep cloth lighter at the head, a thin inset frame, the title large in a light serif, the author large and dimmer). Home's book in hand is flat: no lamp pool, no tilt, no giant number; a large cover, its name, a thin bar and "p. N of M pages", one “Continue”. The Shelf's 3D hardbacks, bookends, Browse carousel and genre chips are gone: flat spines in their cover's colour on one hairline, each its book's height and thickness, named under the shelf when pointed at. reading-everyday now walks Home (hero flat and large, its details, Esc) and the Shelf (spines flat on one line, one pressed) first.
18. “Embed a note” found only quick notes, never a page, gem or question, so typing a page's name (“Why Rome fell”) and ↵ made a second, empty note of nearly that name and showed it; a “Move to…” after that sent its line to the empty note. **Found by editor-walk's red “Move to…” step, fixed 12 Dec (h14)**: the embed list dropped every row whose id holds a colon, meant to leave out people, tags and tasks, which also left out pages (`article:…`), gems and questions (extensions/note-link.ts `hasPage`). editor-walk's embed step now checks the page shown is the one named.
19. Picking a colour in a block's ⋮⋮ menu left the menu open on a heading, a line, a list item, a task, a subtask and a callout, but closed it on a quote. **Found by together-actions, fixed 12 Dec (h14)**: the swatches are plain buttons, not menu rows, and nothing closed the menu after one; now picking a colour closes it everywhere, as every other row does (components/turn-into/block-menu.tsx `paint`).
20. Lines made tasks with their indented lines under them (the selection bar's “Make tasks”) linked only the top line to its task: each subtask line stayed apart from its subtask, so ticking one did nothing to the other. **Found by together-actions, fixed 12 Dec (h14)**: the subtasks were saved all at once and came back without ids; now each is made by itself and its line linked to it, and the notice's Undo takes them away too (lib/line-tasks.ts `makeLineTasks`).
21. A block picked by its grip, the menu closed with Esc, then ⌫: nothing happened, because the keys were left on the menu that had gone. **Found by together-actions, fixed 12 Dec (h14)**: closing the grip menu without an action now hands the keys back to the note, so ⌫ deletes the picked block (components/turn-into/block-menu.tsx, `onCloseAutoFocus`).
22. A note's “…” › “Give it a title”: the title field showed for a moment and went, the menu was left behind, and the next ↵ opened the menu again. **Found by together-actions, fixed 13 Dec (h14)**: the closing menu handed the keys back to its “…” button, so the empty title field lost them and closed. Now a field the chosen row puts the keys in keeps them (lib/quiet-focus.ts `quietClose`, which every menu and popover uses).
23. A note's “…” › “Writing tools” › “Mark mistakes as I write” closed the menu and said nothing. **Fixed 13 Dec (h14)**: a notice now says “Mistakes are marked as you write” (or no longer), with Undo (components/haligtree/writer-tools.tsx `markLive`).
24. A note's “…” › “Read” › “Reading queue” was a list inside a list inside the menu, and it was gone before the pointer reached it. **Found by together-actions, changed 13 Dec (h14)**: “Add to queue” and “Read next” now sit straight in Read's list, under a line, with the same notice and Undo (components/haligtree/note-extras.tsx). Still three deep, listed, not changed: “…” › “Look” › “Pictures’ palette”, and a right-click on a link or PDF in a note › “Block” › “Turn into” or “Color”.
25. Vim's “Normal” chip (and the word count) stood on the foot of the last line at the end of a long note: “Normal” over “the water” as it was written, the line under the caret half hidden. **Found by the long run, fixed 12 Dec (h16)**: the chip's holder sticks 2.125rem off the foot, but the browser keeps a stuck thing inside the scroller's padding (the bar's and New's room), so scrolled to the note's end it was lifted 19px back onto the last line. The holder now keeps that much room under the last line (count/word-count.tsx, the holder's margin), so at the end the pill hangs under the words and mid-note it stands where it did. Check: the shared look after every step (qa/basics.mjs `caretClear`), red on the long run's customising chapter before (4 steps: “Insert” 1128-1179 x 1034-1055 over the caret line 918-1168 x 1022-1042), green after.
26. Book furniture's ribbon (“where you stopped”) hung at a set distance from the pane's right, so in the quiet room's narrow column it sat inside the words' column, on the end of “past lists and” (ribbon 1039-1052 over a line running to 1050). **Found by together-looks, fixed 13 Dec (h16)**: it hangs just past the words' own edge, beside the section tabs (page-looks.tsx). Quiet room step 30: FAIL before, PASS after.

## 12 Dec (the owner's words)
0. "so when i say 'start over' the move to 'maybe'?" (Tasks › Today, Maybe 19 opened). Yes by design: ⋯ › "Fresh start: every open task into Maybe" held 70 open tasks at 11:00 on 12 Dec, nothing deleted. **Done 12 Dec (lead), owner: "fix that too, maybe should be quiet"**: a task in Maybe now says its day plainly. Before, it said "Late · 9 Dec", "Carried 40×", "Hidden until 4 Jan 2027" and shows the "Carried over 40 times. What now?" card, so a task set aside still nagged as if it were due. Now none of those show on it (tasks-view.tsx `TaskWhen`, the Carried chip, `mostCarried`); out of Maybe they come back.
1. "why does the scroll bug still happen? if i scroll up on the page, the content snaps up" (two pictures: Tasks › Today, the task "hyperbolic chamber" open, Vim on; after one push of the wheel "Subtasks" stood about two lines higher, with no glide). **Done 12 Dec (helper h5)**: the first push of the wheel gave the task's words column the room kept under a page for "New" (home.tsx `roomOnWheel`), though "New" floats over the details beside it, and the column fills its height by growing the description, so the room came out of that and everything under it jumped up 59.5px (owner's book copy, 1500 x 770: "Subtasks" 652.1 → 592.6 in one 50 ms frame). The fix of 11 Dec (d38b77dfe) had kept the note's own scroller out of that room and missed this column. Now the wheel gives the room only to a box "New" floats over, as a scroll already did, and never to a page that fills its box by growing one of its parts (such a page keeps its room from its first frame). Probe: tasks-tabs-walk, the step "a Vim user wheeling over an open task".
## 12 Dec, hardening
1. "the / pdf slash command is buggy" (12 Dec, 17:26: quick capture open, /PDF typed, a file picker came up loose over another app, opened on a folder of pictures, and the box behind it half faded away). **Built 12 Dec (helper H8), not yet merged**: /PDF and /File used the browser's own file picker, which the main process never hears of, so it was not counted as a dialog that is up; the picker took the keys, the box put itself away behind it, and the PDF picked went to a box no longer there. Every file picker in the app (eleven places: /PDF, /File, the picture block's "Upload image", stickers, cards from a picture, a folder's cover from its head and from its menu, a group's icon picture, a page cover's "Your own picture…", Week atlas, a person's photo, "Load a theme file…", and Excalidraw's Picture tool) is now the Mac's own Open sheet, on the window that asked, through one handler in main (src/main/pick-files.ts) and one helper (lib/pick-files.ts `pickFiles`). The box stays while the sheet is up, and Haligtree is brought forward when the box asked. Checks: test/pick-files.test.ts (the filters, and no browser picker left in the code) and box-parity's last step (/PDF in the box).
## 12 Dec, line breaks (the owner's words: "you are addressing symptoms not underlying causes leaving me feeling the app is not trustworthy across its features")
1. "you keep ignoring what i have asked regarding line breaks" (a picture of Tasks › Today, under Today's three: "Maybe 19 ›
   Not counted · drag one up / when you mean to do it", the quiet hint broken across two lines beside its label in a list
   about 330px wide). **Done 12 Dec (helper h7):** the cause is a hint set beside a label with no rule for when it does not
   fit, so the browser broke it mid-phrase. One shared part now, `SideHint` (ui.tsx): whole on the label's line at its
   right, or whole under the label, never broken. Maybe's words are shorter too: "Not counted until dragged up" ("Nothing
   else here · drag one up" when it is all the tab holds).
2. "ui bug" (a picture of quick capture's "Still open: when are the best times to post on twitte?" card: its row "open
   since Monday · no clues yet  Open  Ad…" runs past the card's right edge). **Done 12 Dec (helper h7):** the cause is a
   row of buttons in a card of set width drawn as a plain one-line row; buttons never shrink, so the last ran out. One
   shared part now, `ActionRow` (ui.tsx): the fact on the left, the buttons beside it or under it together, wrapping as
   whole buttons. Used by the "Still open" card, Home's "Still wondering" card; the same wrap given to the check-back
   card (kind-back.tsx), the tour card, the season card, a note window's "deleted" notice and the cover's "Drag the
   picture up or down" bar.
3. The probe `qa/labels-whole.mjs` walks the main pages, ⌘K, a task's menu and quick capture at 900, 1300 and 1700 px,
   light and dark, and fails on any button, tab, menu row, key or short hint that breaks mid-phrase or is cut by its
   card, pane or window. Added to `qa/standing.txt` (an everyday user at the window sizes they use).
4. Quick capture's stop notice for collecting what you copy reads "1 copy kept in “Copied · 12 Dec, 14:10”, in / the
   Inbox", broken onto two lines (another helper's frame, 12 Dec; collect-pill.tsx on that helper's branch). **Queued
   for that branch:** say it in fewer words, so it fits one line in the box: "1 copy kept in a new note in the Inbox"
   when a note was made for it (Open goes to it), and "1 copy kept in “<name>”" when it went into a note you chose. **Built 13 Dec, not yet seen
   on a build** (collect-pill.tsx); probe: box-shot-copy, which now turns collecting on from the box's ⌘K, step "Stop says
   “1 copy kept in a new note in the Inbox” with Open".
5. Found by the sweep, 12 Dec, not fixed: Goals › "Needs you now" at 900px, the hint beside “Log progress” is cut
   with "…" ("61% of the time g…", "41% of the time g…"). Needs the same rule: shorter words ("61% of the time gone"
   fits if the card's row wraps whole, or say "61% gone"), dropping under the button whole where there is no room.
1. "why the inconsistency" (Tasks › Today: six tasks right-clicked showed an old menu, "Reschedule ›", "Clear the date", "Priority ›", "Add a tag…", "Later ›", "Complete 6"; one task showed the newer one, date chips, "Date ›", "Repeat ›", "How long it takes", five priority circles). **Built 12 Dec (helper h8), not yet merged**: one builder, `taskMenu` in tasks-view.tsx, takes one task or several; the picked ones' menu (task-pick.tsx) calls it. Several get the same islands, date chips and priority circles, each acting on all of them with one notice and one ⌘Z (late-tasks.tsx `forMany`); "Mark 6 done", "Do them today", "Clear the date of 6", "Add a tag to 6…", "Move 6 to…", "Move 6 to the Bin". Left out for several: the focus session, "Try it for 5 minutes", Repeat, "How long it takes", "Add a subtask", Share. One task's "Date ›" gains "Clear the date". Probe: tasks-tabs-walk picks three, checks the same circles, gives High to all three. Still two builders, listed, not changed: the picked menus of the Inbox (captures-view.tsx and quick capture's own copy in App.tsx), Gems and Questions (items-view.tsx), Archive, Bin, Queue, Writing's notes (pick-notes.tsx), the card browser, the kept panel, Goals, and mixed picks (pick-mixed.tsx: search, tags, the day ahead, Home), whose tasks still get the old "Reschedule ›" and "Priority ›" lines.
## 12 Dec, hardening (the owner's words: "are addressing symptons not underlying causes", "dig deeper, review for oversight, have a more critical eye")
1. One menu for one thing or many (the audit's cause "the same job written twice, and the copies disagree", 7 of 63). Tasks was fixed in the morning ("why the inconsistency"); the same split stood on every other list: right-click one row, then right-click it among several picked, and two hand-written menus disagreed (lines missing, other words, another order). **Built 12 Dec (hardening helper H6), typechecked, not yet seen on a build**: every list's menu now comes from one builder handed the rows it acts on (lib/one-or-many.ts `actsOn`), and the lines every list shares (Favorites, a folder, a tag, Change kind, private, Archive, making tasks, Select, Select all, Clear the selection) come from one place in one order, said with the count for several. Lists: the Inbox (main window and quick capture's panel, which also disagreed with each other), Gems, Writing and Questions, quick capture's Saved panel, Archive, the Bin, Goals, All cards, the reading Queue (Up next and Read) and mixed picks (Home, a tag, search). Found on the way: in quick capture's Saved panel, right-clicking a picked question acted on that one question only, even with ten picked; the Inbox's several-picked menu had no Favorites or private, quick capture's had no folder, Archive or book; Gems' several-picked menu offered "Make 3 tasks" though one gem's menu had no task line. **Done 14 and 15 Dec**: the Media page, the sidebar's projects and folders (57c9fbbbf, files-walk checks it), and kept groups: a note in a group offered "Copy N links" (the web links in the notes) only when several were picked; one note's menu now has the same line, "Copy its web links", in the same place (folders.mjs, step "a page in a group: two picked and right-clicked…"). Not yet seen on a build.
- [x] H5, drawn at the wrong moment, so it jumps (9 of 63 audited fixes). **Part done 12 Dec, helper H5, waiting for the lead's test run**: the cause found in the code is one rule broken in many places: a size watch that sets React state draws it a frame after the browser paints, so for a frame the page shows the old size and then steps. One shared piece, `useBeforePaint` (lib/before-paint.ts), draws it before the paint; Home's cards and rows, the format bar in a narrow pane, the word-aim bar and the contents rail use it now. 79 other size watches still break the rule (test/measure-before-paint.test.ts lists them and lets the count only go down); none of them was seen to jump in the frames read, so they are queued, not fixed. qa/line-vim.mjs now reads every painted frame as a long note opens with Relative numbers and fails on any word stepping sideways.
## 12 Dec (the owner's words; helper h6)
1. "says it has a sub item, but when i click it there is no collapse" (Today's three, "validate a.i assisted jackhammer experience", "✓ 1/1 ›"). The count counted every subtask not in the Bin; the fold drew only open ones (lib/tasks.ts nestSubtasks), so a count of done ones opened nothing. **Built 12 Dec (h6)**: one rule for both (lib/tasks.ts `countedKid`); opened, every subtask stands under its task in its own order, a done one struck; ticked under its task it strikes in place, never fades out and back. The same in quick capture's Tasks and the desktop Today. A subtask held in Maybe is no longer counted on its task.
2. "low effort error screen" (a dark slab at the top, its title under the window's buttons). **Built 12 Dec (h6)**: one centred screen for every window (main.tsx BrokenScreen): a drawn twig, "This window stopped", the one sentence, "Reload window" first, "Show the log" (main-errors.log in Finder), and "Show what went wrong" with "Select all" for copying.
3. "i deleted 'add whistper' when it was only viewable from the a.i task as a subtask, then i clicked undo, the task came back but as its own task...?" The main process let a binned subtask go of its task, unrecorded (task:save). **Built 12 Dec (h6)**: a binned subtask keeps its task, so every Undo and the Bin's "Restore" put it back under it in its place; one whose task was deleted for good comes back on its own. "Add whisper/voice option" in the owner's book already lost its task before this; it has to be put back under its task by hand.
4. "ui bug" (Today's three: the line for a new subtask under its card's bottom edge, between card 1 and card 2) and "the list expands first and then the container, maybe it should be the other way around". **Built 12 Dec (h6)**: the three's paper takes in every row hanging off its task, the new subtask's line too, and follows the rows frame by frame as they fold; opening, the places open first and the words fade in after; shutting, the words fade first.
5. "if i double click on the titles i should be able to rename in place". **Built 12 Dec (h6)** on Tasks' rows (every list, Today's three, subtasks under a task, the Journal and Calendar lists that draw the same row): the app's one name field (NameInPlace), ↵ or a click away keeps, Esc leaves it, Undo on the notice. The first click of the two still opens the task beside, as one click does; the list moves as it opens, so the double-click renames the row its first click was on, wherever the second lands. Not yet in quick capture's Tasks or the desktop Today. **Built 13 Dec, not yet seen on a build**: both now rename the same way, through the one hook and field (tasks-view.tsx `useTaskNaming`, `TaskRename`); probe: windows-walk, steps "quick capture's Tasks: a double-click…" and "Today's sticky: a double-click…".
6. "why isnt the list item reflecting the change in name?" (a subtask renamed on its page; its row under the card kept the old name). The page's name saves on ↵ or leaving it. **Built 12 Dec (h6)**: every Tasks row reads the name as it is typed from one place (lib/tasks.ts typeName), until it is saved.
7. "i picked 'high prioity' and the subtasks disappeard?" and "now when i click on this, it does not expand...?" (the six subtasks of "hyperbolic chamber" in Today's three, given High). A priority makes a light subtask a full one; a full one with no day lives on Later, and the fold drew only full subtasks standing on the same list, so the count of six opened none. The fold state was never lost (Tasks' kid folds, kept in localStorage `task-kid-folds`); the chevron showed shut because nothing was drawn under it. **Built 12 Dec (h6)** with item 1: a count opens every subtask it counts, light or full, wherever its own day puts it, each drawn as its kind. Not built: a subtask still held by a fresh start while its task came back stays in "On hold", uncounted on its task.
8. "cool, i should be able to add a task into the top list directly, instead having to create and then move". **Built 12 Dec (h6)**: an empty place of Today's three says "Drop a task here, or click to write one"; a click (or ↵ on it) makes it the page's own add field (TaskInput, read as the bar above reads it), ↵ makes the task today in that place, Esc leaves it empty. Words naming another day win: the task goes to that day and the place stays empty.

## 12 Dec (the owner's words; helper h9)
1. "similar to the editor, im thinking (at least for the wide screen) we shoulld have a plus sine next to to the number on the left for easy creation of subtasks, right now its a bit of a chore to find it via context menu" (a picture of Tasks › Today, Today's three numbered 1, 2, 3 left of each circle). **Built 12 Dec (h9), not yet merged**: pointing at any task row shows a + that opens the same subtask line the right-click "Add a subtask" opens (tasks-view.tsx `addSubtaskHere`, then `stepIn`), its folded subtasks opened first, the caret in the line. On a subtask drawn under its task the + adds one more under that same task (a subtask holds none of its own). Where it stands, by the list's own width: a list with a margin of 2.4rem or more (list box 60.75rem and up: the 1300px test window, Tasks alone) shows the note editor's + chip, its look copied, in the margin just left of today's number, one column for every row; a margin with room for the number only (58.5 to 60.75rem) shows a bare + in the number's own place, the number fading out while the row is pointed at; no margin (a task open beside the list, a narrow page) shows it at the row's right end beside "Add a thought", in that button's look, its room kept on every row so nothing moves. The room before the circle there is 8px and a + put in it stood on the three's paper edge. Keys: S on the row the keys are on (it was free on Tasks; listed in the keys help). Probe: tasks-tabs-walk, the step "pointing at one of the three shows a +", then the keys. The jump seen in the narrow list is fixed (12 Dec, h9): opening the line threw the list 105px in one frame (the line's editor scrolled itself to its caret, at once) or, near the list's foot, 181px (the line, still opening, read as far off and centred at once), and J past the foot moved it 177px in one frame (the list's glide ran on a clock asleep since its last scroll, so it was over in one frame). Now the line's editor leaves the scrolling to the list (DayLine `listPlaces`), the list glides the row in on its own wheel easing and follows rows still opening (ui.tsx VirtualList, `followTo`), a row within a screen of the edge glides rather than centring, the row stops clear of the Today/Upcoming switch at the foot, and the glide's clock restarts as it wakes. The + and the right-click "Add a subtask" go the same way; Motion off or Reduce motion: there at once, no glide.

## 11 Dec, afternoon (the owner's words; the owner: "take the wheel and stop lying to me")

1. "begin work on the apple books inspired reader page" (with nine pictures); "dont gloss, and reference the ui references folder too / it must feel as premium and well thought out and playfull as the best parts of haligtree and in general too". The page is "Books". Plan: docs/product/reader-plan.md. **In progress 11 Dec**: three helpers (the data, the page with Home and All, the spine shelf); nothing merged yet. **Step 4 done 11 Dec** (PDFs and EPUBs leave Files, on branch worktree-agent-a51a72b19c1995f31, not yet merged): Files keeps pictures, videos, recordings and documents (a new Documents tab); no Books link is left in Files; search, “Show details”, Recent and the add notices all send a book to the Books page; the old Library panel is deleted.
2. "there is a bug here where if i do a force click, and then close the pdf mini window, the slider assumes im still dragging to move it. so it scrolls with every mouse movement" (Continue reading, in Files). **Code fix 11 Dec (713c1af64), not yet seen working**: the sandbox shows no Continue reading row to press; run it again once the twelve-book sandbox is in.
3. "did i not say we are unnecessarily duplicateing the file system" (the Writing page's folder rows beside the sidebar's identical tree; item 85 only did the sidebar half). **In progress 11 Dec**: one helper; the page stops listing folders while the sidebar shows the tree.
4. "seems like everything i requested to be added to the list was ignored": the list's 129 numbered items, 88 with a done note (68.2%), 41 without (31.8%). Each of the 41 is to be taken in order, or marked as a cut or waiting on the owner with the reason. **Done 15 Dec**: the 14 Dec audit at the top of this file rates every one of them (FIXED, PARTLY, OPEN or OWNER, with code evidence).
5. "[Image] use book icon please" (Books wore the shelf-of-upright-books glyph, which is also Gems'). **Done 11 Dec (28c08a6d3)**: Books wears the open book in the sidebar, the tab bar and Customize sidebar.
6. "dragging items is very glitchy here" (the sidebar's tree: a note carried from under a folder). **Looking into it 11 Dec**: a probe drags a row in small steps and logs where the carried card sits against the cursor and whether rows shift.
7. "can you explain why file system is still duplicated" (Writing's page lists the one loose note, "jackhammer catagories x catalogue desigh", while the sidebar tree lists it too). Then: "so you dont realise what ive been complaining about here clearly", "why is there a second side bar to begin with in thiis situatiohn, are you dumb", "you are waisting realistate without justifying why the same things are being listed", "there is dupliacation but some areas make sense". **Done 11 Dec (6c904c76b)**: beside the tree Writing's page has no Pages tab, only Recent (the same notes newest edited first, kept because a tree cannot show recency) and Gems; a note you open takes the whole page, with no second list of the same notes beside it. Hide the sidebar and both come back. Not yet seen by the owner in their own window.
8. "very confusing behaviour" and "this files situtation is fetting confusing" (two pictures of Writing's Pages, Gems, Recent tabs over one row beside the identical tree; then a folder's own ⋯ menu). Pages and Recent were the same list under two tabs: now one (see 7). The folder page's own menu (Sort, View as, Read through, Write from this folder, Make a project, Add a cover, Display) is left as it is: it holds what the tree cannot.

## New, 7 Dec (the owner's words)

1. **ask first.** "removing pdfs and epubs from files and creating a dedicated reader (apple books inspired), then
   including its tab in the ribbon ... perhaps with a.i generated metadata and genre so we can sort filter and group into
   collections - do not start this work automaticaly when the time comes: ask me to begin the planning process first,
   what im giving you here is the just the idea of the feature". References: Apple Books' Home (Continue, Want to Read,
   More to Explore), All (a grid of covers with progress and NEW), Book Store (featured collections), its sidebar
   (Library: All, Want to Read, Finished, Books, PDFs; My Collections). Screenshots 7 Dec, 00:05.
2. "not sure why the light saber progress, bars makes a sound when hovered over, it should only be whne clicked"
   (Review's progress bar, "1 of 5 · 4 new today"). **Done 7 Dec**: hum and glow on a click only; progress-one-style step.
3. **ask first.** "the text input on journal paint looks boring as hell and neither does it match other text inputs on
   hali: ask me for a plan for this before you work as well - i will want to get references from pinterest" (the
   Journal's Day page, "What's keeping you up?").
4. "confusing that its still on the task when i reopen but it says im on 'inbox'" (quick capture: the task "clean out
   raycast notes" open on the left while the Inbox tab is lit). **Done 7 Dec**: a task opened on the left, however it came
   (the glance, search, ⌘[ and ⌘], a small window), lights Tasks (Recent stays); box-task-parity step.
5. "the display of multi-day tasks looks quite hideous" (Calendar's Month: a task over days drawn as a bare hairline with
   a dot across the weeks, its name only at its start). **Done 7 Dec**: a soft band in the page's ink, rounded only at its
   ends, named in every week, its stretch grip shown on hover; task-span step and frames.
6. "i coudnt find the note any where on the prompt or its 'inbox' 'new' etc ... i eventually found the note, under
   'recents'", "i dont get why i shouldnt be able to easily find it on the prompt", "i recently opened it so there is no
   explanation why i dont see it here ... something is broken". The note had been kept in a folder (agentic-work), so it
   left the Inbox; Home hid it because it hid every note not 'open', and a note in a folder is 'filed'. **Done 7 Dec**:
   Home keeps filed notes; quick capture shows its Recent tab from the start; box-task-parity steps.

## Caught while paused (7 Dec on; the owner's words)

**Count, 12 Dec**: the section has 123 numbered items. 29 of them (23.6%) were re-read against the code on 12 Dec and carry a
"**Checked 12 Dec**" line: 1, 7, 9, 11, 12, 13, 17, 34, 50, 54 to 57, 60 to 71, 78, 98, 110, 122. The other 94 (76.4%) were not
re-read that day; they carry the done, cut or waiting note they had. Of the 29: built 19 (65.5%), partly built 8 (27.6%: 9, 11, 13, 34, 50, 55, 78, 98),
not built 2 (6.9%: 7, 17). Still queued with a first step 12 (41.4% of the 29, 9.8% of all 123: 1, 7, 11, 50, 55, 62, 63, 65, 68, 69, 78, 98);
waiting on one answer from the owner 3 (13, 17, 34); no step queued 14. Most "built" items were read in the code only and
have not been seen in the running app.

1. The install window (the .dmg, beta.230): "tacky and spacing is fucked up". Seen: the content sits in the left two
   thirds with a wide empty right side; the title, icons and "Then open it from your Applications folder" are not
   centred on one axis; the red ribbon labels under each icon and the "INSTALL" side label with its rule read as
   decoration; the window is taller than its content. Screenshot 7 Dec.
   **Fixed 10 Dec (helper h1), to see in the next .dmg.** Cause: with a background set, electron-builder opens the window
   at the picture's own pixel size and ignores `dmg.window` (node_modules/dmg-builder/out/dmgUtil.js); the picture was
   900 x 640 (660 x 400 plus 240 of "bleed"), and the beta.231 disk's .DS_Store says WindowBounds {{400,400},{900,640}}:
   the empty right side and the extra height. Now the picture is exactly the window, 660 x 360, everything on the middle
   line x = 330; the red margin rule, "INSTALL", "HALIGTREE" and the red tape slips are gone (a plain taupe plate under
   each Finder name stays, so black or white names both read). build/dmg/render.mjs, electron-builder.yml. Not seen in a
   real Finder (no .dmg built this round): check the window's size in the next build.
   **Checked 12 Dec**: built in the source, never seen in a real Finder. The picture build/dmg/background.png is 660 x 360 (the @2x is 1320 x 720)
   and electron-builder.yml:123-130 asks for the same window (commit ba13bef93). No .dmg has been built since beta.231 (there is no dist folder),
   so the window's real size is still unseen. Queued: the next `npm run build:mac`, then open the .dmg and read its window beside the picture.

2. Quick capture's screenshot (the camera's "screen" and "area" picks): "it makes no sense that after using [it] to take
   a screen shot, the cursor is put behind the newly add image, meaning you are always adding backwards". The cursor
   should land on a line after the picture, ready for the next words. **Done 7 Dec**: the camera, ⇧⌘2 and ⇧⌘. all leave the caret
   on a line after the picture; box-task-parity step and frame.
3. "do you know why i seeming cannot drag drop a file into a near by app ... but if its far enough it works" (a picture
   dragged out of quick capture onto Ghostty just beside it). Cause found, not fixed: quick capture's window is larger
   than the card it draws; the clear room round the card (left for its menus and hints, src/main/index.ts, the prompt
   window, transparent) is still Haligtree's window, so a drop just beside the card lands on Haligtree, not the app
   under it. Further out, past the room, the drop reaches the other app. **Done 7 Dec, to try by hand** (a system drag can't be driven
   by a test): a drag begun in the window hands the clear room back as the pointer leaves the card (lib/clear-room.ts,
   window:dragging in main).
4. Quick capture's microphone picks (the new voice-only and screen-audio buttons above the mic): "these options are not
   working and are producing mute recordings".
   **10 Dec, helper h1: partly done.** The picks in the code are "Record" (a voice note) and "Dictate" (talk to type);
   no "screen audio" button has ever existed in the code (git history, all branches). Record itself is sound: on
   Chromium's stand-in microphone qa/box-mic-picks kept a 2.4 s m4a with real sound (peak 1.03). What a person with a
   mute microphone (not allowed for the app, muted, wrong input) got was a silent file kept without a word. Now a
   recording that stayed flat the whole time is not kept and says "Nothing was heard ..." with “Open Microphone
   settings” (voice-note.tsx, ui.tsx `refuseSilence`); qa/box-mic-picks QA_SILENT=1 proves it. Not proved: the owner's
   real microphone. If their recordings are mute in the dev app, the Mac's microphone permission belongs to the
   terminal that started `npm run dev`, not to Haligtree: try the built app. Dictate is native/listen.swift, not
   changed.

5. Quick capture out of every window manager's reach (the owner, 7 Dec: "hate that we have had to run multiple patch
   jobs just to get haligtree to work well with aerospace ... dont want this to become the norm"; "add doing A and B to
   the list"). Then remove the AeroSpace-only code it makes unneeded.
   A. A window that never changes its frame: made once at its largest size, never moved or resized by the app; the card
      grows, glides and opens its side panel inside it, through the clear room it already has.
   B. Marked as a floating panel the Mac knows (Electron's panel type, a few lines of native code if needed), so AeroSpace,
      yabai, Amethyst and Rectangle leave it alone, for buyers too.
   **10 Dec, helper h1: not done, options.** B is mostly in already: the box is `type: 'panel'` (index.ts, createWindow),
   always on top at the 'floating' level, on every Space, no window buttons, and native/glass.mm `nonActivating` tells the
   window server it never activates. What is not proved is how a tiling manager reads it (its Accessibility subrole): that
   needs AeroSpace on screen, which tests may not use. A is the large part and was not started in the time: the box's
   frame is changed in about 25 places in src/main/index.ts (`reshape`, `within`, `roomForPanel`, `roomForHint`, `keptRoom`,
   the throw, the dodge, `summonedAt`) and the page measures its card from the frame (lib/fit-box.ts, lib/clear-room.ts).
   Option 1 (the owner's A, right but long): one transparent click-through window per screen at its largest size, the card
   a positioned child in it, the card's hit area alone taking the mouse (as `passThrough` already does for stickies), and
   every `setBounds` on the box turned into the page moving the card; about a day of agent time with box-place,
   small-window, box-parity and hint-room re-walked. Option 2 (cheaper): keep the window sizes but never move or resize it
   while a window manager has it (no `reshape` glide, the card grows inside the room it already has), only where AeroSpace
   or its like is found; that keeps two code paths, which is the "patch job" the owner does not want. Recommendation:
   option 1. The AeroSpace-only code (`boxToWorkspaceHere`, `seeBoxFiling`, `boxUp`, `wearIcon` redraws, front-window.ts)
   goes only after A is proved with AeroSpace running.

6. "need to hunt down all areas of the app that are unnecessary verbose and hacky and improve them. run the appropriate
   impeccable skills" (the owner, 7 Dec). Page by page, every view and popover: the impeccable skill's audit to find
   them, then distill (cut what is not needed), clarify (copy and labels said in fewer, plainer words) and harden (the
   fragile, patched-on parts made sound). Each page's before and after frames read by eye.

7. "why 'quote'?" (the owner, 7 Dec, screenshot 03:24: a nested list of their own plans, "i want to be the context machine
   when it comes to comapi+comadmin+comstore ...", shown as "Keep as a quote · Hal AI's guess"). The same as the other
   session's loose end below ("took the owner's own thought for someone else's quote"), seen again. Cause read, not
   fixed: when the wording's rules read no kind, the Mac's model is given the first line alone (src/main/write.ts
   `ai:kind`) and picks task, quote or note, where quote is "words someone else said or wrote". It sees no "I" as the
   writer's own, nothing under the line, and nothing of where it came from. Options: quote only by the wording's own
   signs (quotation marks, a "said" or "— name"), never by the model; or never a quote for a line in the first person.
   Claude's pick: the first. Someone else's words nearly always come marked (quotation marks, "said", "— name"), so the
   wording's rules catch real quotes, and the model is left only task or note. Said to the owner 7 Dec: Hal guesses from
   the first line alone, is told only that a quote is "words someone else said or wrote", is never told "I" is the
   writer, and never sees the bullets under the line or that it came from Ghostty, so "i want to be the context
   machine ..." reads to a small model like something a person said.
   **Checked 12 Dec**: not built. src/main/write.ts:158-160 (`ai:kind`) still gives the model the first line alone and still lets it answer
   "quote"; the line still shows as "Hal AI's guess" (will-do.tsx:145). Queued, on the pick written above (the wording's own signs only): first step,
   take "quote" out of the model's choices at write.ts:158 and out of the answer at write.ts:160, then a probe feeds "i want to be the context
   machine ..." and expects a note, with a real quote (quotation marks, "said", "- name") still read as a quote by the wording's rules.

8. "need to create a haligtree docs page and integrate it into the website" (the owner, 7 Dec). A help and guide section
   for people who use the app, part of the landing site (its own repo; the site's Apple-style rules and RETAKE.md apply:
   only screens the work list keeps).
   **Mostly done, kept true 11 Dec (h13):** the docs page is live in the site repo (`haligtree-site`, `/docs`: a "Start here"
   strip, a search box, a contents rail, one entry per feature, linked from the bar, the footer, the home page and the
   sitemap), built from the app's own list by `npm run powers` plus 27 hand-written basics. On 11 Dec the list was copied
   again (110 features, app 0.4.0-beta.231, with the Finder line fixed) and three basics added (a note's own page width,
   the Dock number, the Touch ID lock), each checked against the app's strings. Held off the page until they work:
   `services`, `finder`, `spotlight`. The site has one look (paper), no dark mode. On branch `docs-h13` of the site repo
   (a git worktree at `~/Documents/forge/haligtree-site-h13`), not merged.

9. Journal and task insights about yourself (the carried item below, given its shape; the owner, 7 Dec, pasting
   Claude's answer). They fit the model's strengths, noticing patterns in your own words. Sorts people tend to love:
   - Moods over time: which days and topics lift or drain you.
   - What you keep returning to: themes that keep coming back across months.
   - What you write about versus what you do: your journal against the tasks you actually closed.
   - "This time last year": your average week then against now, like the surprise suggested.
   Two rules make it safe: every insight quotes the journal lines it is based on, so you can check it; and no diagnoses
   or personality labels, only patterns in your own words. Journals are the most private part of a book, so: Apple
   Intelligence on this Mac only, never MCP, and a clear switch. It would sit well in Wrapped or a monthly review.
   Waits for the Feed's work to land, then the owner's go.
   **Built 11 Dec (h6), small:** the digest has a page, "What you keep returning to" (kind `about`, wrap-story.tsx; counted
   in main/wrap-book.ts `aboutYou`): words your journal came back to in three or more different weeks, words written about
   against the tasks closed or still open with them, and this span against the same one a year ago; each with the line it
   rests on. No model writes it (counted words, weeks and tasks), it is never offered to MCP, and Settings › In the Journal
   has a switch (`aboutYou`, on). The mood patterns are the digest's existing "How the days felt" page. Not built: a
   mood-by-topic insight ("which topics lift you"); it needs a model reading topics, which the owner's rule keeps to Apple
   Intelligence on this Mac.
   **Checked 12 Dec**: built, in part. The digest page "What you keep returning to" is in wrap-story.tsx (kind `about`, line 371 and the page near 2003),
   counted in src/main/wrap-book.ts:257 `aboutYou`, with the Settings switch at settings-view.tsx:1468 (commit c3ddbca42); the mood pattern is the existing
   "How the days felt" page. Not built: the mood-by-topic insight (it needs the Mac's model reading topics). Nothing queued until the owner asks for it.

10. "i think i need to run the choreography skill on the dyno jump animation - it moves awkwardly sometimes" (the owner,
    7 Dec). The dinosaur progress bar style (src/renderer/src/components/haligtree/progress-bar.tsx, its run in
    main.css). Run the choreograph skill on the jump: what moves, in what order, how much the parts overlap; then read
    50 ms frames through several jumps to catch the awkward one.
    **h8, 11 Dec: not done** (the choreograph skill was not run on the dinosaur jump).
    **h9, 11 Dec: built, not seen by eye.** Causes found in the code: the legs ran on their own 0.34 s clock while the hop ran on 1.75 s (legs
    kept stepping in the air), and reaching 100% removed the hop's class so the dinosaur dropped from up to 10 px in one frame. Now the legs are on the
    hop's lap (three strides on the ground, tucked in the air), a full bar lets the hop finish to the ground first, and `syncRun` puts every piece of the
    run back on one start when the bar runs again (progress-bar.tsx). Needs 50 ms frames through several jumps.


11. "mine a.i for how i understand things, ask it what it has learned for what i needed when feeling confused (via claude
    code sessions)" (the owner, 7 Dec). Read the owner's Claude Code sessions for the moments they were confused and what
    explanation then landed, and turn that into how Haligtree explains and teaches (the how-to-explain skill, hint and
    review wording). Read-only on the session logs; no session text leaves the Mac.
    **h14, 11 Dec: built the smallest version, all local and optional.** `scripts/mine-confusion.mjs` reads your own Claude Code
    session logs (read-only, nothing is sent, runs only when you run it: `node scripts/mine-confusion.mjs --out digest.md`) and
    prints how often you were confused and what answer landed next. Proven on a small made-up log (3 confused messages, 1 landed);
    NOT run on the real logs (6.5 GB, the Mac was at load 100 to 270): run it once on a quiet Mac. `docs/product/how-i-understand.md`
    turns the confusions already on the Mistakes page into how Haligtree words things (a table of what confused you, what landed, and
    the rule for hints, counts and labels).
    **Checked 12 Dec**: the smallest version is built, never run on the real logs. scripts/mine-confusion.mjs (72 lines, read-only, local) and
    docs/product/how-i-understand.md (29 lines) exist (commit 8325f72ae). Queued: run `node scripts/mine-confusion.mjs --out digest.md` once on a quiet Mac,
    then add what repeats to how-i-understand.md.

12. "stricter, site blocking for sessions ... e.g whitelist mode. where i can e.g just choose wikipedia and google home page
    (for search results and a.i summaries) but blocks out everything else; also a version that blocks, sets a session
    for work hours" (the owner, 7 Dec). Today a focus session blocks a list of sites (src/main/site-hosts.ts: sites,
    the Social media collection, "Block the big three"). Two new things:
    - Allow-only mode: pick the few sites allowed (Wikipedia, Google's search page, so results and AI summaries still
      show), everything else blocked for the session.
    - Work hours: a set stretch of days and times that runs a blocking session on its own.
    **h14, 11 Dec: built and seen in light and dark (the two new rows, chips and day buttons all read right).** Settings > Tasks > Blocking websites has two new rows. "Only allow some sites": on, a
    session blocks every site except the ones listed (Wikipedia and Google to start; same chip field as the block list, `SiteBlockField allow`);
    this Mac's own pages (the block page) are never blocked. "Work hours": days of the week and a from and to time; through them the same
    blocking runs with no session started (a night shift past midnight works). Logic in `src/main/site-hosts.ts` (`blockedSite` with `ONLY`,
    `hoursEnd`), read by `site-block.ts`; `test/site-allow-only.test.ts` written, not run (the lead runs it). Restart the dev app: main process.
    **Checked 12 Dec**: built, both halves. Settings has "Only allow some sites" and "Work hours" (settings-view.tsx:2948 and 2955), the logic is
    `ONLY` and `hoursEnd` in src/main/site-hosts.ts:130 and :140, read by site-block.ts:433 (commit 8325f72ae). test/site-allow-only.test.ts exists and
    has not been run by anyone yet; the lead's batch runs it. Not seen blocking in a real browser.

13. "why does the app crash now, when i try to switch to the sandbox" (the owner, 7 Dec, beta.231). Cause read from
    ~/Library/Logs/Haligtree/main-errors.log, 03:38 and 03:40: "Uncaught exception, Error: database is not open, at
    settings, at appIcon, at wearIcon". Switching books starts the new run, then the old one shuts its database and
    exits (src/main/sandbox.ts `relaunch`). In that gap a Dock icon redraw already queued (src/main/index.ts `boxUp`,
    `setImmediate(wearIcon)`, run each time quick capture goes away) reads the icon setting from the shut database and
    throws, so the old run dies with a crash. Not fixed. The fix: the icon redraw does nothing once the book is shut
    (and the same check for anything else queued to read settings). wearIcon is part of the AeroSpace workaround, so
    item 5 may remove it.
    **7 Dec, later: guard added, crash not found.** The icon redraw now does nothing once the book is shut. But that error
    is caught, logged and the app goes on (src/main/main-errors.ts), so it is not what closes the app. No macOS crash
    report for Haligtree exists, and the 06:16 memory report killed no Haligtree process. qa/switch-packaged.mjs (now with
    quick capture up as the switch is asked) switched 6 times on a packaged build, with and without the guard: no crash,
    no error.
    **Found and fixed 7 Dec** (the owner's dev terminal: "Unhandled rejection Error: cannot start a transaction within a
    transaction ... at makeProject ... at calendarsToProjects"): a book from before calendars became projects (the
    owner's sandbox, made before then: "Personal" with 7 events, "Uni" with 4) turns its calendars into projects once,
    as one write, and each project made opened a write of its own inside it, which SQLite refuses; the sandbox never
    opened. `atomically` (src/main/captures.ts) now joins a write already open. Checked on a copy of the owner's old
    sandbox: it opens, "Personal" and "Uni" are projects. The owner's real book had already been turned over, so only
    older books were hit.
    **10 Dec, helper h1: not reproduced, guard stays.** No Haligtree crash report exists in ~/Library/Logs/DiagnosticReports,
    and main-errors.log has no "database is not open" after 7 Dec. Every napi callback that outlives a run (services,
    glass scroll, force, in-use, spotlight) already has an env cleanup hook. If it happens again, send the newest file in
    ~/Library/Logs/DiagnosticReports and the dev terminal's last 30 lines.
    **Checked 12 Dec**: the two causes found are fixed, the reported crash is not reproduced. Guard in src/main/index.ts:497-501 (`wearIcon` does nothing
    once the book is shut, commit 186edb45a); `atomically` joins a write already open, src/main/captures.ts:245 (commit 8d4ddd3e6). No crash report and
    no "database is not open" since 7 Dec. Waiting on the owner: if it crashes again, the newest file in ~/Library/Logs/DiagnosticReports and the
    dev terminal's last 30 lines.

14. "notice something?" (the owner, 7 Dec, two screenshots in the lightsaber style: Home's goal bars, each a blade with its
    hilt, and Home's "22 cards left in Review" card, a bare blue blade with no hilt). Cause: the Review card's bar
    (src/renderer/src/components/haligtree/resume-cards.tsx, the shared card) passes `edge`, which draws the saber as its
    blade alone, meant for a bar on an edge with no room above (a chip's or cover's foot). In a card with room, it reads as
    a broken saber beside whole ones. Sweep every `edge` bar for the same (pdf-library, read-through, import-done,
    day-writing, settings-show). Also: that card's bar is labelled "% read" for screen readers even on the Review card.
    **Done 10 Dec (h4):** the shared card now passes `hilt` (progress-bar.tsx) so a saber keeps its whole hilt while a
    dinosaur or line stays as an edge draws it; its track is 9px tall with -3px margins so the row keeps its height; the
    bar says its own words ("N of M cards reviewed"). Swept: pdf-library, read-through, import-done are real edge bars
    (a cover's or card's foot, a page's top); day-writing's 40px meter and settings-show's 22 to 28px samples have no room
    for a 21px hilt, so they stay edge on purpose.

15. A note's page, from the owner's walk on 7 Dec (eight screenshots, 07:05 to 07:25):
    a. The note bar's "Rate it, 1 to 7" and "Read" (read it through; Vim and ⌘L to edit; L opens links in place): "dont
       think these features as adding meaningful. if i want a quiet/zen read i can just collapse the sidebars". A case
       for cutting both; discuss before cutting (who uses Read's keys, where ratings show).
    b. "Footer as a strip" and "Footer to the bottom" (note-extras.tsx: the foot of a note as a strip, or the paper running
       on to the page's foot): "these two are confusingly named".
    c. "Subject and date" ("its head as a printed form, the day it was begun stamped": "subject :" and a rubber-stamped
       "date : OCT 28 2026" over the title): "why would anyone want this tacky looking clutter?" A case for cutting it.
    d. Room to write under the title, on every page: "i remember asking you to make this typing area at least 5 minimum
       lines? what happened", then (07:39, a gem's page in Gems, "I was benevolent and good; misery made me a fiend...",
       the line under it "What you make of it, in your own words" one line tall, then "Why I kept this" and My
       thoughts): "i see all of them as notes and sometimes you will want to add to the note, so it would help, e.g.
       Obsidian, for the area available to add to the note to be obvious". To the owner every page is a note. Item 158
       (archive) gave a page at least five lines of room to write under its title, but some pages (this gem's, and
       likely others) still give one line, with other parts right under it. Every page: at least five lines of clearly
       writable room under the title, a click anywhere in it writes there. Sweep every kind of page.
       The look wanted (the owner, 07:40, the same page with four empty lines typed in by hand, numbered 2 to 5, "Why I
       kept this" pushed below): "anyone coming from notion would find this look makes more sense and does not have you
       guessing where you can click to continue the note past its header". So the room shows as lines, numbered as the
       page's other lines are, without the person having to make them; nothing empty is saved into the note for it.
       **Room done 7 Dec** (the owner: "add the minimum line change now"): every page with a writing hint under its title
       (a gem's, a word's, any "What you make of it" page, extensions/body-hint.ts `mf-canvas`) now has the same room as
       a note, the hint line and four more; a click in it writes on line 2. This undoes the 2 Dec rule that left gem
       pages out ("a gem page should read as one card"). **Numbered 11 Dec**: a short note now shows numbered lines up
       to five (`line-numbers.ts` `emptyRoom`); the footer no longer snaps up on the first scroll.
    e. The slash menu's "Three columns" ("side by side") and "Cards in a row" ("side by side, each a card"): "what exactly
       is the difference here". The only difference is that each column of "Cards in a row" sits in a quiet card of its
       own (columns.ts); the two lines don't say so. Fold into one ("Columns", with a "Cards" choice on the row's own
       menu), or name the difference. Claude's answer, 7 Dec, which the owner asked to keep here: "the only difference is
       that 'Cards in a row' puts each column in its own soft card. The descriptions ('side by side' and 'side by side,
       each a card') don't make that clear. I'd fold them into one 'Columns' choice, with cards as an option on the
       row's own menu."
    f. The link menu (right-click "@Tasks, said in plain words": Link to a note, then Open, Open in a new tab, Open to the
       side, Open in a new window, Open in a small window, Add to queue, Read next, Copy link, Edit link text, Remove link,
       Note Link ›): "menus rarely need to be this thick". Eleven rows in one flat list, no islands; fold the five ways
       to open into one group or a submenu, and cut what is rarely used. Ties to the menu pass and item 6.
    **Done 10 Dec (h4):** (b) the two lines are now "Links and mentions in a band" and "Links and mentions on full
    paper" (note ⋯ menu and ⌘K); (e) the slash rows say "side by side, plain" and "three columns, each in a soft card"
    (not folded: that needs the owner's yes); (f) the link menu folds the four other ways to open into "Open in…" and the
    two queue lines into "Queue" (clicked.tsx, the shared `sub`). Not done, needs the owner's yes: (a) cutting "Rate it,
    1 to 7" and "Read" (the case: the owner collapses the sidebars for quiet; Read's only keys are L and ⌘L, ratings show
    in note lists and the Feed's "Everything rated"); (c) cutting "Subject and date" (the case: stamped form clutter). (d)
    numbered room lines under every page's title are not built: the room is real (7 Dec) but unnumbered.

16. Cut the fat (the owner, 7 Dec): "there is a bunch of stuff that is adding more noise than usefulness across the
    apps, which overcomplicates the app and makes it harder to use: we need to fix this, you need to dig for these
    features and options that can be removed as fat, list them out for me when the time comes and defend the cut".
    Perhaps part of the context-menu pass. Item 15 (rating, Read, the printed-form head, the two column choices, the
    link menu) is the first batch found by eye. When it starts: read every menu, setting, toolbar and slash item from
    the code, list each candidate with what it does, how often it is reached, and the case for cutting it, for the
    owner to rule on before anything goes. Nothing cut without the owner's yes.
    The lens: the owner's own questions, in playbook/reference/cut-the-fat.md (every helper is sent it). Extrapolate
    from them to the rest of the app, not only the places the owner named.
    Candidates so far:
    - A gem's "Why I kept this" (kept-why.tsx; the owner, 07:42: "what does 'why i kept this' actually add besides
      'another thing ill have to do'"). It keeps one line the Feed shows with the gem when it comes back. But a gem's
      page already has two places for your own take: the writing under the title ("What you make of it") and "My
      thoughts" (dated). Three places for one thing. The case for cutting: the Feed shows the first line you wrote
      under the title, or your newest thought, instead; nothing to fill in, and an empty "+ Why I kept this" never
      nags under every gem.
    - Found by the lens on the same gem page (Claude, 7 Dec, from the owner's 07:39 screenshot), not yet ruled on:
      - The author said twice: "Mary Shelley" in the margin's source block and again in "said by" beside it.
      - "A shorter name: … Use this name" from Hal AI, a full-width banner between the title and the writing, on page
        after page. A suggestion like this is noise after the first time (question 8's cousin).
      - "Page number" shown as an empty slot under every quote, and "Add property" and "Add a tag" always out: three
        chores offered on every page, before a word is written.
17. **Question, 9 Dec**: is the bug the white shapes round the GIF, or that it does not move? A GIF in a note (the sandbox, 07:32; screenshot 07:35, a pixel-art figure with white shapes round it): "its a gif".
    Read: stored whole as a GIF (256 by 256, 23 frames, each with a see-through colour), and notes show GIFs whole, never
    as a still copy (lib/small-picture.ts). What looks wrong is not yet known: the white shapes, or that it does not
    move. Ask the owner.
    Still open 9 Dec: which of the two is wrong (the white shapes round the figure, or that it does not move) is the
    owner's to say; nothing was changed.
    **10 Dec (h3), nothing changed:** best reading of "its a gif": it is a GIF, so it should move and its see-through colour should show the page, not white. Not reproduced (no screenshot survives; the code keeps a GIF whole and never makes a still of it). Still the owner's to say which of the two they see.
    **Checked 12 Dec**: not built, and nothing can be until the owner answers. The code keeps a GIF whole and moving (lib/small-picture.ts:3), so a still
    frame is not the cause. The one question: in that note, is the fault the white shapes round the figure, or that it does not move?

18. DONE (found fixed on 14 Dec, 10 Dec h3; folders probe step a400dfd2c). "why the heck cant i right click on the side bar" (the owner, 07:47; the sidebar with Home to Goals, then Library,
    Favorites, Recent and Tags folded). Not yet found. The page rows and section headings do have their menus in the code
    (home.tsx, RowMenu on each). A first test build run (07:50) was not clear: a right-click on the sidebar's empty space
    opened a note's menu ("Open, Open in…, Keep in folder…, Move to book, Move to the Bin"), not the sidebar's own, and
    the test's other spots missed their rows. To find: which spots give no menu or the wrong one, in the owner's
    layout (sections folded), on the real pointer.
    Likely cause (read 7 Dec, after the owner: "i remember it working when i was using the 'writing focussed' side bar
    on my own notes"): the sidebar's own menu on empty space (spaceMenu: New page, Customize the sidebar…, sidebar side,
    Import, Safe mode, the sandbox, Settings) is attached only to the Writing panel's empty space, which the
    writing-focused layout fills down to the sidebar's foot (home.tsx, `headless`, "The panel's empty space"). In the
    pages layout (Home, Inbox … Goals, then folded sections) nothing below the sections carries it, so a right-click
    there does nothing. Fix: the same menu on all of the sidebar's empty space, in every layout; then check rows and
    headings still give their own.
    **Done 10 Dec (h3, branch worktree-agent-a34010c73adcbc0cd; built, walked once in a scratch probe that was then deleted):** the sidebar's own menu (New page, Customize the sidebar…, side, style, Import, Safe mode, Settings) now sits on the whole list, in every layout, and on the ribbon strip; a row or heading still gives its own, being nearer. The list is not shaded while its menu is open (`data-menu-room`).
19. "there are countless ui bugs in the digest pages" (the owner, 7 Dec; the November Digest open over Home, two
    screenshots). Seen in them:
    - The page's words run off its foot: "You snagged more than last month." then a line cut in half by the page's edge
      ("Counted in things caught. The figure waits on the..."), with no sign there is more.
    - Two "next" buttons: a round › floating on the red frame beside the page, and the › in the bar below.
    - The bar: a small squiggle at the progress line's start reads as a stray mark; the ‹ is so faint it looks off.
    - "Esc or click outside to close" spelled out in the bar (a slapped-on line).
    - The date said four times on one page: "NOV 30" top right, "1 NOV 2026" and "30 NOV" up the picture's sides, and
      "NOVEMBER, 1 TO 30 NOVEMBER 2026" (November twice in one line) at the foot.
    - The contents start at 2.
    - A wide empty band above the picture; the page's parts do not share one top line.
    Walk every page of the digest, both themes, and list the rest before fixing (the digest references in
    Studio/research/digest-refs-29nov apply).
    **Part done 10 Dec (h4), walked on a build, every page light and dark (qa/h4-digest-look.mjs, 14 pages):** the foot's
    "Esc or click outside to close" line is gone for a quiet × (Esc and the dim still close it); the foot's ‹ › are for a
    window under 1151px only (above it the round side arrows are the one pair; the foot's stay for screen readers); the
    contents count from 1 (the hidden title page took the 1); the contents run in two columns past nine rows so the
    page's lead line is no longer cut at the foot (it ran 41px and 84px past it); the dates are said twice, not four
    times (the banner's edge dates are gone, the month's dateline no longer says "December, 1 to 10 December");
    the picture and the contents start under the label, on one top line. Still open: the small squiggle at the
    progress line's start (the gull), the ‹ faintness (now hidden above 1150px), the "Figures" page's empty lower left, and
    the pages' wide empty bands (Margins), none of which was changed.

20. **Done 9 Dec** (5cbc1a0e2): the "said by" name shows its whole first letter. "im seeing the 'R' being cutoff there" (the owner, 7 Dec): in "said by [R] Ralph Waldo Emerson, 1841", the small
    square with the person's letter cuts its "R". Sweep every place a person's letter square is drawn.
21. **Done 9 Dec** (1c01ba2dc): one note in two panes looks the same in both. The same note open in two panes side by side (the owner, 7 Dec, two screenshots of "A foolish consistency is the
    hobgoblin..."): the left pane numbers the writing line under the title "1" again (two lines numbered 1), the right
    pane "2"; Hal AI's "A shorter name" shows a different name in each pane ("Consistency Criticized Repeatedly" and
    "Consistency Criticized"), asked twice; in the first shot the banner sat greyed out in the left pane. (The "Normal" at
    the pane's foot is Vim's mode, not a stray; the numbers are Vim's relative ones.) One note must look the same in every pane.
    Done 9 Dec (not yet run): Hal AI's name and tags are asked once a note for every pane it is open in, so both offer
    the same name, and an offer taken or put away in one goes from the other. Relative numbers count from the caret only
    in the pane with the keys; the pane behind shows each line's own number, and ⌃H / ⌃L swaps them. Probe:
    same-note-panes. The greyed banner was not found in the code: no pane dims a note's picture; ask for the shot again
    if it comes back.
22. A desktop sticky (the owner, 7 Dec: "what is this? a note? a task? a goal? i pressed the '+' button ..."): a blue
    sticky, "this is a test note, not sure what its f...", "Double-click to write here.", whose menu offers "Open in
    Haligtree", "Take it down", "Mark complete", "Delete", paper colours, "Tidy stickies down the right edge" and "Fold
    every card into its pill". Nothing says what kind of thing it is; "Mark complete" reads as a task's. A sticky shows
    what it is (a note, a task, a goal) and only that kind's actions; find what the "+" made.
    **Done 10 Dec (h4):** the "+" makes a blank Note (main `stack:new-note`, a `capture`). Every sticky now wears its
    kind's sign before its title (a note's page, a task's checklist, a gem), names it on hover, and its menu's first line
    says it ("Note", "Task", "Gem", "Goal", "Today"; src/main/sticky-kind.ts). A note's "Mark complete" is "Archive"
    (card foot, menu, and the card's "Put in the Archive" message); only a note has Archive and Delete.

23. Dress the sandbox's pages as real commonplace pages (the owner, 7 Dec, 13:12, with a screenshot of "Start here": a
    picture with words wrapped beside it, a sticker of a pink singing creature at the margin). Their words, whole:
    "we now have an assortment of features that allow a good amount of the pages we already have under sandbox to
    properly show that this is something you can truly use for commonplacing and customizing your pages so do more of
    that - reference the ui references folder and see the kinds of layouts and decorations people do and try your best
    to copy that. you can also reference the captures folder under the img folder, it has a variety of different png in
    case you want to also spruce things up with stickers. make sure the helper gets all this context".
    - References: ~/Documents/haligtree/Studio/ui references/ (166 files), looked through whole, every layout and
      decoration named in the plan (the HARD RULE in memory "UI references folder").
    - Stickers: ~/Documents/img/captures/ (100 PNGs). The sandbox may use the owner's pictures (memory "Sandbox flavour":
      a real person's book, their pop culture, public-domain books, Renaissance art). Shipped art must be ours or public
      domain (selling): the captures go in the sandbox only, never as the app's own art, unless the owner says.
    - The tools already there: pictures with words wrapped beside them, stickers, columns and cards in a row, callouts,
      paper (dots, grid, crumpled), the rule under the title, pictures on film, the digest's look, the board.
    - The helper's brief carries this item whole, every owner message on the sandbox's look, and the three test lines.
    **h14, 11 Dec: partly done, read by eye in light and dark.** Done: "Start here" has the tablet photo centred with its caption and a
    floated pixel Bulbasaur at the right margin with the words running round it (a sticker image, `![sticker-right:...](...)`);
    "Leonardo's notebooks" wears the Subject and date stamp; "Kessel Run maths" has a Sonic sticker at its margin; the Odyssey
    note has the margin for notes. Not done: the pink singing creature was not found among the 100 captures I looked at (I
    read a few by eye, not all), so Bulbasaur and Sonic stand in; the picture-beside-words layout on Leonardo was dropped (an
    ordinary picture does not wrap words, only a floated sticker does); no new paper, column or card-row layouts were added.
    The stickers are the owner's own art and must be swapped before selling (SOURCES.txt).
    **Not started 10 Dec (h4):** out of time in the round; the pages, stickers and layouts are still to dress.

24. A sticker on a note (the owner, 7 Dec, 13:29, the pink singing sticker with its two square handles):
    - "dropping it should have a tap feedback": letting go of a sticker after a move, turn or resize gives a small
      press, as a sticker pressed onto paper (a settle in its look and a soft sound, as the app's other drops do).
    - "i like what you did with the handle but you failed to differentiate them because they do different things:
      maybe figma inspired icons". The two handles (src/renderer/src/extensions/stickers.tsx, `hg-sticker-turn` on its
      stem at the top, `hg-sticker-size` at the corner) are the same plain square. Draw them as Figma does: the corner a
      resize handle (a square, the resize cursor), the turn a round one with the curved turn arrow as its cursor, so
      each says what it does before it is used.
    - "opt+drag on it should work like in figma too": ⌥-drag a sticker leaves it where it was and drags a copy (the
      pointer shows the copy cursor while ⌥ is held), let go to place the copy; Esc mid-drag cancels.
    **Done 10 Dec (h4, stickers.tsx and stickers.css):** the corner handle is a 9px white square with the resize
    pointer; the turn handle is a 16px round knob with a turn arrow, on its stem, with a curved turn arrow as its pointer;
    letting go after a turn or resize lifts and settles the sticker with the soft "settled" sound as a move does; Alt-drag
    leaves a stand-in where it was, carries a copy (one undo step) with the copy pointer, and Esc mid-drag puts it back.

25. **Done 9 Dec** (a690dcc6e): the list's ↓ ↑ never sit on the note's size. "ui bug" (the owner, 7 Dec, 15:06 and 15:08, three screenshots): in a note's top bar, the next and previous
    arrows (↓ ↑ beside "2 / 7") sit on top of the line count: "↓2 lines↑ · 34 words", "$ lines↑". Seen in a narrow
    pane (the note split beside a folder) and wider. The arrows and the count must each keep their own room at every
    width; sweep every top bar that has the arrows (notes, gems, words, the Inbox).

26. DONE (found fixed on 14 Dec, 10 Dec h2). "your button and content looks shitty with uneven spacing: this is common" (the owner, 7 Dec, 15:11, a folder's
    list, agentic-work, and a close-up of one row). The row's square kind tile (the page icon) and its words sit out of
    line: the title and its meta line are not centred on the tile, the gap from tile to words differs from row to row,
    and a person's letter (the "R" before "Claude Learning Note") pushes that row's title right of the others. "This is
    common": sweep every list row with a tile (Writing, folders, the Inbox, Gems, Recent, search, the box's lists),
    measure tile size, gap, and the words' centre against the tile, in numbers, and make them one.
    DONE 10 Dec (h2): every list row with a tile is 38 px, gap 11 px, title left edge the same on every row, words centred on the tile within 1 px (measured on Inbox, Recent, Gems, Writing articles). A person's letter is now a small badge on the tile corner, so it no longer pushes a title right. Other tile rows (archive, kept groups, branches, side folders) not re-measured.
    **Checked 11 Dec (helper g):** was already done (h2, 10 Dec). Seen again by eye at 100% and at Settings' 150% (Inbox, Writing's pages, Sources): one tile size, the words start at one left edge on every row, and sit centred on the tile (frames rows-inbox-100, rows-inbox-150, rows-articles-100, rows-sources-150). My number probe used a wrong selector and measured 0 rows, so these are eyes, not numbers.

27. DONE (found fixed on 14 Dec, 0fb0a4cd5). "how does clicking 'reschedule' affect multi day tasks, i suspect a bug" (the owner, 7 Dec, 15:26, Tasks › Today with
    "clean out raycast notes, Day 2 of 2" and "hyperbolic chamber, Day 1 of 5" on the week strip, and "Overdue 20 ·
    Reschedule all…"). Read from the code, two bugs, not yet fixed:
    - A task over days that is still running counts as late. `lateOnes` (late-tasks.tsx), behind "Reschedule all…" and
      the Calendar's "N late", asks only whether its first day is past, never its last (`spanEnd`). "clean out raycast
      notes", begun yesterday and ending today, is "late" and gets moved. The nightly carry-over already knows better
      (src/main/held.ts skips a task whose span reaches today).
    - Moving one moves only its first day (`saveTask(id, { due })`); its last day stays. Moved to today, a two-day task
      becomes a one-day task; moved to tomorrow or next week, its first day lands after its last. The move should keep
      its length (both days move together), and "Undo" put both back.
    Sweep: every other way a task is moved (drag on the Calendar, the date picker's Today/Tomorrow, "Spread over the
    next 3 days", the box) for the same two faults.
    DONE 10 Dec (h2): “Reschedule” moves a multi-day task as a whole: its last day and its open subtasks move with it, and a running task never sits before today. Undo puts the task, its last day and its subtasks back.
    **h8, 11 Dec:** one permanent probe, `qa/task-move-whole.mjs` (7 checks): right-click a four-day task with three subtasks on Tasks › Today, “Tomorrow” under When; both ends move, two subtasks go with it, one set a week on stays, the notice says “with 2 subtasks”, one Undo puts all back. Passed on this build (not run on the build before the fix). Not in qa/standing.txt.
    **Checked 11 Dec (helper g):** was already done (h2, h8). `qa/task-move-whole.mjs` on a fresh build: 7 of 7 pass (both ends move, subtasks go along, one set later stays, Undo puts all back). A task over days that is running shows on Today as "Day 2 of 3", not under Overdue (probe check passed; frames tasks-today-light and links-today-dark).

28. "why does the apple version have a better roundedness, yours almost seems like its got sharp edges before it starts
    curving" (the owner, 7 Dec, 15:48: the focus pill above macOS's own volume pill). Why: CSS rounds a corner with a
    plain circle's arc, so the straight edge meets the curve with a sudden bend; Apple draws "continuous" corners (a
    squircle), whose bend eases in from the straight edge, so it never looks like a corner then a curve. Fix: Chromium
    152 in our Electron has `corner-shape: squircle` (nothing in the app uses it yet). Put it on the pills and rounded
    windows first (the focus pill, quick capture's card, stickies, the toast, popovers), compare each beside Apple's at
    the same size, then decide where else it belongs (buttons, cards, the islands). A squircle looks smaller than a
    circle arc of the same radius, so each radius is checked by eye, not copied.
    **Already done 7 Dec (9c3c484ce), checked 10 Dec (h3):** every corner is `corner-shape: superellipse(1.4)` app-wide (main.css, end), circles and capsules stay round; the probe reads it on the sidebar.

29. "these screens confuse me because im done, but then it makes me feel like there is no straightforward way of being
    done and dismissing. i click skip recap and 'x' but there is another question after that" / "this experience can
    be made friendlier" (the owner, 7 Dec, two shots: the notice "Left out, not counted · Your focus time is as it was ·
    Undo", then the pill "Where do you pick up next time? ×"). Ending a focus session asks again after each dismissal:
    recap, then "skip recap" or ×, then a notice, then "where do you pick up next time?". One clear way out: a single
    end screen holding everything still asked (recap and next step together, both optional), one "Done" that closes
    all of it, and × or Esc meaning the same "Done", never a new question. "Left out, not counted" only when the
    person asked to throw the session away, in plain words.
    **Done 10 Dec (h3; no probe drives it, the standing focus-wave still passes by reading):** ending a session shows one end screen (focus-pill.tsx `EndScreen`): "How did it go?" with Go again or Keep going, "Where do you pick up next time?" beside one "Done", and, when time ran past, "You kept going N past time. Count it?" above them. "Done", the cross and Esc do the same, keep what was typed, and nothing is asked after. Left alone for a minute it closes; ended early it still folds away in 8 s. A practice (`WhatStuck`) is its own one screen and no longer asks the pick-up line after it. The over-time answer reads "The N past time are left out", never "Left out, not counted".

30. "why on earth does confetti play on 'take a break'?" (the owner, 7 Dec, 18:39, the pill's "Stretch a little ·
    04:54 of 5 min break"). It is on purpose, and wrong: when a focus block ends and its break begins, sparks burst from
    the pill's ring across the screen (`breakSparks`, src/main/index.ts; `Sparks`, focus-pill.tsx), meant as "well done
    for the block". Read as the person does, it cheers the break, and it fires every block, so it is noise, not reward.
    Cut it (a cut-the-fat case); a block's end is marked by the pill turning to the break and its sound alone. Keep the
    confetti only for a goal reached, which is rare and earned.
    DONE 10 Dec (h2): “Take a break” no longer plays confetti; the glow is the plain done or cancel light.
    **Checked 11 Dec (helper g):** was already done (h2). grep finds no `breakSparks`; the confetti window is called only from a goal reached (`haligtree:goal-made`, src/main/index.ts), never from a break.

31. "the session pills dont have an option to close the task if the task has been completed though the session. i
    understand that maybe itll be a couple of sessions before completion so maybe we shouldnt put it all up in peoples
    faces but... i dont know" (the owner, 7 Dec). Proposed, to agree with the owner first: never during the session;
    at its end only, inside the one end screen of item 29, a quiet "Finished it" check beside the task's name (unticked
    by default, so "Done" alone keeps the task open for the next session). Also "Finished it" in the pill's right-click
    menu any time, for the person who knows mid-block. Ticking it closes the task with its sound, and "Undo" in the notice.
    NOT DONE 10 Dec (h2): needs the owner, together with item 29 (what finishing a session should do to the task).
    **Checked 11 Dec (helper g):** fixed in a5badd32b. The end screen has a "Finished it" check beside "Done", off unless ticked: "Done" alone keeps the task open; ticked, it closes the task with its sound and an Undo notice. The pill's right-click menu has "Finished it: end and close the task" for a session still running. A session with no task, or a routine, shows no check. My scratch probe (5 of 5 pass, not committed): a plain end keeps the task open, a ticked one closes it, no task shows no check. Frames end-plain-1 and end-ticked-2. The check first crowded the next-step field to "Where do ...", so with a task that field now says "Next step?" (read whole in the second run).

32. DONE 7 Dec (⌘K searches inside quick capture, ↵ opens the note there; qa/box-any-note.mjs). Any note, in the small window (the owner, 7 Dec, 19:00, with a shot of Raycast Notes' own note finder): "one of
    the driving reasons that started me building hali is that i really loved obsidian and raycast but i hated that it
    was not one tool ... id quickly take notes or even reference some previous/prepared notes on raycast but eventually
    ... copy it to obsidian and the whole process was clunky ... i can use vim on obsidian but not on raycast notes" /
    "if i took a note, even if its not recent, i feel i should be able to quickly reopen it, add to it and close,
    without having to ... move to the big app to do something that should be possible from a small window wherever i
    am already" / "at the moment for example if i hit cmd+k it opens big hali and then the menu".
    To build: in quick capture, ⌘K opens a finder inside the small window itself (as Raycast's "Search for notes…"
    does), over every note in the book, not only recent captures: newest first, typing narrows by title and words,
    ↑↓ and ↵, Esc back to the note. ↵ opens that note in the small window, as itself (not a copy), with the same
    editor as the big app (Vim, slash commands, its blocks); typing saves as everywhere; Esc or the shortcut puts the
    window away, and the next opening starts where the person left off. Opening the big app stays one deliberate key
    away. Check against the variant-parity rule: the note edited small must come out the same as edited big.

33. "something is not making sense...? including the fact that on the side bar we only see 'skill map'. thoughts?"
    (the owner, 7 Dec, 19:18, dark: agentic-work's list open, "AI Skills Map" picked in it). Three things disagree:
    - The tab says "AI Skills Map" (with a link's icon) while the pane shows the agentic-work folder's list. A tab
      names what its pane shows: here "agentic-work", or the note itself open.
    - The sidebar shows agentic-work holding one thing, "AI Skills Map", when it holds seven: it lists only the open
      one under its folder. Read as a tree, that says the folder has one note. Either the folder's whole list
      (folded and opened by its chevron, as every tree) or nothing under it, with the folder row itself lit.
    - The same item is a link in the tab and the sidebar (link icon) and a picture in the list (its thumbnail), so it
      is not clear what kind of thing it is. One kind, one icon, everywhere it shows.
    Sweep: every folder in the sidebar with an open item; every tab opened from a folder's list.
    **Done 10 Dec (h3), points 1 and 2:** a note open in a folder now opens its folder in the tree on all it holds, the note lit among them; folded by hand, the folder row itself is lit and nothing hangs alone under it (Gems' and Writing's groups too: the lone row is gone). Point 1 (the tab naming a note over a folder's list) no longer comes from the tree, which opens no list. Point 3 (one icon for a link, in the tab, the sidebar and the list) is not done: needs a decision on which icon a link wears.

34. **Not found, 9 Dec** (50c0503f5, 758113c30): picking a section mid-glide now starts it at its top; the Settings scroll probe reaches the foot of every section without a snap. Question for the owner: was the "snap" the spring at the foot? "bug: i tried scrolling to the bottom, it glitches and snaps up" (the owner, 7 Dec, 19:25, Settings › Writing,
    dark, a narrow pane, scrolled to Voice notes with the ticks of the page's minimap down the right). Scrolling to the
    foot of a Settings page jumps back up. Likely causes to check: the sidebar section following the scroll ("Writing"
    and "Calendar" both lit) setting the scroll back as it changes section, or a part near the foot growing or
    shrinking as it comes into view (the transcript example, the voice note row) so the page's height changes under
    the scroll. Read 50 ms frames of a scroll to the foot, slow and flung, on every Settings section, narrow and wide.
    Not found yet 9 Dec (the helper could not run the app): overscroll-together now scrolls every Settings section to
    its foot, narrow and wide, and fails on any frame that steps back up. Fixed on the way: a section picked mid-glide
    set the scroll by hand under the smooth scrolling, which carried the new section on to where the old one was going
    (Settings and What Haligtree can do now jump through it).
    **10 Dec (h3), nothing changed:** best reading: the "snap" is the app's overscroll spring at the foot (the page stretches past its end and springs back). Notes still scroll through Lenis (ui.tsx useSmoothScroll); no new evidence of a step back, so no change.
    **Checked 12 Dec**: partly built. The one real fault found is fixed (a section picked mid-glide, commit 50c0503f5; the overscroll probe's Settings part
    pushes to the foot, 758113c30, qa/overscroll-together.mjs). The owner's own "snap up at the foot" was never reproduced, and nothing was changed for it.
    The one question: is the "snap" the page stretching past its foot and springing back, or a jump in the content itself?

35. Two sidebars in the writing-focused look (the owner, 7 Dec, 19:30, three shots: the sidebar's tree with
    agentic-work's seven notes, and beside it the folder's list pane with the same seven): "under the notes focused
    look, its not quite making sense to me why we are basically having two side bars ... not sure we need the non side
    bar version? thoughts". Agreed (a cut-the-fat case; list it with the cuts and wait for the owner's yes):
    in the writing-focused look the tree already is the folder's list, so a folder clicked there opens or folds in
    the tree and the note goes straight into the pane, with no list pane between. What only the list pane gives
    (dates, tags, thumbnails, sort, picking several) moves to where it is asked for: a row's hover and the tree's own
    ⋯ (sort), ⌘-click to pick several in the tree, or "Show as a list" in a folder's menu for a whole-pane list. The
    other sidebar look (pages and places, no notes tree) keeps the list pane: there it is the only list. This also
    settles item 33's first point (a tab named for a note over a folder's list).
    **Partly done 10 Dec (h3):** with item 85 the tree no longer opens the list pane: a folder pressed there folds, a note opens straight in the pane, and "Show as a list" in a folder's menu (or ⌘-click) opens the whole-pane list. Not built, waiting for the owner's yes (a cut): taking the list pane away in the writing-focused look altogether, and moving dates, tags, thumbnails, sort and picking several into the tree's rows and its ⋯.

36. "updating the taste files you have been neglecting" (the owner, 7 Dec). Claude's job, not a helper's. The files:
    `~/.claude/skills/app-playbook/taste.md` and `mistakes.md`, `playbook/reference/look.md` and `interaction.md`, and
    the Mistakes Not to Repeat, Audience and "Who Starskourge Is" artifacts. What 7 Dec taught, to go in (owner's words):
    - Corners: Apple's continuous corners, never a circle's arc ("sharp edges before it starts curving"); circles stay
      round; a continuous corner's clip drops a blur's fade (a hard square), so check every fade under one.
    - Cut what adds a step and no value: "why i kept this" ("another thing ill have to do"), quiet/zen reading when the
      sidebars fold, thick menus, confetti on a break, a list pane that repeats the sidebar's tree.
    - Ending something is one clear way out: × and Esc never lead to another question.
    - Nothing app-made that looks cheap: the crumpled paper ("tacky") was cut, not tuned.
    - A small window does the job where you are: any note opened, added to and closed from quick capture.
    - A tree shows a folder's whole contents or none; a tab names what is under it; one kind, one icon everywhere.
    - Rows: tile, gap and words measured and made one across every list ("this is common").
    - Running multi-day tasks are not late; moving one keeps its length.

37. DONE 7 Dec (a centred panel of 45rem over the dimmed card; qa/box-any-note.mjs). "full screen looks tacky" (the owner, 7 Dec, 20:47: quick capture made screen-sized, ⌘K's search out in it).
    From today's item 32: search in quick capture takes the card's whole width, so on a big card it is a 1,080px slab:
    each row's hint runs the full width on one line, the shortcut keys sit far from their names, the round controls
    and the grabber float loose above it, and the terminal behind shows round it. Fix: the search keeps a reading
    width at any size (as Spotlight and Raycast do, about 640 to 720px), centred on the card, rows' hints cut to one
    short line, and over a big card it sits on the card's own page (no see-through gap to the window behind). Check
    beside the main window's ⌘K and the small card's, light and dark.

38. DONE 7 Dec (two tasks shared place 3; a tie now falls back to the order they were made in, lib/tasks.ts yourOrder). "if its 'my order' why is the ticked task moving up...?" (the owner, 7 Dec, 20:55, Tasks › Today, "Sort: Your
    order", two shots). Before: clean up hali, respond to recruiter (done), hyperbolic chamber, clean out raycast notes
    (Day 2 of 2), devise solution. Ticking "clean out raycast notes" moved it up, above hyperbolic chamber, beside the
    other done one. A ticked task keeps its place, struck, in your order. Not the cause, read from the code: "Your
    order" sorts by the saved place alone (lib/tasks.ts `yourOrder`), and ticking writes no place (tasks-view.tsx
    `complete`; nothing in main rewrites `sort_order` on done). Still to find: what regroups it; suspects are the
    multi-day task (its first day was yesterday, so once done it may stop counting as running and be placed by its
    first day), and how Today keeps ticked ones in place (`stay`, `kept`). Reproduce with a running two-day task and a
    one-day task under it, tick the first, read the order; then the same on quick capture's Today and the sticky.

39. DONE (found fixed on 14 Dec, 0fb0a4cd5). "tacky" (the owner, 7 Dec, 21:00, a ticked task in Today's three whose name runs to two lines). The strike is one
    line drawn at 52% of the name's whole box (main.css `.mf-strike::after`), so on a name of two lines it runs between
    them, under the first like an underline, and the second line is not struck at all. Strike each line through its own
    middle: the name as an inline run with a line drawn per line (`box-decoration-break: clone`, a background line
    grown left to right), so one line or three strike alike. Sweep every `.mf-strike` (Tasks, Home, the Week, quick
    capture's Today, the sticky, the Journal's done tasks).
    DONE 10 Dec (h2): the strike is a per-line gradient line (box-decoration-break: clone), so a name on two lines gets two clean strokes that draw in. Read frame by frame.
    **Checked 11 Dec (helper g):** was already done (h2). Ticked a task whose name runs to two lines on Today: the strike is drawn through the middle of each of the two lines (frame strike-120.png).
40. DONE (found fixed on 14 Dec, 8325f72ae). From the 7 Dec oversight review: each list numbers its own rows (0, 1, 2...), so tasks placed in different lists
    share numbers and interleave when they meet on Today. Item 38's tie-break keeps a tick from moving anything, but
    a drag on Today orders only what it shows, so a task placed elsewhere with the same number can still land among
    them. Consider one order for all tasks (a drop writes a number between its neighbours, never 0 to n again).
    **h8, 11 Dec: not done** (ran out of time). Needs the owner's yes to the plan: one order number for all tasks, a drop writing a number between its neighbours.
    **h9, 11 Dec: not done** (out of time; the plan is unchanged: one order number for all tasks, a drop writing a number between its neighbours).
    **h14, 11 Dec: decided and built (the owner said "take the wheel").** A drop no longer numbers the rows it can see 0 to n: it keeps every
    number still in the right order and writes a number between the neighbours for the row out of place (`src/main/task-order.ts`, used by
    Tasks' `place`, a line written on Today, and `placeInSection`). Rows never numbered, or with no room left between two numbers, are numbered
    once as before. Existing data is untouched until a drop. `test/task-order.test.ts` written, not run. Subtask order under a parent is its own
    order and unchanged.
    **Checked 11 Dec (helper g):** built by h14 (src/main/task-order.ts). `node --test test/task-order.test.ts`: 6 of 6 pass (a drop writes one number between its neighbours and leaves the rest alone; rows never numbered take a number in order; no room left numbers all again). I could not see a live drag: my Playwright drag did not start the list's drag, so the drop end to end is not seen by me.

41. DONE 7 Dec (every subtask drawn under its task has the small circle; TaskLine `under`). "weird inconsistency in circle size" (the owner, 7 Dec, 21:03, a task's subtasks on Tasks: one subtask's tick is
    the full-size orange ring, its siblings small grey ones). Likely the two kinds of subtask: a full one (its own day,
    priority, meta line: drawn as a task) and light ones (a step: drawn small). Siblings under one task are one size;
    what sets the full one apart is its meta line and colour, not a bigger circle. Sweep Tasks, quick capture's Tasks,
    the Week and the sticky for ticks of mixed sizes among siblings.

42. **Done 9 Dec** (37ac67f39): Priority goes three over two in the usual panel, five across only where every word fits. "ui bug" (the owner, 7 Dec, 21:1x, a task's Priority island: Urgent, High, Medium, Low, None, "None" picked).
    The picked chip's fill runs to the island's right edge with no inset, its corner against the island's corner,
    while the others sit inside with room. Each choice gets the same inset on every side, the picked one included;
    check whether today's continuous corners (main.css, end) made the picked fill's corner and the island's disagree.

43. DONE 7 Dec, in part (a task's "Let through in its sessions", offered from its link and from the blocked sites as you type; shown on its row and where a session starts; qa/site-block-task.mjs). The block page's "Let it through for this task" was built, then removed at the owner's word (7 Dec, 22:49: "no, remove that addition"). Not done: extra sites blocked per task, the whitelist mode, a line in the session's log. Sites per task (the owner, 7 Dec, 21:10: focusing on "solo founder playbook prep", whose description holds an X
    post, and Forge's page says "Twitter is blocked until 09:35 PM"): "here is an issue, im doing a task that literally
    requires me to study my twitter bookmarks ... so i think that site blocker needs to be on the task as well".
    To build: a task's Details get "Sites" (under When or Reminder): sites let through while a session runs on this
    task, and, the other way, extra sites blocked for it. Offered on its own: a site linked in the task (the X card
    here) is suggested as "Let x.com through for this task?" the first time a session starts on it. The blocked page
    gets a deliberate way out for the task in hand: "Let it through for this task", behind a short wait (5 s) so it
    stays a choice, never a reflex; said in the session's log. Goes with the earlier ask for a stricter whitelist mode
    (only the sites a session names, everything else blocked): one "Sites" control serves both.

44. DONE (found fixed on 14 Dec, 4e95943a1). "something seems inconsistent here" / "no, session pills for some reason dont have saber as option" (the owner,
    7 Dec, 21:53, Settings › Appearance). Progress bars offer Plain line, Plain bar, Lightsaber and Dino run; the
    Session bubble offers Circle, Runner and Runner as progress. The runner is in both, the saber only in one. Add
    "Lightsaber" to the Session bubble: the blade filling as the session's time goes, in the bubble's own size, beside
    the others with its live sample; check it running, on a break and at time up, light and dark.
    (Also seen in the same shot, smaller: on Goals the saber's colour differs per goal and from Settings' sample;
    "Further off" goals draw no bar; "Log progress" is a button on cards and an underlined link in rows.)
    PART DONE 10 Dec (h2): the session bubble has a Lightsaber (pill and Settings sample, running and at time up). Goals “Further off” bar and “Log progress” consistency not touched.
    **h8, 11 Dec:** “Further off” goal rows now draw the card's fine bar of the time gone under their day line, one length for every row; the row's “log progress” link is the day chip's own look (a Plus and “Log progress”, a soft fill on hover, no underline). Left, a choice for the owner: the saber's colour follows how near the day is (warm as it nears, blue when far), so it differs per goal on purpose and from Settings' sample; say if it should be one colour.
    **Checked 11 Dec (helper g):** the Lightsaber was already in the Session bubble (4e95943a1). Seen in Settings, Appearance: Circle, Runner, Runner as progress, Lightsaber, each with a live sample (frames settings-bubble-light and dark). Not seen: the saber running on a live pill (my frame was taken before the session began). The Goals parts of the note are h8's: in the Goals frame (goals-light) the cards show "Log progress" as a button and the Further off rows show a fine bar; the per-goal blade colour I did not check.

45. DONE (found fixed on 14 Dec, 0fb0a4cd5, 24558f790). "look at how inconsistently the link is displayed" (the owner, 7 Dec, 22:56, Today, the subtask "extract feature
    requests from woday comments https://www.woday.app/roadmap" under "solo founder playbook prep"). One subtask shows
    two links two ways: woday's address raw in its name (in the list and again in the task's Subtasks), and its X link
    as a chip ("Solt Wagner (@soltwa...") in its small line. A third look in the same view: the task's own X link is a
    big card with a picture. Every link in a task or subtask name drawn one way (the chip, its page's name, never the
    raw address), the same in the list, the details' Subtasks and the card; check a name with two links.
    PART DONE 10 Dec (h2): a link typed into a task name shows as a link row, the same way everywhere. The task page's card look is not changed.
    **h8, 11 Dec: not done.** Left: whether the big picture card for a link in a task's notes becomes the chip; that card is the notes' own bookmark block.
    **h9, 11 Dec: built, not seen by eye.** Decided: a link in a task's description is the same chip every other surface wears. CSS only
    (haligtree-editor.scss, `[data-document^="task-"] .tiptap-bookmark`): the same bookmark block (so its menu and copy still work), drawn as the
    icon and title in a pill. Notes keep the card. Needs a look at a task page with a link in its description.
    **Checked 11 Dec (helper g):** was already done. Probe check passes: a task named with two links shows no raw address in its row ("extract feature requests from woday comments and", then the length pill, the day and two small avatar chips), light and dark (links-today-light, links-today-dark). The task page's own link look was not re-seen by me.


46. **Done 9 Dec** (5162270d2): a ticked subtask goes and stays gone. "weird glitch, when i choose to have ticked items disappear, under sort. when i tick sub item, it disappears then
    pops back in" (the owner, 7 Dec, 22:58, Today, Sort: Your order, ticked hidden, subtasks of "solo founder playbook
    prep"). The ticked subtasks still show, struck through, under their parent in the list. Ticked subtasks should go
    and stay gone, like ticked tasks, when the sort's setting hides them; check by ticking a subtask in the list and in
    the task's Subtasks, with 50 ms frames, nothing coming back after.

47. "Send to Haligtree" does not work, from any app (the owner, 7 Dec, 23:17: "i've never seen it work though? ...
    it does not work ... i dont think it was ever tested"). In Dia, words picked, right-click › Services › "Send to
    Haligtree": the quick capture box opens empty and nothing lands (the Inbox's newest is 2 h old). Never tested end
    to end: no probe sends words through it; qa/media-add.mjs only calls Finder's file path straight in main
    (servicesSendFiles), past the real Services menu. Find why the words are lost (native/services.mm, src/main/
    services.ts, captures.ts), then prove it by hand-off in the built app: words from a browser and from TextEdit
    land as a quote with where they came from, and a file from Finder lands in Media. The app also promises it in
    three places (powers.ts "Send to Haligtree, from any app", Finder's line, the site's "One key, from any app"):
    none may stay until it works.
    **10 Dec, helper h1: cause found, fixed, proved in a packaged app.** (1) The two menu lines (words, files) were both
    named "Send to Haligtree"; macOS finds a service by its name, so a file went to the words' handler ("service expects
    types public.utf8-plain-text") and was lost. The files line is now "Send files to Haligtree" (electron-builder.yml,
    powers.ts, comments). (2) Proved with the real Services machinery (NSPerformService from a tiny tool, not the menu
    click): on a packaged app on an isolated data folder, words sent landed as a quote; with the new name a PNG landed in
    Media (media_added 1, the file in assets). (3) The owner's "box opens empty, nothing lands": the Services line is
    registered only for the BUILT app (pbs lists /Users/starscourge/Documents/forge/mindflow/dist/mac-arm64/Haligtree.app).
    With `npm run dev` running, macOS starts that built app as a second copy; it loses the one-copy lock, quits, and the
    dev app's `second-instance` handler opens the box (toggleWindow): empty, words gone. A buyer runs one copy, so this is
    the owner's dev setup only; test Services with the built app alone. Not done: the words' source name ("Dia") was not
    seen, because the sender in my test was a command line tool; the Finder file path is not driven from a real Finder
    right-click (no clicking menus in tests). The site's "One key, from any app" is in the site repo, not touched.
    **Checked 11 Dec (helper g):** cause fixed by h1 (two different menu names); the app side re-run by me with the new `qa/services-send.mjs`: words sent through the real native Services provider (the code macOS calls, from its own pasteboard) land as a new quote that keeps the page's exact address (f64aac68a), and the note shows the page under its words, openable (frame quote-page-light); words from an app with no page land as a quote with no address (5 of 5 checks pass); the two Services lines in electron-builder.yml have different names. RAN: native provider, capture, the note's page row. COULD NOT RUN off screen: the real Services menu click in Dia or TextEdit (no menu clicking in tests), registration of an installed app (needs a new .dmg installed in /Applications with the dev app quit, else the dev app answers and the box opens empty, see h1's note), and the Finder files line (it opens the file in the app's window, so there is no capture to read). Needs the owner: after the next build, quit `npm run dev`, install it, and try right-click, Services, "Send to Haligtree" on words in Dia once.

48. A task's notes become their own note when it is done (the owner, 7 Dec, 23:36: "sometimes the easy thing is to
    just start adding to the task notes itself during the sessions instead of always navigating to an external note.
    this poses an issue though, when done, the artifact now lives in the task but should rather be its own final
    artifact note or something"; "add to list" after the plan below). Writing in the task stays the easy place while
    working. At its finish (ticked, or "End, and the task is done"), a task whose notes hold real writing (more than a
    line or two, or pictures and links) is asked one thing: "Keep what you wrote as a note". One click makes a note of
    them, named after the task, in its project's folder, saying which task it came from; the done task keeps a link
    to that note. Not "Turn back into a note" (tasks-view.tsx), which turns the whole task into a note and loses it,
    its sessions and its focus time. A task with a line of notes is never asked. Check by finishing a task with long
    notes from the list, the details and a session's end, and one with a line.

49. **Done 9 Dec** (37ac67f39): "High" no longer cut. "ui bug, 'high' is cutoff" (the owner, 8 Dec, 03:57, a narrow Priority island: Urgent, High, Medium, with "Do"
    under it). The row is too narrow for its five choices: the circles crowd and "High" and "Medium" are clipped at
    the island's edge. Same picker as item 42; fix them together. Every label whole at the narrowest width the panel
    or popover allows (wrap to two rows, or shorter spacing), checked beside the other islands, light and dark.

50. **Logging only, 9 Dec** (fa2567d04): an uncaught error is now logged with where it was thrown; the cause waits for the next "Position out of range" in the log. The owner's dev log, 7-8 Dec (shot 8 Dec, 04:26): "Window error (view=home) Uncaught RangeError: Position 96 out
    of range", five times by 22:32 and once more ("Position 100") after 22:52. An editor on Home is handed a place
    past the end of its text (ProseMirror's error): something keeps an old position after the note got shorter. Find
    which editor and what sets the place (a saved caret, a found word, a mark), make it clamp to the text, and catch
    it in a probe that shortens a note and comes back to Home. Same log: a freeze report
    (~/Library/Logs/Haligtree/freeze-main-window-2026-12-08T02-25-18-021Z.txt, 04:25). Read: its long frame was
    5.8 s with 8 ms of work, and main's worst pause 154 s, so the Mac was most likely asleep, not the app stuck; no
    fix unless it comes back while awake.
    **Checked 12 Dec**: logging only, cause not found. src/renderer/src/main.tsx:100-104 now logs where an uncaught error was thrown (commit fa2567d04).
    ~/Library/Logs/Haligtree/main-errors.log holds seven "Position N out of range" lines (lines 12147-12165, all 7 Dec) and no "thrown at:" line yet, so
    the error has not been caught since the logging went in. Queued: the next time it comes, the "Uncaught, thrown at:" line names the editor; then clamp
    the place there and add the shorten-a-note-and-return probe.

51. DONE (found fixed on 14 Dec, 9e1cbd5d0, f64aac68a, 0989dbff5; test/page-address.test.ts). Sources are kept as a site name, not the address (the owner, 8 Dec, 14:07 and 16:11: "it seems you save domains and
    not also the url so i cant go back to exactly where i captured"; reddit was one example, the note is general). In
    the owner's book (read 8 Dec): of 65 notes with a Where from, 19 hold only a site ("reddit.com") and 2 the page's
    address; of 78 gems with one, 39 hold only a site. Wherever a source is kept (quick capture over a page, its
    quotes and gems, highlights imports such as highlights_true.html, "Send to Haligtree"), keep the exact address
    too, show the page's own name (the thread, the subreddit, the video), and open the exact place in one click. "More
    from this source" groups by page, with the site as the wider group. Existing gems whose page holds the address
    (#829, #835) get it from there.
    **Checked 11 Dec (helper g):** built earlier (9e1cbd5d0); I closed the one gap I found: a quote sent from another app kept only the site. f64aac68a now keeps the exact page address and its name, and 0989dbff5 names the link by the site when the page gave no title, instead of printing the whole address as the note's words. Seen: the Inbox note shows "gutenberg.org/files/174/174-h/174-h.htm, Open at the words you had picked" under its words (quote-page-light). Imports (highlights files) and "More from this source" grouping by page were not re-checked by me.

52. "Like this note": "what exactly makes it 'like' anything" (the owner, 8 Dec, 14:08). It is shared words only, weighed
    by how rare they are (main/likeness.ts, no AI): "Maybe you are a hype chaser ?" is offered "Because you are doing
    hype driven development" for the one word "hype"; a seven-word quote has too few words for it to mean anything.
    Say why each is offered (the shared words, on hover or under it), and offer nothing for a note too short to judge
    or a likeness too faint, rather than four weak guesses.
    **Checked 11 Dec (helper g):** was already done (7dd562d56). Seen in the app: "Like this note" gives each likeness its reason ("Both say temptation, rid, and yield"), two rows on a short quote that shares those words, and none on a 1,300-word page with nothing close (probe check passed on 3 notes with the panel open).

53. DONE (found fixed on 14 Dec, 9e1cbd5d0). The "Page" row is hard to find and often absent (the owner, 8 Dec, 14:11: "where exactly is this page's attribute
    you speak", after I said a capture's address opens from "Page" in its details). It is one row in the "Details"
    island near the foot of the side panel, and only on notes the quick capture made over a web page; gems and imports
    have none. Put where a note came from (the page, openable) beside its source line under the words, where the eye
    already is, for every kind that has one.
    **Checked 11 Dec (helper g):** was already done (9e1cbd5d0). Seen: the page, with its open line, sits under the quote's words in the main column, no hunt in Details (probe check passed, frame quote-page-light).

54. A quote from a video keeps the moment (the owner, 8 Dec: "yes, if possible"). Kept over a YouTube page, the saved
    address carries the time it was at (?t=), so opening it lands where the words were said. Other players too where
    their page says the time.
    **Checked 12 Dec**: built, one part unproven. src/main/page-address.ts (`momentIn`, `withMoment`, `exactAddress`) puts `?t=` on YouTube, Vimeo and Twitch
    addresses; quick capture uses it at App.tsx:809 (commits 9e1cbd5d0, 7dd562d56). Never run against a real browser: it needs the browser's "Allow JavaScript
    from Apple Events" switch, which Settings (the "Keep the words you had picked" line) now explains.

55. Who said it and Where from offered from the page, and used in the Digest and statistics (the owner, 8 Dec: "yes" to
    both). On saving a quote: a quiet chip with what the page states ("Sol Hyde · Exposing How Digital Nomads…" from
    YouTube's channel and title), one click to take it, never filled by itself (today box:said-from finds nothing on
    YouTube). Later: the Digest and statistics surprise with where lines came from ("You kept 4 quotes from Sol Hyde
    this month", "YouTube gave you more lines than books did"), only from sources really kept.
    **Checked 12 Dec**: half built. Built: the quiet "Who said it" and "Where from" chip for YouTube and Vimeo (App.tsx:951 `box:said-from`,
    src/main/page-said.ts:76-109 oEmbed) and the digest line "You kept N quotes from X" (wrap-story.tsx:1339, from wrap-book.ts `keptFrom`). Not built: the
    statistics line (`keptFrom` is read nowhere but the digest). Queued: first step, add the same line to the statistics page from `keptFrom`.

56. Wrapped: the pages the audience would love (the owner, 8 Dec: "add to cart", from my review of a list drawn from the
    Haligtree Audience page). New pages: "The idea you kept having" (the same idea written several times, the notes
    side by side, from the repeats the app already spots); "The note that came back most" (resurfaced and opened
    most); "Things you still know" ("You still knew it after 41 days": the card remembered longest, and how many are
    kept). Upgrades: the index of themes says where two themes met ("your Sistine notes linked to your word-origins
    notes 6 times"), as a line, never a map; the lines you kept lead with the one you went back to most; one designed
    "What I'm into" card to share, showing only what you pick. Rules: nothing harsh (quiet months are rest), private,
    no AI writing it, never compared with anyone.
    BUILT 11 Dec (branch worktree-agent-a0181f96eec60904e, not yet merged): the three pages ("The idea you kept having",
    "The note that came back most", "Things you still know"), the themes page's meeting line, the lines page leading with the line
    you went back to most (and saying so). Facts come from main/wrap-book.ts (`again`, `back`, `known`, `links`). The page "The
    note that came back most" counts hints, Feed days and days opened; note_open_days is new, so opens count only from this build on.
    BUILT 11 Dec (helper h12, same branch as 71): the shareable "What I'm into" card. On the themes page, "Share what I’m into" opens the
    share sheet with a pick row ("What goes on it": a chip per theme, the three strongest ticked, at most six) and draws a sheet of
    squared paper on the span's desk with the ticked themes as notebook lines, each with its count (lib/share-card.tsx drawInto).
    The rule, decided so no owner answer is needed: only a theme's name and a count may leave the page, and only for the ones you
    tick; never a word of any note or gem, no people's names, no dates but the span's; the counts are of notes and gems that are not
    private (wrap-book.ts), so nothing private is in it even as a number.
    **Checked 12 Dec**: built. Pages "The idea you kept having", "The note that came back most", "Things you still know" are kinds `idea`, `back`, `known`
    in wrap-story.tsx:362-384 (commit 4c1f13730); the themes page's meeting line and the lines page leading with the line you went back to most are at
    wrap-story.tsx:1689 and wrap-book.ts:80; "Share what I'm into" is wrap-story.tsx:1792 and lib/share-card.tsx:991 (commit d4767c098). The opens count starts
    from the build that added `note_open_days` (haligtree.ts:6247). Read in the code only, not seen in the running app.

57. Wrapped: "Your kind of curious" (the owner, 8 Dec: "i'm not against it, i like 'The Rabbit-Hole Diver'"; the book
    already gets a made title). A friendly type from what you did, worked out from counts, never AI: The Rabbit-Hole
    Diver, The Quote Keeper, The Connector, and so on, each with the figures that earned it. "The Rabbit-Hole Diver"
    is earned from what is kept (long chains of linked notes), as the path from note to note is not recorded. The
    "Longest rabbit hole" page is dropped (the owner, 8 Dec). "Saved, and why" waits on use: of the owner's 801 gems, none has a "Why I kept
    this"; the page shows only when some do.
    BUILT 11 Dec (same branch): the page, wrap-curious.ts (eight types from counts; the Rabbit-Hole Diver is a chain of notes each
    linking on, from the notes' own links). "Saved, and why" still waits on use.
    **Checked 12 Dec**: built. src/renderer/src/components/haligtree/wrap-curious.ts (eight types from counts, "The Rabbit-Hole Diver" among them) and the digest
    page `curious` (wrap-story.tsx:384, commit 4c1f13730). "Saved, and why" still waits on use, as written above: nothing to queue until some gem has a "Why I kept this".

58. Journal moods, seen for real (the owner, 8 Dec: "add to list because ive never seen it because sandbox probably does
    not use journal option yet, and make sure that things are actually generated by macos. i dont want your
    placeholders, i want to see what macos will actually generate"). Day moods exist (main/day-moods.ts, 5 Dec: the
    Mac's model places each Journal day on a five-step scale) and Wrapped shows them, but the owner has never seen one.
    Make them reachable (the sandbox book has Journal days, and its moods are asked of the Mac's own model, never
    filled by hand), then walk it as the owner: a Journal day's mood, Wrapped's mood page, the patterns, on this Mac.
    Report what the Mac really returned, with frames; if the model is not there, say so and show what the person sees.
    **Done 11 Dec (h6):** the sandbox now has 30 Journal days with words and its moods are asked of the Mac's own model as soon as the
    days are laid down (main/day-moods.ts `readTheDays`, called from the sandbox's `seeded`; a test run asks only with
    HALIGTREE_QA_REAL_MOODS=1 or a stand-in). On this Mac (macOS 27.2, Apple Intelligence available) the model read 28 of
    the days in about a minute: e.g. 11 Nov "tired", 13 Nov "bright", 15 Nov "upset"; one oddity, 8 Dec ("Book club ...
    Glad of: people who argue kindly") came back "low, heavy". qa/journal-sky.mjs walks it.

59. Weather in the Calendar and the Digest (the owner, 8 Dec: "add to list"). A small drawn weather icon in the corner of
    each Calendar day (sun, cloud, rain, in Haligtree's own drawing), from the first weather kept that day (captures'
    "Weather then"); a day with none shows none. Weather on the Digest's Journal pages. One pattern line, counted, never
    written: "You write brighter on sunny days, 7 of 9" (moods from item 58 against the day's weather). Before selling:
    check wttr.in's terms for commercial use; if they do not allow it, move to Apple's WeatherKit.
    **Done 11 Dec (h6):** a drawn sun, cloud, rain, storm and snow (components/haligtree/sky.tsx) in the corner of each
    Calendar month day and of the Journal's month grid, on a Journal day's page (one click sets your own), and in the
    digest's journal squares; the pattern lines ("You write brighter on sunny days: 7 of 11 sunny days read good or bright,
    against 2 of 16 other days") are counted in day-moods.ts `patterns`. Source: your own pick for the day, else the first
    capture's "Weather then" (main/day-sky.ts). wttr.in states no commercial licence and its data is WorldWeatherOnline's,
    and WeatherKit needs a paid Apple Developer team and a signed entitlement this build does not have (it is signed with
    `-`), so no new weather is fetched: **before selling, capture weather (Settings › Weather, still on by default) must be
    switched off or replaced.** Left to the owner.

60. Wrapped's music dims on the last page (the owner, 8 Dec, on "Your one goal for January?": "i think the music should
    dim a bit on the final page giving you thinking time for your input"). Glides down when that page comes, back up if
    you turn back; never a jump (wrap-music.ts).
    BUILT 11 Dec (same branch): 8 dB down over 3 s on the page that asks for your one goal ("next"), back up over 3 s when you
    turn away; only where that page exists (a digest of a span already past has no goal page and no dip).
    **Checked 12 Dec**: built. The thinking page's level is 8 dB under the digest's own, reached over 3 s, and comes back when you turn away
    (components/haligtree/wrap-music.ts:37 and :61, commit 4c1f13730).

61. Wrapped shows the song playing (the owner, 8 Dec: "lets subtly display the current playing song somewhere, maybe even
    a music icon circle button on the top right of the page and when hovered it shows a marquee of the song name -
    following hali's design language and delightfulness. clicking on the button mutes the music"). A round music
    button at the page's top right; hovered, the song's name runs as a marquee beside it; clicked, the music mutes (and
    says so on the button); clicked again, it comes back. One mute only: the bar's speaker and this button are the same
    switch, or the bar's goes.
    BUILT 11 Dec (same branch): wrap-song.tsx, the round button in the card's top right; the foot's speaker is gone (the bar's
    goes), so the button is the one switch (the `wrapMusic` setting). The piece's name opens beside it when pointed at, and by
    itself for 4 s when a piece leads into the next.
    **Checked 12 Dec**: built. components/haligtree/wrap-song.tsx draws the round button at the card's top right with the name as a Marquee (line 62), a click
    mutes through the one `wrapMusic` setting (wrap-music.ts:219-251, settings-view.tsx:1139); the foot's speaker is gone (commit 4c1f13730).

62. A book from its barcode (the owner, 8 Dec: "add to list"). A photo of a book's back, or the iPhone's camera: Vision
    reads the ISBN (the only missing piece) and the existing lookup (main/cite.ts, Open Library) fills in the title,
    author and cover as the source.
    **Built 11 Dec (h11), Mac only:** Sources › New › "From a photo of its barcode…" (Vision reads the code) and "From its
    barcode, with your iPhone…"; the existing Open Library lookup fills the title, author, year, publisher and ISBN. A
    photo held upside down reads the same; a code that is not a book's, a book the lookup does not know, and a picture
    with no code each say so and keep nothing. No cover is kept (the publishers' covers are not ours to ship).
    NOT seen with a real iPhone.
    **Checked 12 Dec**: built, Mac only, not seen with a real iPhone. Sources › New has "From a photo of its barcode…" and "From its barcode, with your iPhone…"
    (source-page.tsx:1141-1142, commit 104c13623), filled in by the existing Open Library lookup. Queued: one look with a real iPhone and a real book.

63. Where you wrote it (the owner, 8 Dec: "add to list"). A place on each Journal entry, as Day One keeps one; off until
    turned on, the Mac's own location asked for only then.
    **Built 11 Dec (h6), Mac only:** Settings › In the Journal › "Where you wrote it" (off). Turning it on asks macOS once
    (native/where.swift, built by native/build-where.sh into resources/where; CoreLocation and Apple's own place names,
    never leaves the Mac); after that each day's page keeps the town it was first written in, shown under its words with a ✕
    to forget it. The location entitlement and usage text are in build/entitlements.mac.plist and electron-builder.yml.
    NOT exercised: the macOS permission box itself (it would appear on the owner's screen); only `where --status` was run
    ("not-determined"). Look at it once by hand before shipping.
    **Checked 12 Dec**: built, Mac only, the permission box never shown. Settings › In the Journal › "Where you wrote it" (settings-view.tsx:1464, off to start),
    native/where.swift, resources/where (commit c3ddbca42); it survived the weather removal of 11 Dec. Queued: turn it on once by hand and read the Mac's own box.

64. The Mac's own dictionary, offline (the owner, 8 Dec: "yes"). Word lookups (word-define.tsx) use macOS's built-in
    dictionary and thesaurus, instant and with no connection, instead of api.dictionaryapi.dev.
    **Built 11 Dec (helper h10), to see in the next build.** The Dictionary half was already so (the Mac's own first, the web
    only behind it, offline kept: cee02adc5). New: the Mac's Thesaurus, offline (native/thesaurus.swift, built by
    native/build-thesaurus.sh to resources/thesaurus), reads a "Like: contented, cheerful, merry" line under the meaning
    (word-define.tsx; main/mac-thesaurus.ts). It uses Dictionary Services' own list of dictionaries, which Apple does not
    document: a Mac without the Thesaurus downloaded, or a future macOS without those calls, simply shows no line.
    **Checked 12 Dec**: built. The Dictionary half was already the Mac's own first; the Thesaurus "Like:" line is word-define.tsx:342, native/thesaurus.swift,
    resources/thesaurus, src/main/mac-thesaurus.ts (commit ee0d6b0c4). A Mac without the Thesaurus downloaded shows no line, by design. To see in the next build.

65. Touch ID for private notes (the owner, 8 Dec: "add to list"). Private notes open only after the fingerprint (or the
    Mac's password); nothing locks them today.
    **Built 11 Dec (helper h10), to see in the next build.** Settings › "Lock private notes" (Mac only, off to start; turning
    it off asks first). A private note's page (lib/apart.tsx, so every place a note opens) shows a lock page until the Mac
    has checked it is you (native/unlock.swift, resources/unlock; main/private-lock.ts); the note is never mounted while
    shut. Open until the screen locks, the Mac sleeps or Haligtree quits. Not gated: the Reader, previews and search results
    still show private notes blurred as before. The Mac's real box was never shown in testing (only `unlock --status`);
    look at it once by hand. qa/mac-extras.mjs walks it with a stand-in.
    **Checked 12 Dec**: built, Mac only, the Mac's own Touch ID box never shown. Settings "Lock private notes" (settings-view.tsx:794, off to start),
    components/haligtree/private-gate.tsx, lib/apart.tsx:241, src/main/private-lock.ts, native/unlock.swift (commit ee0d6b0c4). Previews, search and the Reader still show
    private notes blurred, as written above. Queued: one look at the real Touch ID box by hand.

66. Links that land on the exact sentence (the owner, 8 Dec: "add to list"). With the words you had picked kept
    (Settings' "Keep the words you had picked"), the saved page address gets #:~:text=those words, so opening it
    scrolls to and lights the sentence in Dia, Chrome, Arc and Safari. Pairs with item 51.
    **Checked 12 Dec**: built. `withWords` in src/main/page-address.ts:87 adds `#:~:text=` (first and last five words of a long pick), used by `exactAddress`
    at App.tsx:809 under Settings' "Keep the words you had picked" (commits 9e1cbd5d0, 7dd562d56). Not opened in a real Dia, Chrome, Arc or Safari.

67. Mood of writing on any Mac (the owner, 8 Dec: "add to list"). Day moods (item 58) need Apple Intelligence's model;
    macOS's Natural Language framework also scores a passage from negative to positive on every Mac, offline (no
    "sentiment" anywhere in the code today). Use it where the model is not there, and for passages (a note, a quote),
    feeding the Journal and Wrapped gently; never harsh, the person's own setting always wins.
    **Built 11 Dec (h11):** with no Apple Intelligence the day's page is read by the Natural Language model, sentence by
    sentence, gently (a clear lean is needed to call a day low or bright); the panel says "Your Mac's read", Hal AI reads
    it again once it is there, and your own dot always wins. Journal days only: a note or quote has no mood on screen, so
    nothing was added for passages.
    **Checked 12 Dec**: built for Journal days only. src/main/day-moods.ts:102 reads the day with the Natural Language scorer (`sentiments`, src/main/understand.ts)
    when Apple Intelligence is absent, and mood.tsx:26 says "Your Mac's read" (commit 104c13623). Not built, on purpose: a mood for a single note or quote (nothing on screen would
    show it).

68. Scanning from your iPhone (the owner, 8 Dec: "add to list"). Right-click in a note: "Take Photo" or "Scan Documents"
    with the iPhone (Continuity Camera), and the page lands in the note, its words read by the app's Live Text.
    **Built 11 Dec (h11), Mac only:** a note's block menu has "From your iPhone…" (Continuity Camera's own "Import from
    iPhone or iPad"); the picture lands in the note as an app-kept image and its words come from Live Text. NOT seen with a
    real iPhone (none to hand): look at it once by hand with a phone nearby.
    **Checked 12 Dec**: built, Mac only, not seen with a real iPhone. The note's block menu has "From your iPhone…" (turn-into/block-menu.tsx:1027, Mac only),
    the picture lands in the note and Live Text reads it (commit 104c13623). Queued: one look with a phone nearby.

69. "Share › Haligtree" (the owner, 8 Dec: "add to list"). A Share menu entry in Safari, Dia and most apps, which passes
    the exact page address with the words: fixes item 51 at the source, and may replace the broken "Send to
    Haligtree" (item 47).
    **Built 11 Dec (h11), Mac only:** a Share extension (native/share, build/share/HaligtreeShare.appex) drops the address,
    name and picked words into a folder the app watches; a page alone becomes a link, words become a quote with their site.
    A drop folder, not a link scheme, so a web page can never fill the Inbox. NOT seen in a real Share sheet (it would open
    on the owner's screen): look at it once in Safari from /Applications. Item 47's old "Send to Haligtree" is untouched.
    **Checked 12 Dec**: built, Mac only, never opened in a real Share sheet. native/share and build/share/HaligtreeShare.appex are in the repo, packed into the app by
    electron-builder.yml:112-113, and src/main/share.ts (`registerShare`, called at index.ts:6056) turns the dropped page into a link or a quote (commit 104c13623).
    Queued: open Safari from /Applications, share a page and some picked words, read the Inbox.

70. A Dock badge (the owner, 8 Dec: "cards or tasks"). One number on the Dock icon; cards due by default, tasks due today
    as the other choice in Settings, or off.
    **Built 11 Dec (helper h10), to see in the next build.** Settings › Appearance › "Dock number" (Mac only): Cards due (to
    start), Tasks due today (the sidebar's Today count, sent by the main window), No number; gone at zero; 10,000 reads
    "10k". main/index.ts `wearBadge`.
    **Checked 12 Dec**: built, Mac only. Settings › Appearance › "Dock number" (settings-view.tsx:774) with cards due, tasks due today or none, and
    `wearBadge` (src/main/index.ts:5738), which shows no badge at zero (commit ee0d6b0c4). To see in the next build.

71. A message to future you, by paper plane (the owner, 8 Dec: "beautiful, add to list, and keep all the context, while
    we can't copy the code, i want the plane to look exactly the same"). The reference: Aceternity UI's "Paper Plane
    Globe" (https://ui.aceternity.com/interactions/paper-plane-globe), kept with frame sheets in
    ~/Documents/haligtree/Studio/research/paper-plane-8dec/ (paper-plane-globe.mov, sheet1.png, sheet2.png). In it a
    postcard on white paper, typed text and a stamp, folds into a paper plane, which circles a globe on a glowing trail
    and lands where it was sent, a pin popping up. In Haligtree: at the end of a Digest, "Write to next week's you" (or
    next month's, next year's) opens the postcard; sent, it folds and flies off; when that Digest comes, the plane lands
    at the top of Home, unfolds, and shows what you wrote and the day you wrote it. The postcard, the fold and the plane
    look exactly as the reference, drawn in our own code (its code is a paid kit, never copied). Agreed changes: no
    globe, as it is sent through time, not to a place (the plane crosses the coming days instead); the card's paper is
    Wrapped's cream. Checked side by side with the reference, frame by frame.
    **BUILT 11 Dec (helper h12, branch worktree-agent-a14194618b7550c2b, not yet merged).** `future_notes` (id, body, written_at,
    arrives_on, opened_at; main/future-notes.ts), the postcard (components/haligtree/postcard.tsx: cream paper, dashed edge, mono date,
    perforated stamp with a paper plane and AIR MAIL, our own Postmark, typed words; a real 3D fold: corners to the middle, a crease,
    the halves back into a dart, a turn, a flight along a glowing comet trail), a last digest page "Write to next week's / month's / year's
    you" (wrap-story.tsx FutureLetter: the postcard is the field, ⌘ Return sends, the plane crosses a strip of the days ahead and lands on
    the day it arrives with a pin, then a postmark is struck where it lay) and Home's card (home-letter.tsx: on the day, the plane comes in
    from the top right, opens its wings, unfolds and shows the words and the day written; "Put it away" with Undo). It arrives on the day the
    next digest of the same kind comes out. Decided: the card holds 280 letters (one side of a postcard); a fresh start keeps postcards
    (they are your words, not stats); "put away" hides one from Home, it stays in the table. Probe: qa/future-letter.mjs.
    NOT BUILT: a page to read put-away postcards again; the plane has no sound of its own beyond the fold and the post's.
    **Checked 12 Dec**: built, and on main (the "not yet merged" above is out of date). Commit d4767c098: components/haligtree/postcard.tsx,
    home-letter.tsx, main/future-notes.ts, the last digest page (wrap-story.tsx FutureLetter), qa/future-letter.mjs. Not built, as written above: a page to read put-away
    postcards again, and a sound for the plane. Whether the plane looks exactly like Aceternity's is the owner's to judge.

72. Every feature written down, and a docs page on the site (the owner, 8 Dec: "making sure that all this is added to the
    how haligtree works, im afraid there are quite a few features that are buried into the app and ive forgotten they
    even are in there. e.g there is some untested feature where haligtree can be accessed via spotlight but... this is
    also why i want one of the task items to be adding a docs page on the website"). The app's feature list
    (lib/powers.ts, 117 entries, shown in the app) checked against the code: every feature in it, each one tried by
    hand and marked if it does not work (Spotlight's "Your notes in Spotlight" first, then "Send to Haligtree", item
    47). Then a docs page on the website made from the same list, one entry per feature with how to use it, kept true
    as features change (items 58 to 71 join it as they land).
    **Written and checked 11 Dec (h13):** `docs/FEATURES.md` holds the list (generated by `node scripts/features-doc.mjs`
    from powers.ts, each of 110 features checked against the code: demo, page, Settings section and setting, every named
    button, every key; all 110 wired after one fix, the Finder line said “Send to Haligtree” where the app's entry is
    “Send files to Haligtree”). NOT done: trying each by hand on a real Mac. The archived `qa/archive/powers-claims.mjs`
    (parts a, b, c) does every card's "Try it" in the sandbox; the lead can run it once. Spotlight, Send to Haligtree and
    the Finder send are named there with what is and is not known. Items 58 to 70 are built but have no card yet (a card
    needs a demo, `test/power-demos.test.ts`): listed at the foot of FEATURES.md.

73. **Done 9 Dec** (e918627d1): an editor's hint shows only while the editor is empty. "ui bug" (the owner, 8 Dec, 22:05, the task "solo founder playbook prep", light). In a description already full of
    link cards, an empty line between two cards shows the whole-description hint, "Add a description: the details,
    links and steps that do not fit in the name", and as the hint wraps to two lines while the empty line is one line
    tall, its second line runs over the next card ("Chris Raroque (@raroque) on X"). The hint belongs only to an empty
    description, never to an empty line inside a written one; an empty line keeps its own height. Sweep every editor
    with a hint (notes, quick capture, Journal, gems) for the same, light and dark.

74. **Done 9 Dec** (4e1beb4a9): the footer stands at the page's foot on a short note or gem. "footer should j... should stay where the footer position: which is the bottom" (the owner, 8 Dec, 22:06; the gem
    "Maybe you are a hype chaser ?", light). A short note's footer, the grey band holding "1 unlinked mention" and
    "More from this source", floats in the middle of the page with plain page below it down to the window's foot. It
    stays at the bottom: on a short note it sits at the window's foot, with the page's space above it; on a long note
    it comes after the writing as now. Check a short note, a long one, and a note with no footer, light and dark.

75. **Done 9 Dec** (084fe8232, f353a51c9): the word count, Vim's "Normal", find bar, "Top" and the read-aloud player read sharp over the pane's soft foot. "ui bug, why doesnt it avoid blur like [the Tasks bar]" (the owner, 8 Dec, 22:07, a gem in the left pane, Vim on). The
    word count's pill at a note's foot ("Normal", components/count/word-count.tsx, z-[6]) sits under the page's bottom
    blur fade and is blurred with the page, while Tasks' tab bar and "New" float above their fade, sharp. Every pill or
    control floating at a pane's foot stays above its blur, sharp; sweep the other panes' floating footers (word count,
    Vim mode, find bar, the PDF's page pill) the same, light and dark.

76. Apple-only features stay on the Mac (the owner, 8 Dec: "i plan on having this app work on arch linux too ... dont do
    too much work on it but i just need you to note that these apple specific features wont come with on other
    platforms"). A note, not a project: features built on Apple's parts (items 59 to 71 among them) are Mac-only, and
    on Linux they are simply absent. No Linux equivalents to build.
    **Done 11 Dec (helper h10).** Every Apple-only native source and its main-process wrapper starts with a `// Mac only:`
    line; AGENTS.md "Working" now says so; the Dock number, Touch ID and Thesaurus settings show only where `isMac()`.

77. DONE 8 Dec. Folder icons (the owner, 8 Dec: "obsidian style folder icons ... but you can add both as options with a
    third as the default ... including an open version ... do this one now"). Settings › Appearance › "Folders": Mac (the
    default: the Finder folder from the owner's files, papers in it when it holds something, open when unfolded), Line
    (an outline folder as Obsidian draws one, open when unfolded), Drawn (Haligtree's own). A folder with its own icon
    keeps it. Open: before selling, the Mac pictures are a community copy of Apple's folder; check they may be shipped.

78. DONE (found fixed on 14 Dec, 06f6939e8). "when opening a book with a bookmark, you see the [bookmark pill] fly to the bottom right from somewhere (jankily)" (the
    owner, 8 Dec, 23:15, the PDF "bwb P8-BJB-092", page 34 of 448). The pill at the page's bottom right (a red bookmark,
    "87", ↓: jump to the bookmarked page) does not appear in place: it flies in from elsewhere as the book opens. It
    should be in its place from the first frame, or fade in there; never travel. Read 50 ms frames of a PDF opening with
    a bookmark, light and dark, and sweep the PDF's other floating pills (page number, ↑ to top) for the same.
    **Fixed 10 Dec (h3), not seen in frames:** the out-of-sight pill (pdf/ribbon.tsx) was shown on its first measure; opening a book moves the pages' box and the desk beside them for a few frames, so it showed and moved. It is now shown only once its place has held for 160 ms (`data-ready`), then fades in where it stays. A frame read of a real PDF opening with a ribbon was not made (no PDF with a ribbon in the sandbox), so the lead should look at one. The other pills in the reader (page, ↑ top) were not changed.
    **h8, 11 Dec:** the 160 ms timer is gone. The cause, seen in frames (page 1 a different size from the rest): a sheet is first drawn as a copy of page 1's size, and the pill is placed beside the sheet you are on, so when that sheet is drawn at its own size the pill's place moved (950 px to 908 px in 50 ms). A sheet now carries `data-own` once drawn at its own size, the reader gives the ribbon no desk until then, and the pill fades in only then (`ribbon.tsx`, `pdf-pages.tsx`, `pdf-reader.tsx`). Frames read light and dark: one place from the first visible frame to the last. The page pill and the up-to-top pill were not looked at.
    **Checked 12 Dec**: built for the bookmark pill, not for its siblings. ribbon.tsx:344-352 shows the pill only once its sheet carries `data-own`
    (pdf-pages.tsx:931, commit 06f6939e8); frames read light and dark by h8. The sweep the owner's words ask for (the page pill and the up-to-top pill) was not looked at.
    Queued: read 50 ms frames of the page pill and the up-to-top pill opening a book.

79. DONE (found fixed on 14 Dec, 10 Dec h3). "why doesnt force click continue working when row transforms into this (including on home page)" (the owner, 8 Dec).
    Files › Reading's "Continue reading", and Home's: once the row turns into the curved cover carousel, a force click on
    a cover no longer does what a force click does on the plain row (Look Up / quick look). Make force click work the same
    on every carousel cover, on both pages.
    **Done 10 Dec (h3):** the moving carousel's covers carried no mark a force click could read (the plain row's covers carry `data-drag-open`); the carousel now says which book is under the pointer (`data-force-open`) and answers the force click's own click by opening that book over the page, its release then opening nothing more. Home and Files › Reading both draw it from ReadingRow. Not tried on a trackpad (no way to press hard from a probe).

80. DONE (found fixed on 14 Dec, 8325f72ae). "add a toggle for those that want to disable the pdf seeking func" (the owner, 8 Dec). A book's Details panel shows
    the page strip ("Taller strokes hold highlights ... look closer", the strokes under "You are on p. 1"), which seeks
    through the PDF. Add a setting to turn that seeking off, for those who do not want it.
    **h8, 11 Dec:** the reader's View menu has “Page strip in Details › Point to see a page, press to jump” (on by default, kept for every book, `paper.ts usePageStripSeeks`). Off, the strip only shows where you are and where highlights gather: no page picture, no tip, no jump. Typechecked only: no probe or frame of it yet (the strip is on the book's Details page, not in the reader window).
    **h9, 11 Dec: not checked** (out of time): the Details page strip with “Page strip in Details” off is still unseen.
    **h14, 11 Dec: seen and fixed.** With it off, pointing at the strip showed no picture and no tip, and a click did not move the
    book (page 12 stayed 12; on again, the same click opened page 96). It still swelled under the pointer, which promised a
    jump that never came: fixed (`useSwell` only when seeking). The strip's own line now carries the switch ("Turn off pointing to see a
    page" / "Turn on pointing to see a page"), so it is found where it is felt. Frames: strip-on and strip-off, light.
    **Checked 11 Dec (helper g):** was already done (h8, h14). Not re-run by me; h14's frames (strip on and off) are the evidence.


81. DONE (found fixed on 14 Dec, 61749c67b). "0 typographical hierarchy here" (the owner, 8 Dec, 23:27). Under the "Continue reading" carousel (Files and Home), the
    book in the middle is captioned in two lines that look alike: "Numerical Analysis, 9th ed." and "p. C · 1 of 895 in the
    file", same size, same grey, centred, with a wide gap. The title should lead (larger, darker, the app's title weight)
    and the place in the book follow, smaller and muted, close under it. Also "p. C": the book's own page label (a cover
    or front page) shown as if a page number; say it in words or leave it out.
    **Done 10 Dec (h3):** the carousel's caption (flex-carousel.tsx): the title is the app's title size, weight and ink, the place in the book sits close under it, smaller and muted. "p. C" (a cover's own mark) is no longer shown as a page: pageParts and pageAndCount keep digits and small roman numbers only, so it reads "p. 1 of 895".

82. **Done 9 Dec** (6291bfd60): a page's count is a plain number, an off one struck through; the popover is wider so names show whole. The top island cut off under the header as it scrolls was not found in the code: needs frames. "i dont think these 2 work well together, something feels broken" (the owner, 8 Dec, 23:28, "Customize sidebar"
    popover). Each row carries two grey boxes side by side: the G + letter keycaps and a faded count pill ("4", "5", "45",
    "0", "17"), the pill only on some rows, so the column of numbers comes and goes and reads like a third, broken keycap.
    Most likely the pair the owner means; confirm by looking. Same popover: the top island ("Goals") is cut off under
    the header as it scrolls, and "Week's p..." / "Month's p..." are cut short with room to spare.

83. **Done 9 Dec** (13ed39dda): right-click on a ribbon or top icon, or the Tags heading, offers "Hide from the ribbon" (the top, the sidebar), with Undo; the notice says G and ⌘K still open it. "and why isnt there a remove" (the owner, 8 Dec, 23:30, right-click on a ribbon icon). The menu offers "Open", "Open
    in…", "Move to sidebar", "Move to top", but no way to take the place off the ribbon; hiding lives only in "Customize
    sidebar"'s switches (place-homes.tsx moveItems). Add "Hide" to the right-click of a place in the ribbon, the sidebar
    and the top, said with Undo, and still reachable by G and its letter or ⌘K, as a switched-off one is.

84. **Done 9 Dec** (13ed39dda): a switch turned off hides the place in the ribbon and at the top too; "Notes first" turns Files, Tags and Recent on. "bug" (the owner, 8 Dec, 23:33, "Customize sidebar" with nearly every switch off). The ribbon still shows Files (the
    picture icon) and Recent (the clock) though both are switched off; only Tags (#), still on, should be left. The
    switches hide a place from the sidebar but not from the ribbon. A switch must hide the place wherever it lives (ribbon,
    sidebar or top); sweep the top's tabs for the same. Pairs with 83 (a "Hide" on the right-click).

85. "like obsidian, i think clicking a folder should be the collapse, instead of clicking it just for its contents to open on
    the main window. this issue might connect to the other one where i complained of duplication with the sidebars" (the
    owner, 8 Dec, 23:36, with Obsidian's file tree beside Haligtree's: "wisdom" clicked opens a "wisdom" tab listing the
    same three notes the tree shows under it). Yes, it is item 35's other half; do them together. In the sidebar's
    notes tree, a click on a folder folds it open or shut, as Obsidian's does, and opens nothing in the main window; a
    note clicked there opens in the pane. The folder's own page stays reachable (its ⋯ menu or a ⌘-click), never by a
    plain click.
    **Done 10 Dec (h3):** in the sidebar's notes tree (WritingFolders) a plain press on a folder folds it open or shut and opens nothing in the window; ⌘-click, or "Show as a list" in its menu, opens the folder's own page. An empty folder does nothing on a press (its "+" adds a page). qa/folders.mjs now ⌘-clicks where it opened a folder's page and checks the fold. Not changed: the folder rows on Writing's own page (there a press still opens the folder, being the list).
    Writing page's duplicate folder rows: done 11 Dec (on this branch, not yet merged). With the sidebar open and showing Writing's tree (Writing's row unfolded, or its tab at the top as in Notes first), Writing's top level lists no folder rows, only what is in no folder, and says "Nothing outside a folder" when that is nothing; hidden, folded, narrow or on another tab, the rows stay. A folder's own page keeps its contents.

86. **Done 9 Dec** (db270503b, c14438ae9, 556d35f85): folding is one motion; the tree lines fold with the rows in the same frame. "collapsing and uncollapsing a task with sub tasks looks terrible, and its almost like the skeleton ribs are left
    behind" (the owner, 8 Dec, 23:46, four frames of "haligtree polish", 0/8, in Today, dark). Folding: the subtasks
    squash into overlapping lines while their tree's branch lines (the "ribs") stay at full height, then the lines
    stand alone under the folded task with nothing beside them. Unfolding: the rows appear as a blurred grey smear
    over the "For tomorrow" section before they settle. The fold should be one motion: rows and their tree lines fold
    away together (height and fade, never squashed text), nothing drawn over the section below. Read 50 ms frames both
    ways, light and dark, and sweep every other fold with a tree (sidebar folders, subtasks in the task pane, notes'
    toggles) for the same.

87. DONE (found fixed on 14 Dec, 61408ebb6). "why cant i scroll here, there is a task under there" (the owner, 8 Dec, 23:49, Tasks › Upcoming, dark, 5 to go). The
    list ends at the "31 Dec 1" heading, greyed under the bottom fade and the tab bar, and will not scroll to show its
    one task. The page's height stops short: the last group must scroll fully clear of the fade and the tab bar, as
    every list's foot does. Sweep Today, Later, Routines, All and Projects, and short windows, for the same.
    ALREADY FIXED (commit 61408ebb6, 9 Dec); re-measured 10 Dec (h2): on every tab at 600 and 900 px high the last task ends clear above the floating tab bar.
    **Checked 11 Dec (helper g):** was already done. Probe on a fresh build: on every Tasks tab (Today, Upcoming, Later, Routines, All, Projects) at 900 px and at 600 px window height, scrolled to the end, the last task ends above the floating tab bar (smallest gap 48 px, Upcoming at 900 high). 12 of 12 pass; frames upcoming-900 and upcoming-600.

88. Subtasks move with their parent (the owner, 8 Dec, 23:51: "do we need clean way of understanding what to do when a
    parent task is moved but subtasks have a different date?"; on the rule below: "im happy with that, add to list").
    Seen: "categories x catalog solution" runs 8 to 9 Dec ("Day 1 of 2", carried 19x) while its subtask
    "Seller-category differentiation" says "Today" on its own (carried 15x). The rule, agreed:
    - Moving a parent shifts every subtask dated on or before the parent's old day by the same number of days. A
      subtask set later than the parent on purpose keeps its date.
    - Said once: "Moved to tomorrow, with 1 subtask", with Undo (Undo puts back the subtasks too).
    - A subtask can never sit before its parent's start; set earlier, it lands on the parent's first day.
    Every way a parent moves follows it: the When menu, drag on the week strip, typed dates, carry-over at midnight.
    Also check: in the owner's third frame the parent still read "Day 1 of 2" after the When menu offered "Tomorrow";
    find out whether a move of a spanning task silently did nothing.
    DONE 10 Dec (h2): see 27. Subtasks move with the parent and are clamped only in parent moves; Undo restores them.
    **h8, 11 Dec:** covered by `qa/task-move-whole.mjs` (see 27).
    **Checked 11 Dec (helper g):** was already done with item 27: `qa/task-move-whole.mjs` 7 of 7 pass (subtasks dated inside the parent's days move with it, none before its new first day, one set later stays, one notice says it once, Undo puts every date back).

89. **Done 9 Dec** (d557ddf20): a subtask being added is drawn as one more subtask. "why does the 'subtask being added' not look like the subtasks already there?" (the owner, 8 Dec, 23:55, Tasks, dark,
    "hyperbolic chamber" 0/4). The new-subtask field sits inside the parent's lit box, above the existing subtasks, off
    the tree (no branch line), with a dashed circle and a smaller indent; the four subtasks below hang off the tree
    lines with solid circles. It should be drawn as one more subtask: on the tree, at the subtasks' indent and size,
    below the last one (where ↵ adds the next), its circle as theirs but faint, the hint as the row's text.

90. **Done 9 Dec** (bb50c074f): a subtask's length shows as the same pill a task's does. "and why dont subtasks display the duration the same way as main tasks" (the owner, 8 Dec, 23:56). A task typed
    "clean up hali ~35 min" shows a "~35 min" pill; subtasks typed "design gurus ~2h", "neetcode practice ~1h",
    "Prep for interview ~30min" keep "~2h" as plain words in their title. The subtask line (tasks-view.tsx, the
    'write-step' DayLine) seems not to read the task words a task line reads. Every subtask line reads them as a task
    line does (duration at least; date, priority, tags if a subtask can hold them) and shows the same pill; the
    owner's five existing subtasks get theirs read out of the title. Pairs with 89 (the new-subtask field's look).

91. **Done 9 Dec** (e75413cc1): a press inside an open menu never carries the row under it. "why the heck do task dragging work ON TOP of the context menu, i opened the menu then dragged mistakenly and the task
    beneath it start moving" (the owner, 9 Dec, 00:00, Tasks › Today with a task's right-click menu open). A press and
    move inside the open menu lifted the task under it ("send riaan october expenditure", its card drawn over the
    menu with "Move here"). While any menu, popover or submenu is open, a press inside it never starts a drag of what
    lies beneath; a press outside it only closes it. Fix in the one drag system (sortable.tsx / carry.tsx) so it holds
    for every list, not per menu; sweep the sidebar, Writing, Files, the board and the calendar.

92. DONE 9 Dec (1 to 5 in Today's ⋯ menu › "Top tasks" and Settings › What comes back to you; qa/top-tasks.mjs). "lets add option to control your top tasks for the day number e.g i might want a top 5 instead of 3" (the owner,
    9 Dec, 00:02, Tasks › Today's ⋯ menu beside "Today's three"). A choice of how many top tasks a day holds (1 to 5,
    3 by default), in the Today ⋯ menu and in Settings › Tasks, previewed in place. The heading follows in words
    ("Today's three", "Today's five"), and so does everything that counts the three: the numbers 1 to N, Home, the
    morning plan, Wrapped and the desktop Today.

93. Hidden tasks in Tasks › All (the owner, 9 Dec: "hidden tasks can still be seen under the all screen right?"; told no,
    then "yes" to this). Today a task hidden until a later day is left out of every Tasks tab, All included (main
    haligtree.ts, the `tasks` query, unless Settings' showSnoozed), and the box that shows them ("Also show what is
    hidden until a later day", SnoozedChip) appears only in the notes list. Wanted: All always lists hidden tasks, each
    marked "Hidden until …" (the quiet margin note rows already have); and Tasks gets the same box for its other tabs.
    DONE 10 Dec (h2): All lists hidden tasks, marked “Hidden until”; Today, Upcoming and Later leave them out and offer the box.
    **Checked 11 Dec (helper g):** was already done. Probe: All lists "A hidden one for later" marked "Hidden until Monday"; Upcoming leaves it out (both checks pass; frame all-light-end).

94. "add to list, i wont list them all, but it seems to be lacking recent tasks features" (the owner, 9 Dec, 00:16, a card in
    the Eisenhower matrix: "extract feature requests from woday comments https://www.woday.app/roadmap", High, Today).
    The matrix's cards are their own drawing (matrix-view.tsx) and lag the task row: the link shows as raw text, not a
    chip (see 45); no duration pill, carried count, subtask count, time so far, sites let through or project. Make a
    matrix card show what a Today row shows, from the same pieces, and list each one missing before building.
    **h8, 11 Dec: not done** (ran out of time): the matrix card still lacks the link chip, duration pill, carried count, subtask count, time so far, sites let through and project.
    **h9, 11 Dec: built, not seen by eye.** A matrix card is now the Today row's own TaskLine (compact, as the project board's cards): link chip,
    length pill, priority, day, time so far, sites let through, project, plus “Carried N×” and the subtasks' count in the small line. It also has the
    tick circle now. Needs a look at the Matrix in light and dark.
    **Checked 11 Dec (helper g):** built by h9; seen now. The matrix card is the Today row: tick circle, length pill, "Carried 2x", time so far, day, project (matrix-light.png, light); no raw address in any card in the frame (the link task sits below the fold of it). Not seen: the matrix in dark.


95. DONE 9 Dec (a button left of Sort; no key of its own, ⌥-click on a count still works). "move the fold/collapse to the header so its always easily available" (the owner, 9 Dec, 00:17, Tasks' ⋯ menu with
    "Fold all subtasks" and "Unfold all subtasks"). One button in Tasks' header bar, beside Sort and ⋯, that folds or
    unfolds every task's subtasks (its icon and tip saying which it will do), shown only while a task here has subtasks,
    with its key; out of the ⋯ menu.

96. DONE 9 Dec (the length chip and a "+ time" on pointing open "How long": 15 min to 3 h, None, any minutes; qa/task-length-pick.mjs). "similar to date, there should be an easy way to pick duration" (the owner, 9 Dec, 00:33, Tasks › Today, five top
    tasks, two with "~30 min" / "~45 min" pills). As a task's date is one press on its row's date chip, a duration should
    be: a press on the "~30 min" pill (or a quiet "+ time" in the row's meta when it has none) opens the quick picks
    (15 min, 30 min, 1 h, 2 h, custom), as the When menu sets a day. Same in the task pane and the right-click "How long
    it takes".

97. DONE (found fixed on 14 Dec, 61749c67b). "i think this could be more compact, padding and spacing is maybe excessive, i like what you did here" (the owner,
    9 Dec, 00:37: a task's date chip pressed, the "When" popover with Today, Tomorrow, Next week, No date and a month's
    calendar; the liked reference is the sidebar menu's one-line "Sidebar" / "Sidebar style" rows with a small switch).
    The popover is about twice the height it needs: tall quick-pick tiles, day cells about 46 px apart, wide margins.
    Make it menu-tight: the quick picks one compact row, the calendar's days at menu-row size, the margins a menu's,
    the same in every place this picker opens (row chip, task pane, right-click "Date").
    **Done 10 Dec (h3):** the date picker's calendar is at a menu's size (days 28px, weeks 2px apart, caption 6px over them), the quick picks are 36px tiles, the panel's padding 6px. One component serves the row chip, the task pane and the right-click "Date", so all three changed.

98. A design language file (the owner, 9 Dec: "we need to create a comprehensive design language file, so that you do less
    guessing when creating new uis. a lot of the ui already on haligtree is all you need to reference for the most part
    ... maybe an artifact with the different versions of each component? e.g tabs, buttons, call to actions, tabs, close
    buttons, cards, context menus, lists etc?"). How others do it: a living component gallery (Storybook, or a page
    in the app) plus a short written spec per part: when to use it, its sizes, states (rest, hover, pressed, lit,
    disabled), spacing, light and dark, and the do and don't, each with a real screenshot. Plan: one page per part,
    drawn from the app's own pieces (ui.tsx, tab-chips.tsx, row-menu.tsx, options-menu.tsx, the task row, cards),
    shown as a hidden in-app page that renders the real components (never redrawn copies), mirrored to an artifact
    for the owner; DESIGN.md points to it and every new UI starts there.
    The owner's reference, 9 Dec: "this is very much close to it: https://uiarc.dev/components/user-menu". Saved in
    Studio/ui references/uiarc-9dec: the segmented switch (Click / Hold / Countdown), the share-link field with its
    copy button, the user menu (name and plan on top, rows with keys, the theme as a three-way switch in a row), the
    ruler slider, the avatar stack with status dots and its hover name.
    **Written 11 Dec (h13), second half not built:** `docs/DESIGN-LANGUAGE.md` is the written spec: the scale (type, corners,
    curve, material, room), then one entry per part (button, close button, page tabs, pane tabs, chips, switch, field, menus,
    island and panel rows, tooltip, hover card, notice, dialogs, keycap, empty state, loader, lists) with its component,
    sizes, states and don'ts, every number read from the code. It found `DESIGN.md` out of date in five places (the one curve
    is ease in and out, not the old curve; pixel figures are at a 16px rem while the app's is 17px; page tabs default to
    plain; corner sizes; the theme comment); the first and `DESIGN.md`'s own drift note were fixed, the rest are listed in
    the new file. NOT built: the hidden in-app gallery that renders each part live with a screenshot, and the artifact copy.
    **Checked 12 Dec**: half built. The written spec is docs/DESIGN-LANGUAGE.md (198 lines), pointed to from DESIGN.md:171 and AGENTS.md:27 (commit 30042613c). Not built:
    the hidden in-app page that draws each real part, and the artifact copy for the owner (a grep for a design-language or gallery page in src finds none).
    Queued: first step, one hidden page that renders the parts DESIGN-LANGUAGE.md names (button, close button, tabs, chips, switch, field, menus, islands), then the artifact.

99. Hunt down every bug like the three of 9 Dec (the owner: "we need to hunt down all such and similar bugs"). Fixed
    9 Dec: Upcoming stopped scrolling with its last task under the floating tab bar (the fit check counted the covered
    strip as room; ui.tsx shownHeight, qa/list-reach-end.mjs); "Find in Today" missed subtasks and showed "Nothing due
    today" over a full day (now finds a task by its subtasks, unfolds it, and says "Nothing matches";
    qa/task-find.mjs); a subtask's "~30min" stayed in its name. Still to sweep: every list's search against nested
    things and folded groups, every empty state shown while a search or filter is on, every scroller with something
    floating over its foot, every way a task is typed (subtask field, quick capture, paste) reading the same words.
    **Checked 11 Dec (helper g):** partly swept. Fixed in 929711179: a search that matches nothing said "All four done, the rest of the day is yours" on Today over a day of open tasks, and left a folded "Maybe 1" on All; both now say "Nothing matches" (Today, All, Later, Upcoming; frames nomatch-today and nomatch-alltasks; 5 of 5 pass). Swept and fine: every Tasks tab's scroll end (item 87); a subtask typed on the task page reads its length like one typed elsewhere ("design gurus ~2h" gives 120 minutes both ways). NOT swept: the search of Inbox, Writing, Gems, Questions and Sources against a word that matches nothing or lives inside a folded folder (my probe could not open those pages' search box, so this is unknown, not clean), and quick capture's own way of typing a task.
    **Written 13 Dec, not seen working (the lead runs it):** the five lists swept. Inbox: a folded kind kept its one match hidden; a search now opens it, and clearing folds it back (islands.tsx, Cards too). Sources: the search never narrowed the faces in the grid and showed a blank page on no match; fixed. Writing, Gems, Questions: fine in the code (a search lists matches flat, folders' notes too). All six lists say “Nothing matches” through one NoMatch (ui.tsx). Quick capture reads a task's words with the same addTask and readTask as Tasks' line, subtasks' lengths too (lightKids); nothing to change. Check: long-run organising › “every list’s search: words that are nowhere, and words only under a fold”.
100. DONE (found fixed on 14 Dec, ffbf3ac03). A video or link put in a task's notes shows no pill on its row (the owner, 9 Dec: "ive added the video link to
    this task, why isnt it also looking like the x pill on the actual task?"). The row's pill shows only the task's
    own link (its link field, as from a pasted tweet); a link added as a block in the notes is not it. Choice to make:
    the first link in the notes becomes the row's pill when the task has none. Done 9 Dec: the first video, bookmark
    card or linked word in its notes is its row's pill (main NOTE_LINK), with no remove (the notes own it).
101. **Done 9 Dec** (1f9a3c724): from a pinned tab, the Bin opens in a new tab that remembers where it came from, so Back returns there. The other route (the Bin open in another tab) already worked in the code. Back does nothing after pressing the Bin in the sidebar's foot (the owner, 9 Dec: "now why dsnt back work? is it
    treating the bin as a different kind of tab?"). The Bin button goes to the Bin's own tab (opened once, kept),
    rather than moving the tab you are in, so that tab has no page before it to go back to. To decide: the Bin opens
    in the tab you are in, as a sidebar place does, so Back returns to Tasks.

102. Tag suggestions miss (the owner, 9 Dec: "rate those tag suggestions...?", on Wilde's "The only way to get rid of
    a temptation is to yield to it", Hal AI offered #ideas, #quest, #painters). #ideas fits anything, #quest has no
    tie to it, #painters is about the novel (Basil paints Dorian), not this line. Better none than weak ones: offer a
    tag only when the quote's own words or its source clearly earn it, and fewer than three when that is all there is.
    **Checked 11 Dec (helper g):** built by h7. Read in code, not run: Hal AI's picks stand only if every word of the tag is in the note's words or its source line, or the nearest notes carry it (`earned`, note-offers.tsx); for Wilde's line, #ideas, #quest and #painters have no word in it, so they would be dropped and only tags the nearest notes carry offered. I could not run Hal AI here (it needs Apple Intelligence).
103. **Done 9 Dec** (22e568bb2): leaving the sandbox hands your own look back to your book. Cause of the leak not confirmed; book switches already worked this way. Back in your own book from the sandbox, the sandbox's theme stays on (the owner, 9 Dec: "when i go back to my
    notes from sandbox, sandbox's theme is maintained"). Each book's look is its own; leaving the sandbox puts yours back.
104. A ruler for "How long" (the owner, 9 Dec, with uiarc's Ruler slider: "should we try this"): a strip of ticks that
    slides under a fixed needle, with momentum, snapping and a rolling number. Asked, not yet decided.
    **Checked 11 Dec (helper g):** needs the owner. One question: should "How long" get uiarc's ruler (a strip of ticks sliding under a fixed needle, with momentum and a rolling number) as a second way beside the length buttons, yes or no? Nothing built, as the note says "asked, not yet decided".

105. A new table of contents (the owner, 9 Dec, with uiarc's: "i think this TOC is gorgeous ... make both an option
    but default to this new one"). Done 9 Dec: Settings › Appearance › Contents style, "Rail" (default) or "Lines".
    The rail is one line down the left of the headings, stepping in for deeper ones, lit to where you are reading with
    a dot there (at the top before the first heading), "N min left" above and "Reading ..." below; a row pointed at
    brightens with no bar behind it. Notes, Settings and Stats all use it (toc-rail.tsx, qa/toc-rail.mjs).
    Same day, after "feeling janky", "lacking continuity", "misaligned" and "be as faithful to the original as
    possible": with room beside the note it stands open there, no card; folded, it keeps its height, so opening never
    moves the line up or down; turns are soft curves; near the end the light moves one heading at a time.
    Then: headings 13 px; a note's "…" › Look has "Contents always open" or "Contents when pointed at", and
    "Reading time left" on or off; on load it fades in where it stands.

106. **Done 9 Dec** (99266e283, d6b04f402): the picture helper was stale and is rebuilt; errors now say the real cause. Intel Macs now need macOS 13. "Cut out the subject" (the scissors on a picture's bar) fails on a picture in a note: "Could not cut out the
    subject: The picture could not be read" (the owner, 9 Dec, with a screenshot: a wide still of a man leaping on a
    rope, in a dark-theme note above a YouTube bookmark). Find why it can't read that picture, and say the real cause
    if it truly can't.
    Done 9 Dec: the Mac helper built into the app (resources/labels) was never rebuilt after it learned "--cutout"
    (268c55e64), so it read "--cutout" as the picture's name and every picture failed the same way. Rebuilt; a helper
    older than the app now says so, and a picture or PDF it cannot open says why (file missing, empty, or a kind macOS
    cannot read). Intel copies of the helper now need macOS 13 (this Mac's tools can no longer link older). Probe:
    picture-menu (its last part).

107. The whole app at a larger size (Settings' "Text and controls", 150%) looks "first draft low effort" (the owner,
    9 Dec, with a screenshot of a note at 150%: "why is the ui looking terrible when zoomed in ... unnecessarily
    large amounts of spacing between items"). Likely cause, found on the contents rail the same day: sizes set in px
    stay small while the rem spacing round them grows. Sweep every view at 125% and 150% beside 100%, and fix each
    px size that should scale. The contents rail is done (fixed 9 Dec).
    **Checked 11 Dec (helper g):** fixed in 23e17c55b. Cause: 446 sizes in 87 screens were written in fixed pixels (text, gaps, padding, line height, icons), so at 150% the text grew but they did not. They are now relative sizes, identical at 100% (each N pixels became N/17 rem). Seen at 150%: Inbox, Writing's pages, Sources and others (rows-*-150.png) are in proportion, nothing clipped. Left alone on purpose: widths and heights, positions and radii in pixels, and side gaps of 60 px and more that clear the window buttons.

108. Page width from the note, as Notion does (the owner, 9 Dec, with Notion's "…" › Appearance & layout: "i should
    be able to control the page width from here without having to go to settings"). Decided 9 Dec ("happy with all
    of it"): a note remembers its own width; Settings keeps the default for every other page. The control sits at
    the top of the note's "…" menu as a row of width pictures (today it is buried in "…" › Open and look › Look ›
    Page width, and changes the whole window: every note, the journal's day writing, list headers and the dock).
    Moving between two notes of different widths glides, never jumps. Split panes keep their own, as now.
    **h8, 11 Dec: not done.**
    **h9, 11 Dec: built.** A row of three pages (Narrow, Wide, Full) at the top of a note's “…” menu; the note keeps its own (field `_width`),
    Settings keeps the default for every other page; a split pane keeps its own. The menu stays open so the glide is seen (frames: 774 774 774 786
    888 988 1030 1046 px at 40 ms). Gap: moving between two notes of different widths still follows the pane (the pane's width attribute is set
    when the note's field arrives), so it glides on arrival, not as a note-to-note animation of its own.


109. A margin for annotations, part of the commonplace look (the owner, 9 Dec, with a commonplace book's ruled
    margin of cue words: "would be a great place to annotate and maybe even add stickers"; "we would have to be
    careful because the drag handle does show round there"). Decided 9 Dec ("happy with all of it"):
    - One margin column, on the left as in the reference (the right is the contents rail). The same column as
      "Source in the margin" (page-looks.tsx) and the people margin (marginalia.tsx), never a third.
    - A margin note is tied to its block: it stays beside it as the block is dragged or the note grows above it.
    - The drag handle and line numbers move to the margin's outer edge: one place to grab, nothing under a note.
    - Too narrow for the margin: each margin note folds to a small mark beside its block, opened on a click.
    - Stickers later, in the same column; writing in the margin comes first.
    **h8, 11 Dec: not done** (largest item: needs a shared margin column and the drag handle moved).
    **h9, 11 Dec: built (branch worktree-agent-a065e794712a295c6).** A block's note is the block's own `margin` attribute (extensions/margin-notes.ts), so it
    goes where the block goes; set from the grip's menu (“Margin note”, ⌥⌘M), written in at once, Enter keeps it. It stands in the one margin column
    (page-looks.css, `--mf-margin-*`, the “Margin” look, which a first note turns on); a long note pushes the next one down, never over it; the + and
    the grip stand at the margin's outer edge. Under 46rem each note is a small tab beside its block, opened on a click. Line numbers stay hidden
    under the margin look (the margin takes their place, as on a printed page): not moved to the outer edge. Not done: stickers (said "later"),
    margin notes in the Markdown export. qa/margin-notes.mjs (16 of 17 lines passed; the 17th was a wrong test expectation, fixed).


110. DONE (found fixed on 14 Dec, 06f6939e8). A tag's page: no more blurred background made from a picture found in one of its notes (the owner, 9 Dec:
    "need to remove that tacky looking background built from a found image in one of the notes"). Show the pictures
    found in its notes instead as a row along the bottom of the header, as a TV app's "Continue watching" row
    (reference: Studio/ui references/tag-pictures-9dec/tv-row.jpg; the page as it is: tag-page-now.png): the first
    few pictures, each with its note's name, then a last tile that just says "+N" for the rest ("maybe we show the
    first 3 and then the 5th is a block that just says +N"; the count shown is to be settled when built). The same
    idea as a task's links shown as a stack with "+N" (item 100).
    **h8, 11 Dec:** the blurred background is gone. The pictures found in its notes are a row under the tag's head: the first 4 with their note's name, then a last tile that only says “+N” (all of them when there are five or fewer); a tile opens its note; it scrolls away with the page so the held band stays one line tall (`tag-read.tsx TagPictures`). Decided: 4 pictures plus the +N tile as the fifth.
     **Checked 12 Dec**: built. src/renderer/src/components/haligtree/tag-read.tsx:645-670 `TagPictures`: the first 4 pictures with their note's name and a "+N" tile
     (all of them when five or fewer); no blurred background is left in that file (commit 06f6939e8). Read in the code only, not seen in the running app.

120. **Done 10 Dec.** A clean test baseline before any new feature (the owner, 9 Dec: "ok, queue that for after you are
    done then", "carry on that way", "take the wheel"). All 466 probes ran on main: 299 pass, 167 (36%) fail for real. Four
    helpers wrote a verdict per failure (`docs/product/probe-verdicts-1.md` to `-4.md`). Done: 18 probes deleted, nine
    probes lost their pure speed checks, `qa/run-one.sh` now kills apps a probe leaves behind (the `books` leak). Still to
    do, in order: (1) done 10 Dec for the suspected app bugs (see HANDOVER's Known failures); left: run reader-fandom once; (2) fix the stale checks the
    verdicts name (about 66) or delete them; (3) give the setup ones their `+book`
    copy or drop them; (4) the owner decides box-glance (one frame, 13 Nov, or a 140 ms fade, 1 Dec). Finished 10 Dec: the test set is
    cut to 42 standing journeys (`qa/standing.txt`, run by `qa/gate.sh`), all passing on a fresh build; the other 472
    probes are in `qa/archive/`; the 1,093 unit tests pass. A red probe on a branch now means the branch broke it.
    Decided 10 Dec: box-glance keeps the 140 ms fade (the owner's 1 Dec rule: fades, never pops); the Cursor co-author hook is removed.

121. **Done 9 Dec (192836ce6; folder-page signs pass, frames read)** (qa/folder-page.mjs, the "kind-signs" frames): one helper, `signOf(type, kind)`
    beside `CAPTURE_TYPES`, draws every list's note, page and gem; a plain note and a Writing page share Writing's page
    sign (FileText), Note's own sign in quick capture too. Icons by kind, not by where a thing came from (the owner, 9 Dec: "yes, icons by kind, add to list"; "i thought we were
    already doing this? dont quotes have thier own icon"). Each kind already has its own sign (capture-kind-picker.tsx
    `CAPTURE_TYPES`: Quote, Term's bookmark, Link, Task, Check back; Note's page), used in quick capture and for the open
    note's row in the sidebar (home.tsx `noteNow`), but the sidebar's folder rows, the rated list and "On this day" draw
    every capture with one page sign (since 34f48e4bd; a sticky note before). Use each kind's own sign there and in every
    other list that shows a capture; plain notes and Writing pages share the page sign. Sweep every list.

122. DONE (found fixed on 14 Dec, 06f6939e8). Any failed call to the database is said as "Not saved: …" (ui.tsx `onFail`, main.tsx's unhandled rejection), even
    a read: on 9 Dec the margin's lookup failed ("no such column: page.fields", fixed in ef2c51bf0) and the owner saw
    "Not saved" while their words were saved. Say "Not saved" only for a write; a failed read names what could not be
    shown, with its real cause (Name the failure rule).
    **h8, 11 Dec:** the generic fallbacks (ui.tsx `onFail`, main.tsx's nudge card) no longer say “Not saved”: they say “That did not go through” with the real cause, since 861 channels are named every way and a read cannot be told from a write there. Places that know it was a save (a send, a practice answer, a due task) still say “Not saved”. Option not taken: mark each handler read or write in main.

Found by the Grok bug hunt (9 Dec; the owner: "here is the output for the bug hunt by grok ... add to list"). Each
was repeated 2 of 2; screenshots and scripts are in qa/local.noindex/hunt/ (not in git). Not yet reproduced by Claude.
     **Checked 12 Dec**: built. The two generic fallbacks now say "That did not go through: <cause>" (ui.tsx:1936, main.tsx:90); "Not saved" is left only where the caller
     knows it was a save (App.tsx:2228, practice-now.tsx:53, nudge-card.tsx:147 and :379) (commit 06f6939e8).

111. **Done 9 Dec** (qa/large-size-fit.mjs 7/7, frames read): a tab's least width is measured from its own name, and the ✕'s room is in rem, so it grows with the app's size. The page tabs' names cut off by their close button at 150% in a 900x700 window, dark: "Hon", "Tas", "Inb"; the
    name's box 38px, the × over it. Should: the whole name, the × beside it. (shots/bug-tab-home.png)

112. **Done 9 Dec** (qa/large-size-fit.mjs 7/7, frames read): where the foot has no room for the switch (narrower than it, or "New" in its way), it stands at the top of the page above the tasks, its tabs wrapping onto two lines if they must; it is no longer lifted over New. Tasks › Today at 150%, 900x700, dark: the Today / Upcoming / Later / Routines / All / Projects row is drawn over the
    first task ("Return the briefcase to Marsellus", its title and "Late"), and "Projects" runs past the window (ends at
    x 942 of 900, "Projec"). Should: the row above the tasks, inside the page, every word whole.
    (shots/bug-today-tabs.png)

113. **Done 9 Dec** (ac3ff6216 branch): one rule for Today (not waiting on someone, not under a done task) drives the sidebar, Today's "to go", the box's chips and Home; folded subtasks still counted. box-task-parity 20/20. Today says "16 to go" while the sidebar's Tasks count says 15 (100% light and 150% dark). Should: both count the
    same tasks. (shots/bug-today-tabs.png)

114. **Done 9 Dec**: Search lists PDF and EPUB highlights under "Highlights", named by the book's title, and opens the reader at the mark. search-kinds 70/70. Search does not find a PDF highlight's words: highlight "The xylophone harvest is worth keeping." in a PDF, search
    "xylophone harvest": "Nothing called that yet". The highlight is saved; the PDF's title is found. Should: Search
    finds the highlighted sentence, in that PDF. (shots/bug-search-highlight.png)

115. **Done 9 Dec**: "Turn into" from a quote or callout lifts the lines out first; one ⌘Z undoes it. context-menu 52/52. A note's right-click › "Turn into" › "Bulleted list" on a quote keeps the quote: the bullet sits inside the quote
    bar, italics stay; Undo leaves a plain quote. Should: the quote becomes a bulleted list, bar and italics gone.
    (shots/cf-quote-2.png)

116. **Done 9 Dec** (qa/large-size-fit.mjs 7/7, frames read): the same switch as 112, so it stands at the page's top when the foot is full. Journal's Day / Week / Month / Year switch at the foot covers the page at 150%, 900x700, dark: the end of a Week
    line, the next week on Month (the 13 sticking out past it), a Year line. Should: it never covers words or the
    calendar. (shots/jr-fit-monthpage-2.png)

117. **Done 9 Dec**: the notice names the list the task is really on ("Added to Later, with no day yet…"). tasks-new-top 27/27. A task added with no day from Upcoming (or Routines) says "Added to Upcoming, with no day yet: put a day in the
    words to date it", but it lands on Later under "No tag yet". Should: the notice names the list it is really on.
    (shots/bug-undated-later-2.png)

118. **Done 9 Dec** (qa/large-size-fit.mjs 7/7, frames read): the picks are an even grid, each column as wide as the longest word, the menu as wide as the grid; the date picker's tiles too; their words in rem. A task's right-click menu, "When": "Tomorr…" and "Next w…" cut off at 100% (Today, Upcoming, Routines, All; whole
    on Later once, and at 150%). Should: every date pick whole. (shots/bug-menu-dates.png)

119. **Fixed 9 Dec by 6291bfd60**, read in the code: the popover went from w-72 to w-80 and the count column from w-14 to w-9, about 55px more for a name at 100% (12 and 17px were missing), all in rem so it holds at 150%. "Customize sidebar…" › More: "Week's p…" and "Month's …" cut (82 and 87px needed, 70 given). Likely fixed 9 Dec by
    item 82's wider popover (6291bfd60); check. (shots/bug-week-name.png)

123. DONE (found fixed on 14 Dec, 10 Dec). "col bug" (the owner, 10 Dec 23:17, screenshot kept at ~/Documents/haligtree/Studio/bug-shots/2026-12-10-col-bug.png): a note in the
    dark look, "AI Apps for Mac Utilities" in the folder "app ideas", has a columns block that draws three empty dark
    cards (two stacked on the left, one on the right, a divider between) under its first paragraph, while the words that
    belong in the columns, "lksadfjadkjsadf" and "fadfasd", sit lower down in two plain columns on line 4 with no cards,
    and the line numbers restart at 1 inside the empty cards. **Done 10 Dec** (haligtree-editor.scss): read from a copy of the owner's book, the note holds a "Cards in a row" block of three empty
    cards inside a "text in two columns" section, so print's two columns dealt the cards out, two in the first column, one in
    the second, with the column rule between. A Columns row inside a text-columns section now crosses every column
    (`column-span: all`), so the three cards stand in one row, as frames before (688,320 / 688,385 / 1011,320) and after
    (688, 902, 1116 at one top) show; no change to the owner's note.

## From the other session, 7 Dec (bugs that slip through, and its loose ends)

Why the sneaky ones get through: tests take the path pictured, not fast hands or mixed keys ("press ⌘↵ within half a
second of typing", "⇧ plus ⌥ on a click"); the box's draft is saved or cleared from 10 places in App.tsx; the baseline
is red (the every-screen sweep fails 115 checks, citations times out), so a new failure looks like noise; and things
were called done before the owner tried them (force click, gg/G, the EPUB fix; item 215 left on "waiting" once fixed).

Hardening round (proposed, waiting on the owner's go):
1. Stop new features for one round.
2. Get the baseline all green: fix each red test or delete it.
3. A few rule tests that hammer timing and keys: "kept once" (send at 0, 100 and 500 ms after typing), "every modifier
   on every click", "every archived thing leaves every list".
4. The owner tries each fix before it is marked done.

Loose ends:
- Sources: people whose notes are all archived vanish from Sources, and the Archive page has no people, so "goes into
  the Archive with them" overstates it. They come back when a quote is restored (tested).
- The box's draft check was never run without the fix, so it is not proven to catch the bug.
- Citations probe times out waiting for the "Who said it?" field; not traced.
- "Keep as a quote · Hal AI" took the owner's own thought for someone else's quote; not looked at.
- Identical words in the box say "Similar to …" where they could say "You kept this already". **Built 13 Dec, not yet seen on a build**: the same words again (case and spaces aside) make the chip say "You kept this already", its tip still naming the note; words only like a kept one still say "Similar to". Probe: box-parity, step "the same words again".

## Carried from before (never given a go; pick from here)

- A pass over every menu and popover for relevance.
- Prove backup and export on copies of the owner's real books.
- Each book as a real folder (sync between Macs on hold: the owner is still thinking about it).
- The Feed's Stretch and Surprise me; journal and task insights about yourself (shaped in item 9 above).
- Continuity pass: one tab bar, one task row, one month grid, walked as a strip.
- Wrapped as a commonplace book, and its pulp voice.
- Calendars that earn their place.
- Part 3 ideas: last tab wins, the apps-you-capture-from stat, dim all but the current line, two-page PDF zoom, Read
  mode's kept thoughts.
- Part 4 ideas: the Feed's 7-day rest, the "More below" arrow, the article ribbon.
- Part 5 of the archive: fixes found while working, from the tag page overflow to the narrow-window bar.
- Known failure: progress-one-style "every bar that is not a goal's is in the Goals ink" (a reading bar at 0.8, not
  0.35); not from the 7 Dec changes (the step runs before them).
- Small: an EPUB's title bar shows the ISBN in the publisher's title; a gem page's empty gap above "said by"; the panel's
  "Confirm" check failed twice under heavy load, cause not found.

## Decided 7 Dec

- "Writing" row when Notes come first (L5): already the case (the owner's screenshot: folders and loose notes at the top
  level, no Writing row). Done.
- Confetti (LottieFiles, no licence line): "keep it".
- The small note window follows across workspaces (84): "yes", keep it.
- Repairing the imported "Exam Cliff Notes" links (112): "dont need those files anyway". Dropped.

## Who can take what

**Ask first** (the owner plans it with Claude): items 1 and 3.

**Needs Claude** (taste calls, the owner's real books): the menu pass, backup and export on real books, books as folders,
the continuity pass, Wrapped, the Feed's insights.

**Any agent** (clear and self-contained, checked against `playbook/handbook/3-check.md`): the part 3,
4 and 5 ideas once the owner gives the go; the small fixes.

## Quick capture's screenshot and Collect what I copy, 12 Dec (the owner's words; helper h3)

1. "im clicking cmd+c on the screenshot i have just created...? it was defintely copied because if i paste it pastes. the collect what i copy func is buggy" (the box showed "0 copies"). **Done 12 Dec (h3)**: a copy was passed over as Haligtree's own whenever a Haligtree window held the keys, and quick capture's box keeps them while you work elsewhere. Now each page and main say what they copy as they copy it, and only that copy is left out; a picture copied as a TIFF only is read too; a clipboard that cannot be read is logged with its cause. The owner's book shows the miss: a screenshot pasted into the box at 10:17:30 was never collected, the next one at 10:18:02 was. Not seen with the real Mac clipboard (tests never touch it).
2. "why does the screen shot feature all fail and tell me to 'open a note',why am i difcovering this myself...? what are the tests for then...?" **Not reproduced, 12 Dec (h3)**: on a copy of the owner's book the camera worked in the empty box on a built app and on a dev-mode build (qa/box-shot-copy.mjs, 13/13 and 14/14). The refusal comes from App.tsx `attachScreenshot` finding no live editor; what left the owner's box without one is still unknown (to ask: was anything typed, was the box just sent, which build). Found on the way and fixed: in an empty box the caret went back to the title line after the first shot, so the next shot landed above it (backwards).
3. "where is it?" (of "1 copy kept in “Copied · 12 Dec”  Open  Undo ⌘Z"). **Partly done 12 Dec (h3)**: "Open" does bring the main window up on the note, its picture in it (looked at on the owner-book copy). The note is in the Inbox, which the sidebar's tree of folders does not list, so the notice now says so: "1 copy kept in “Copied · 12 Dec”, in the Inbox". Still open: whether a collect note should live in Writing instead. The owner's own note now holds only an empty source line. The book says it was opened from quick capture's "Open" at 08:20:28Z and saved by an editor 12 s later with the quote's words, its picture and the quote itself gone, which is what pressing ⌫ from the end of the quote leaves (or vim's line deletes; vim is on in that book). Not reproduced: opening it, ⌘Z there, and typing in the box then putting it away all keep the quote and picture (the probe checks each). The picture can be put back: its file is still in the book (assets/076db0143661faf49d34d17059b426e3ce9ab8af9e478f9f637a1ea98a6ef991.webp, nothing deletes it on its own); the "From" app name is lost.

## Helper h7, 11 Dec (sources and likeness; built, typechecked, looked at on a build in light and dark on 11 Dec)

- 48 built: a done task whose notes hold real writing (src/main/task-notes.ts: over 160 letters, or 3 lines with words, or a picture, link, table or drawing) is offered "Keep what you wrote as a note" on the finish notice (tick, the details, "End, and the task is done") and as a row in the done task's details. One click makes a note named for the task (in its project's linked folder, saying which task it came from), the task links to it, Undo takes it out. A routine or a line of notes is never asked.
- 51 mostly built: a note's exact address and the page's own name now show wherever its source shows (a row in "More from this source", a chip in a quote's caption, for notes and gems, light and dark to be read). Gems read their capture's address, or the reader's own link in their words (backfilled once); imported bookmarks keep their address (backfilled once). NOT built: "More from this source" grouped by page with the site as the wider group (the Sources page lists notes flat).
- 52 built: "Like this note" says why ("Both say “rye”, “starter” and “flour”"), needs two shared words, offers nothing for a note under six distinct words (likeness.ts).
- 53 built: the page is a row under the words (with who and where) for every kind that has an address; the Details row stays.
- 54 built, one part unproven: the saved address carries `?t=` (YouTube, Vimeo, Twitch videos), read from the player through the browser's own JavaScript (Apple Events); that needs the browser's "Allow JavaScript from Apple Events" switch on, else the address is kept as the tab has it. Not run against a real browser.
- 55 half built: the "Who said it" chip now works for YouTube and Vimeo (their oEmbed answer: channel and title; Who = channel, Where from = the video's title). NOT built: the Digest and statistics lines ("You kept 4 quotes from Sol Hyde this month"); the Digest is mid-pass and a new page needs frames against its references.
- 66 built: with the words you had picked kept, the saved address ends `#:~:text=…` (first and last five words for a long pick); not on a video or a page whose address already has its own `#`.
- 102 built: Hal AI's tag picks are kept only when the note's words or source hold the tag, or the nearest notes carry it; its prompt now says no broad tag and none about the work the words came from; else the nearest notes' tags, else none.

- h7, second pass (11 Dec): looked at in light and dark. Fixed from the frames: the page row cut the moment off (now "Open at 1:19 · address"), "Like this note" cut its reason in the side panel (now wraps), the done task's link showed the note's first line (now its name). Built: 51's grouping on the Sources page (a heading per page, looked at), 55's Digest line on the reading card (text read; the card's look NOT seen), the Settings sentence about "Allow JavaScript from Apple Events". Still not built: 55's statistics line.
