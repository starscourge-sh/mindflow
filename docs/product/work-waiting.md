Copied from the live work list on 23 Nov 2026. From now on this file is the source of truth: keep it current (see AGENTS.md, "Keep the handover true"). Claude mirrors it to a web page for the owner.

# Handover, 27 Nov 2026 (the owner is away until their limits reset)

The owner's call on 27 Nov: finish three things, put everything else on ice.

**Finish (the only open work): all three DONE and merged 27 Nov. Nothing open; everything below is on ice until the owner says.**
- DONE 27 Nov (desk merged). Desk stage two (items 80, 83): Calm / Balanced / Present, recording when a call starts. Branch `worktree-agent-aedfc4bd7df518136` (worktree `.claude/worktrees/agent-aedfc4bd7df518136`). Every probe passed (sticky-drag 22/22, desk-tabs 14/14, desk-pill-glass 19/19, call-starts 8/8, sticky-keys 15/15, card-minus 9/9) except desk-level, now fixed in aad9b455c (arrow keys stepped from the saved setting, not the focused tile). Retest desk-level + settings-walk, then merge.
- DONE 27 Nov (8158056ce), calendar commits left out. Share spread (item 96): a note shared as an open book. Branch `worktree-agent-a8c8ca76071487846`. Passes gestures 145/145, no-flash 44/44 (the header jump fixed in ui.tsx FitActions), page-edges 38/38. cal-add fails 19 on it: the branch also carries a calendar change (month-plan.tsx runOutside, item 59, which gained no frames) and a cal-add probe change; compare with cal-add on main, and if main does not fail the same, drop those two calendar commits (58a089cd9 and c5cbfee8e) and merge the rest.
- DONE 27 Nov. Missed asks (item 110): quick capture's click-away MERGED 27 Nov (4b81f7690, look-up-and-away 7/7). Left: the fold-all button leaves a folder open (qa/side-folds 3 of 9 fail on main), helper a36998c29c76dfd0f fixing. Was branch `missed-asks` (worktree `.claude/worktrees/agent-a36998c29c76dfd0f`). The lit word and the fold-all button were already built; quick capture now closes when you click another app (src/main/index.ts). Probe qa/look-up-and-away.mjs (7/7 for the helper). Test with look-up-and-away, side-folds, box-parity, then merge.

**On ice (do not start until the owner says):**
- The Map at 10,000 notes (106): branch `map-10k-done` (worktree `.claude/worktrees/agent-ae26bf3c3b2cc06a5`). Opens in 341 ms (was 627), 9 of 11 checks pass; fading in and zooming still one frame in twenty late. Rebased on main its build runs out of memory (4 GB heap, `electron-vite build`), while main builds in 22 s: find what in graph-canvas.tsx / map-layout.worker.ts blows up the bundle before anything else.
- New idea from the owner (27 Nov), item 124 below: Sources and People on the Map.
- The look-pass branch (`worktree-agent-a011e8bc23808b008`, items 91, 92, 93, 101, 107) with the "Jun" label fix on top (`a8c8-stats-jun`): 3 of its 4 failing probes fixed there, context-menu still stops on a tag token (same on main).
- Everything else below not marked done.

**Accepted as is:** long notes (42): the shelf's longest real note opens in 168 ms; the owner: "this is acceptable".

# The one list (rebuilt 26 Nov 2026, 23:55)

Every ask still open, from every list before this one (the 25 Nov list, parts 1 to 5 below, BACKLOG.md, the Missed Asks of 6 Nov, and every message from 24 to 26 Nov). One line each. Update the status in place the moment it changes: a merged item says "done" with the date and commit; an item merged but never looked at by eye says "on main, not seen". Nothing leaves this list without a status.

Status words: **done** (date, commit) · **on main, not seen** · **branch** (name) · **working** (who) · **queued** (next free helper) · **needs your OK** · **on ice**.
Helpers on 26 Nov night: H1 the four leftovers · H2 editor · H3 files, reader, Feed · H4 calendar, journal, desk · F the folder branch.

## Tonight (26 Nov)

- 1. Gem page: hint over words, "Also in Review" at body size, blank related cards, tall pictures over everything | **done** 26 Nov, 384499277..2b56a7f38
- 2. Folder lists: the same folder looks different unfolded vs opened ("breaks continuity") | **done** 27 Nov, fold-continuity merged (c68556a22): folder-tree-drag 14/14, groups 88/88, folders-look 16/16, page-edges 38/38
- 3. Today's three: a ghost of the task in the slot, the three never move | **done** 26 Nov, Tasks merge d795484d9
- 4. Permissions panel like Rex | **done** 26 Nov, fcd6300c8
- 5. Wrapped's last page: the Settings book, a cloth colour per week, month, year | **done** 26 Nov, 8467e9ba0
- 6. Wrapped: the app behind blurred, frosted, still visible | **done** 27 Nov: dimmed 60% and blurred again around the card-in-card (601d936aa)
- 7. Wrapped: one backdrop per cadence; Grainient exactly like reactbits.dev | **done** 27 Nov: Grainient at full strength inside the card (601d936aa)
- 8. Wrapped offer: a postcard like the milestone card, at the right | **done** 26 Nov, 550b9da1c; notices step left of it 27 Nov, a313f7e5c
- 9. The gull never pauses on a page turn | **done** 26 Nov, c2948f26c (wrap-alive 9/9)
- 10. The water lines ripple | **on main, not seen** (c2948f26c; frames being taken)
- 11. The sun glows | **on main, not seen** (frames being taken)
- 12. Settings crash "Rendered more hooks" | **done** 26 Nov, 25c482c2a
- 13. "More from this source" narrower than the links above | **done** 26 Nov, 837bd65cc
- 14. A page opened from under an unfolded folder opens in place | **done** 27 Nov, fold-continuity merged (c68556a22): folder-tree-drag 14/14, groups 88/88, folders-look 16/16, page-edges 38/38
- 15. "Pop in rule" on the folder cover's picture button | **on main, not seen in your setup** (qa/cover-popin 7/7 passes; your screenshot's state not reproduced)
- 16. Table menu: stray dots, "Toggle" | **done** 26 Nov, cd692e028
- 17. Tables full width until changed | **done** 26 Nov, 50b4e636b
- 18. Graph: border radius 0 | **done** 26 Nov, a89a6f294
- 19. Graph full screen "first draft looking slop" | **done** 26 Nov, a89a6f294
- 20. Works cited vs mentions width; the note's foot set apart (grain) | **done** 26 Nov, one-column merge 1771fb22f
- 21. Home: parts on different widths | **done** 26 Nov, 1771fb22f
- 22. A hard rule: measure page width for every new part | **done** 26 Nov (memory one-page-edge, helper-rules.md, qa/page-edges.mjs)
- 23. Apple pass on the onboarding | **done** 27 Nov, a671fd083 (welcome-steps 27/27, permissions 10/10)
- 24. "Make a list of all unfulfilled requests and go through them" | this list

## 27 Nov, after midnight

- 113. Permissions: Documents folder too ("doesnt hali also need documents") | **done, not seen** 27 Nov, 6fa4c36df
- 114. Files: the Books shelf "did not revert to how it looked before with the books behind it" | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 115. Goals in the list column: the two "Needs you now" cards squeezed, titles one letter per line | **done, not seen** 27 Nov (27 Nov): two cards a row only when the list itself is wide
- 116. Calendar week: the all-day lane's grain sits over the "00:00" now-line label | **done, not seen** 27 Nov, bc6e239dd
- 117. Calendar: "controls being centred on a page like this feels unnatural" (toolbar centred) | **done, not seen** 27 Nov (27 Nov): the bar spans the grid, tabs left, "New event" right
- 118. Month grids: the grain belongs on the current month's days, not the other months' | **done, not seen** 27 Nov, 67194ab8f
- 119. "When opened from a collapsed note, open in place" (repeat of 14: "we spoke about this") | **done** 27 Nov, fold-continuity merged (c68556a22): folder-tree-drag 14/14, groups 88/88, folders-look 16/16, page-edges 38/38
- 120. PDF reader: the "New" button and the ↓ arrow sit over the info panel's rows | **done, not seen** 27 Nov, d8e82c4b5 ("New" kept off the PDF reader)
- 121. Wrapped: "card in card": the moving backdrop inside an outer card (the slider), the paper page inside it | **done** 27 Nov, merged 601d936aa (wrap-book 16/16, wrap-alive 9/9, wrap-first 50/50)
- 123. A task named with a possessive date ("next month’s vote") loses those words to a date | **done** 27 Nov, merged 6807c4bff
- 122. Wrapped arrives, never pops in: "similar to onboarding, it should start with a user being able to see the background, full screen, doesn't even realise it's there, then something arrives", as Arc does | **done** 27 Nov, merged 601d936aa (wrap-book 16/16, wrap-alive 9/9, wrap-first 50/50)

## From 24 to 26 Nov, still open

- 25. Folder over folder drop "impossible", a race | **done** 27 Nov, fold-continuity merged (c68556a22): folder-tree-drag 14/14, groups 88/88, folders-look 16/16, page-edges 38/38
- 26. A task dropped on a task makes a subtask everywhere | **done** 26 Nov, Tasks merge
- 27. One Archive (yes go, 24 Nov) | **done** 26 Nov, 46d0e3392; repairs your book once on first start (backup first)
- 28. Folder page tree lines: trunk off-centre, twigs short, last curls | **done** (checked 27 Nov): the folder page and sidebar draw one tree; trunk within 0.3 px of the icon centre, same 3.5 px corners; the 08:20 note predates 878263e02
- 29. Projects at scale: ⌘A ⇧⌘M, merge, fold all | **done** 26 Nov, Tasks merge
- 30. Settings' 7 doubtful rows | **done** 26 Nov, fbf493f20 (2 cut, 5 kept)
- 31. Sidebar rows under the traffic lights at 560x400 | **not a fault**; the sweep now guards it (merged)
- 32. "Maximum update depth" while typing a capture | **not reproduced**; qa/capture-long-typing.mjs guards it (merged)
- 33. Sticky guide lines move while aligning | **holds**; qa/snap-guides.mjs 30/30 guards it (merged)
- 34. ⌘K remembers what you open (frecency) and speed | **branch** worktree-agent-ad5ff5cd6f5921191, in test
- 35. A Year page edge fix | **done** 27 Nov, c81bc207a (page-edges 38/38)
- 36. A #tag's day lands on its tasks | **done** 26 Nov, Tasks merge
- 37. Wrapped: Grainient, Silk and Blinds as React Bits ships them | see 7

## The older queue, still open

Tasks
- 38. Board cards carried in the one drag look (12 Nov) | **done** before (df1cca559, 13 Nov): board cards already use carry.tsx's card
- 39. "Write out my day" and the list as one (8 Nov) | **done** 27 Nov, merged 6e323009e
- 40. The ticked-task flicker; "Make it a task" lag (210-244 ms vs 100) | **done** 27 Nov, merged 6e323009e

Editor (H2 working)
- 41. React blocks drawn twice on open | **done** 27 Nov, editor branch merged (each block draws once, 20/20)
- 42. Long notes open in 150 ms ("Exam Cliff Notes" 0.8 s) | **done** 27 Nov, merged b4bed411d: any note that would miss 150 ms opens on its first screen; the shelf's 89 KB note 168 ms, accepted by the owner ("this is acceptable")
- 43. Every slash command validated | **done** 27 Nov, editor branch merged (every slash command, 60/60)
- 44. Break the editor as an Obsidian user would | **done** 27 Nov, editor branch merged (Obsidian paste and habits, 24/24: frontmatter to properties, embeds, %% comments)
- 45. Properties beside the page / above the text, a setting | **done** 27 Nov, editor branch merged (Properties beside the page, 8/8)
- 46. Blocks side by side, columns | **done** 27 Nov, editor branch merged (columns: delete from the grip, resize strip on the gap, 14/14)
- 47. "nugget" still in about 174 files: one name per thing in code | **branch** worktree-agent-ab39f290ba94abad8, waiting for test ("nugget" left only in database names and stored values)
- 48. Typing sounds ("a deep full thock") and a session target line on Today | **done** 27 Nov, merged with the long-note branch (b4bed411d); video-live-text 16/16, typing-target 6/6
- 49. Citations: Zotero, CSL styles, footnote modes, Word export with live fields | **done** 27 Nov, citations branch merged (citations 50/50: APA/MLA/Chicago, footnotes/endnotes, Zotero, Word export; one "Add a work" button)
- 50. Kinds and dates: custom kinds from tags, date ranges, "Dated this day", "@" makes a page of a kind, scrapbook look | **done** 27 Nov, citations branch merged (kinds-dates 11/11)
- 51. Obsidian CEO video: a 1 to 7 rating and its page, a random note button, rhythm pages, unwritten links | **done** 27 Nov, citations branch merged (rate-wander 9/9)
- 52. "How I got here" trail | **done** 27 Nov, citations branch merged (came-by 8/8: only followed links count)
- 53. The essay: a monthly "let go", one pinned "what" note | **done** before (7989bb81c, b1397229b)
- 54. Copy text from paused videos (Live Text) | **done** 27 Nov, merged with the long-note branch (b4bed411d); video-live-text 16/16, typing-target 6/6

Review and study
- 55. A question asked from a deck opens far from it | **not reproduced**; "Delete deck…" hangs from the deck, merged 6e323009e
- 56. Review skills pass | **done** 27 Nov, merged: 11 Review faults fixed (review-walk 23/23, deck-counts 17/17)

Calendar and Journal (H4 working)
- 57. Check back opens the day box at once | **done** 27 Nov, merged (calendar branch; calendar-keys 9/9, box-glance 150/150)
- 58. gg and G in Calendar and quick capture | **done** 27 Nov, merged (calendar branch; calendar-keys 9/9, box-glance 150/150)
- 59. Calendar scrolling, no frame over 16 ms | **on ice**: no frame gain from the one change tried (kept on branch a8c8-with-calendar, not merged: cal-add failed 19 with it)
- 60. Calendar at 560x400, a new event | **done** 27 Nov, merged: N in Month at 560x400 draws the draft on its day
- 61. Calendars that earn their place: tag picks colour, event shows notes and recording, where time went | **done** 27 Nov, merged: an event shows its recording (mark in the block and chip, on its page, a Journal button); tag colours were already built
- 62. Journal and task insights about yourself | **done** 27 Nov, merged (calendar branch; calendar-keys 9/9, box-glance 150/150)

Home and Feed (H3 working)
- 63. Feed: Stretch and Surprise me | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 64. A review card in the Feed unmistakable | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 65. Save preview in the Feed | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 66. Feed leftovers: brand logos as huge heroes, tall app screenshots, tasks shown as notes | **done** 27 Nov, merged: checklist-heavy notes leave the Feed (4 of 1,024 in your book)

Files, PDF and reader (H3 working)
- 67. Two highlights on one line turn muddy and list twice | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 68. Book covers white on dark pages | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 69. Reader window: links go to the main window, Back can't return | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 70. PDF speed: forced layouts, rail virtualising | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 71. PDF laser pointer | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 72. YouTube thumbnails, a copy of link pictures kept | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 73. Word, .bib, EPUB import | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 74. Anki decks into "Anki" | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 75. Web reader keeps links whole and pictures true | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 76. Clear saved pages' pictures (setting) | **done** 27 Nov, merged (files/reader/Feed branch; every probe passes)
- 77. ⌘K "Copy link" for the reader | **done** 27 Nov, merged 6e323009e
- 78. Article ribbon on the section you were reading | **done** before (b2de0f658)

Wrapped
- 79. Hand-written pulp lines when the model fails or is missing | **done** 27 Nov, merged with the long-note branch (b4bed411d); video-live-text 16/16, typing-target 6/6

Stickies and floating windows (H4 working)
- 80. Desk revamp stage two: one stack, forward at a pause, Calm / Balanced / Present | **done** 27 Nov, merged: Calm / Balanced / Present in one Settings choice; goal cards come out only at a pause; desk-level 5/5, sticky-drag 22/22, desk-tabs 14/14
- 81. Stickies against the reference video | **working** (desk helper): building the strip that grows into tabs, upright tabs, "+" for a new note, swatches/Delete/Complete on the foot; your 25 Nov choices kept
- 82. "Click wallpaper to reveal desktop" pulls the pill and stickies off | **done** 27 Nov, merged (stationary windows; check on your Mac by clicking the wallpaper)
- 83. Recording starts when a call starts: Ask / By itself / Off | **done** 27 Nov, merged: "When a call starts": Ask, By itself or Off; call-starts 8/8, meeting-record 36/36
- 84. The small note window follows across workspaces | **needs your call**: on 16 Nov you asked it to follow you across workspaces, which it does now; keep that?
- 85. Quick capture glance tabs for Calendar and Review | **done** 27 Nov, merged (calendar branch; calendar-keys 9/9, box-glance 150/150)
- 86. box-morph waits forever, frames before first paint, 8 ms polling, cards lost on a locked Mac | **branch** worktree-agent-aedfc4bd7df518136: blank first frames hidden, drag poll replaced by move events, the lost corner card fixed; in test

Settings
- 87. Settings skills pass | **done** 27 Nov, merged: 4 Settings faults fixed
- 88. Choose what the selection bar shows, from ⌘K | **done** 27 Nov, merged 6e323009e

Onboarding and sandbox
- 89. Rebuild the test book from all your books | **done** 27 Nov, merged: the test shelf rebuilt from read-only copies of all 4 of your books
- 90. Own keycaps in the welcome | **queued** (may be moot after 23)

Look, app-wide
- 91. Every menu, context menu and popover for relevance | **branch** worktree-agent-a011e8bc23808b008, in test
- 92. Continuity pass: one tab bar (Review, Stats), the strip walk | **branch** worktree-agent-a011e8bc23808b008, in test
- 93. One-app pass: one type rule, one card material, one tab switch, one time-chart | **branch** worktree-agent-a011e8bc23808b008, in test
- 94. Animation audit, then narrow windows at 390, 560, 820 | **done** 27 Nov: three motion faults fixed, Review's year fits at 560 (no cut month names found anywhere at 560); the frames walk of every page still **working** (scroll helper)
- 95. The painting breathes, a slow drift | **done** before (3a16410b7, 11de54047)
- 96. Share spread, colours from a picture | **done** 27 Nov, merged 8158056ce: "Share as picture…" on any note, quote or gem opens a book spread (picture left, words right, colours from the picture); gestures 145/145, no-flash 44/44 (the header no longer jumps 30px as a page opens)
- 97. Progressive blur at a view's foot | **done** 27 Nov, merged: one soft blur at every pane's foot; nothing rests under it
- 98. "Another picture" does nothing on a page with its own cover | **done** before (4416d2366, 25 Nov): hidden on a page with its own cover
- 99. Goals rows as one island like Month's | **done** 27 Nov, merged 6e323009e
- 100. The sidebar toggle somewhere that suits a phone too | **done** before (ea1c823d5): the toggle sits on the sidebar's own top edge, ⌘B

Other
- 101. The popover freeze (floating-ui walking scroll parents) | **partly** (branch worktree-agent-a011e8bc23808b008): page-wide :has() rules and editor tips' scroll listening removed; the freeze never reproduced
- 102. Your own handbook, after the rule clean-up | **queued**
- 103. Backup: a full iCloud, pictures in backups and exports, proven | **done** 27 Nov, merged: a restored book keeps its pictures (backup-trust 24/24, export-trust 15/15, byte for byte); errors say the real reason
- 104. The Mac's powers: "Who said it", context on capture | **done** 27 Nov, merged: a quote typed over a web page offers that page's named author ("Use it ⇥"); box-who 13/13. Where you captured from was already kept
- 105. Meetings: same person, live line highlight, mic switch | **done** 27 Nov, merged (c390ae60a): "Same person as", the microphone picker; Sources person menu "Copy link" and "Move to the Bin"; meeting-record 36/36, meeting-sound-from 15/15, source-person-menu 7/7
- 106. The Map at 10,000 notes | **working** (Map helper)
- 107. "What Haligtree can do" feels sluggish | **branch** worktree-agent-a011e8bc23808b008, in test
- 108. Three transcripts: insights, then an artifact | **queued**
- 109. 20 more public-domain landscapes | **done** 27 Nov, merged: 20 public-domain landscapes added, 57 in all
- 110. Missed Asks: the word stays lit while its Wikipedia card is open; windows left after a hard quit; quick capture closes on click-away; a fold-all button atop the sidebar; three code simplifications | **done** 27 Nov: the lit word was already built (look-up-and-away 7/7); quick capture closes on click-away (4b81f7690); fold-all now folds Tasks' sub-projects too (side-folds+book 9/9); earlier: crash-left windows, one name formula, one Esc rule
- 111. Old test checks to update; probes known to fail (one-drag's 10, gestures' 2, no-flash's 1) | **partly** 27 Nov: gestures passes (145/145) and no-flash open:task passes (44/44); cal-add fails 1-4 on main when its picked day sits below the month view (probe); one-drag would not fail when split
- 112. Imported notes with broken picture and YouTube links ("Exam Cliff Notes") | **needs your OK** (writes your data)

Waiting on you (not asks): Desmos extras and "Explain this graph"; Shiki for code; delete "Nebulous"; fetch Fandom pictures; tags page revamp's scope.
On ice: sync between Macs; book folders taking edits back in.

---

# Earlier lists (kept for their detail; their open items are all in the one list above)

# The work waiting

Everything asked for and not yet done, everything queued, everything pitched and approved, and the ideas to action. Written 22 November 2026, to be worked through when the limits reset. Order inside each part is the order I would build in.

Tags: **[go]** approved to build, **[priority]** do first, **[done]** finished (date given).

## Who can take what

Split 23 Nov, so another agent can carry on. "Any agent" means a general-purpose agent with no chat history, given the playbook (`playbook/`, a link to `../playbook`) and the app's AGENTS.md. The details of each item are in the parts below.

**Needs Claude** (taste calls made across many sessions, your real books, or a design still being settled):

- The handbook clean-up and the rules that feed it (in progress).
- Continuity pass: one tab bar, one task row, one month grid, walked as a strip.
- A pass over every menu and popover for relevance.
- Wrapped as a commonplace book, and its pulp voice.
- The insight feed's Stretch and Surprise me; journal and task insights about yourself.
- Each book as a real folder. (Sync between Macs is on hold: the owner is still thinking about it.)
- Prove backup and export on copies of your real books.
- Calendars that earn their place; the ideas from the Obsidian video and the "deleted everything" essay.

**Needs you** (a choice or an OK first): repairing imported notes whose Obsidian picture embeds and YouTube links were stored broken ("Exam Cliff Notes" holds 550 such links; the export now writes them as plain words, but the note itself is unchanged until you OK a one-off repair, which writes your data); the new name for Apple Intelligence; deleting the stray "Nebulous" review from your book; fetching Fandom pictures; Mac-only or a phone for sync.

**Any agent** (clear, self-contained, checked against the handbook):

- **[done 24 Nov]** Tags added in Properties stay out of the note's words; the Tags row ends in "+".
- **[done 24 Nov]** Premium export (the spec in part 2).
- **[done 24 Nov]** WordNet offline.
- **[done 24 Nov]** The opt-in MCP server.
- **[done 24 Nov]** Snapshots you can open and restore; deleted books: bring back and clear.
- **[done 24 Nov]** The chip-to-sticky growth, smoother; sticky tape cut off while growing.
- Part 3: last tab wins, the apps-you-capture-from stat, dim all but the current line, two-page PDF zoom, Read mode's kept thoughts.
- Part 4: the Feed's 7-day rest, the "More below" arrow, the article ribbon.
- Every item in part 5 (fixes found while working), from the tag page overflow to the narrow-window bar.

## 0. The 25 Nov list (35 items, "take the wheel")

The owner's screenshots for it were copied to the session scratchpad (`shots25/`, named by time); the words are below in short.

- **[done 25 Nov]** 2 menu second lines smaller and grey, icon on the first line · 6 the freeze was a dev hot-reload stall · 11 ⌘Z keeps the newest 50 steps after the notice goes (`qa/undo-later.mjs`) · 14 sidebar folders draw as folders, projects as checklists, icon stays on hover · 15 Calendar's side panel slides out from the left edge, pin to keep it · 17 "/" lists blocks only; Settings › “Files in the / menu” · 18 graph and drawing blocks: note-panel corners, one tool island, gliding zoom · 19 Writing help menu in two islands · 21 Feed: context line only when it adds something, bare links clickable, "Read later" last · 22 faces fade to colour; Goals rows plain like Month's Keep or drop · 23 Journal cover: "Change cover" (painting or your own picture) and "Reposition" · 24, 25 ⌘K preview fades · 26 tips and popovers fade and grow, no wipe · 27 "Sandbox" on the glass sticky's tape · 28 sticky buttons no tips · deleted Mac Calendar events leave Home on focus · 29 panel labels start at the top, quiet ↵ key · 34 reminder card in the app's popover look.
- **[done 25 Nov] Tasks:** 1 (indent line while resting on a task), 3, 4 and 5 (project and tags on each row, Todoist style), 7, 8, 9, 10, 12 (folded "Done" part), 13 (options that did nothing hidden or fixed, app-wide), 16 (date and priority quick rows in the task menu), 21 (empty project page), 26 (the (i) on the heading), 30, 35 (a subtask is a full row).
- **In progress:** 32 the drop's landing (frames show one frame of old offsets and a card that vanishes; fixing in sortable/carry).
- **Not fixed:** 28 sticky guide lines that move while aligning (needs a real window drag); 33 "Maximum update depth" while typing in the box (not reproduced; windows now log where they broke to main-errors.log).
- **Answered only:** 20 Desmos-style graphs (have: several formulas, implicit curves, sliders; missing: points, tables, inequalities, polar; "Explain this graph" would be one Writing help row, about a day); 31 shadcn code block (don't adopt; add a file name row and line numbers to ours).
- **Leftovers:** Feed brand logos as huge heroes, tall app screenshots, tasks shown as notes; "Another picture" does nothing on a page with its own cover; Goals rows not yet one island like Month's.

## 1. Approved today: go

You said "yes to all". These are the biggest; they change how the app is organised.

1. **[go] Tasks get projects, out of folders.** Projects live inside Tasks. They must not feel lacking next to folders and groups: nesting with tree lines, groups inside a project (drop a task on a task, ⌘G and ⇧⌘G), drag to reorder and to move, colours and icons, rename in place, right-click menus, counts, fold and unfold, star, archive, the same feel as folders today. Folders stop holding tasks; existing tasks in folders move to a project of the same name.
2. **[go] Folders becomes "Writing".** One place: folders, pages and gems side by side at one level, as in Apple Notes. No "Not in a folder" row; loose things sit at the top level. A "Recent" view lists every page newest first, grouped by date. The old Writing list goes. Every mention of Writing and Folders (sidebar, ⌘K, Settings, welcome, help, probes) updated.
3. **[go] Old captures leave the Inbox on their own.** Untouched for 30 days (your choice in Settings, with Off; the setting says how many captures would move now, before you change it), a capture moves into the existing Archive page, inside its own folder there, "Older captures" (no new page; asked 22 Nov): still searchable, still in the Feed's pool, never deleted, "Bring back" on each, and a capture you archive yourself stays outside that folder. Home says "12 new this week · 129 resting in Older captures", not "141 wait".
4. **[go] Settings › Books: the open book apart.** In progress now: a compact lead above the list, the others in the panel. New hard rule saved: the current item always stands apart.

## 2. Your new list: to action

1. **A pass over every menu, context menu and popover**: is each line relevant and up to date, one action one home, no sparse menus, no stale words.
2. **[done 24 Nov] Export that feels premium.** Leaving should feel like a gift, good enough that people try the export in Obsidian just to see it. Markdown with front matter, folders as folders, links and backlinks kept, pictures and files beside the notes, gems and their source notes linked both ways, highlights kept with their source. Review cards: one file per deck, each card a collapsible callout (question visible, answer folded). A readme at the top explaining the export. A preview of the export before saving. The JSON beside it is still the whole book. The live copy is now “Book as a folder” (item 13).
3. **[done 24 Nov] The chip-to-sticky expansion, smoother.** One surface, one spring, and the card stops at its own size: the spring's give no longer stretches it. The tape stays hidden until the opening has cleared it, so it is never shown cut.
4. **The sandbox's Wrapped becomes the standard Wrapped**, then:
   - a choreography pass on every card so it reads made by hand, not generated;
   - easy stats it misses: words written, longest writing streak, busiest hour, most-used words, longest note, pages finished;
   - journal stats people who journal love, obvious and not: days written, longest run, the word that came up most, mood words over the weeks, what you wrote about most on Sundays, the first and last line of the period;
   - lean into the authentic, human, book feel of Haligtree: paper, ink, the book's own card, your own words quoted, less neon.
   - **make it feel like a commonplace book** (asked 22 Nov): the year read as pages of your own book, not a stats reel. Your best lines copied out as if by hand, with where they came from; the sources you drew on most, as a reading list; the themes you kept returning to, as headings in an index; a thought of yours next to the passage that sparked it; margins, rules, foil and the book's own cover at start and end.
5. **Your own handbook for building apps** (asked 23 Nov: "where is my reference"). The app playbook (~/.claude/skills/app-playbook) and the Studio folder are written for Claude: rule fragments, dated lessons, briefs and memory. Keep them, but make one folder that is yours: a plain handbook you can read, point at and put on git as a repeatable process. Four chapters, each short and in order: how an app is built (the standard, the look, the parts), how it is tested (who the tests are for, what runs when, what never happens), how it is checked before it ships (the eight-question gate, the continuity walk, the screenshot sheets), and how it is improved (the oversight review, the work list, lessons folded back in). Plain English, no dates or session notes in the body, one index page, and the Claude files pointing to it rather than the other way round. **First, a clean-up** (asked 23 Nov): go through the playbook, taste, interaction, mistakes, helper rules and memory files, merge the rules that say the same thing, cut the ones that no longer hold or only restate another, and tighten each to a line or two. The handbook is written from that trimmed set, not from the pile as it stands.
6. **Continuity pass: one look for one kind of thing** (asked 23 Nov, "does it feel natural and continuous"). One tab bar everywhere (Review's "Decks / All cards / Stats", Stats' "At a glance / Your month / Your year", the Journal's "Day Week Month Year ← → Today" and the Calendar's are four designs today). A task drawn by the same row in Tasks, the Journal's "Today's tasks" and the Calendar (today the Journal's is bold, says "Today, any time" and has no numbers or date chips). One month grid for the Journal's month and the Calendar's month (rounded tiles and "Mo" against a lined grid with "Mon" and week numbers). Walked as a screenshot strip from each neighbour, as a newcomer and as a power user on keys.
7. **[done 24 Nov] Tags added in Properties stay in Properties** (asked 23 Nov). Adding a tag from the Tags row, or with "Add a tag…" on one note or a selection, used to write it into the note's body, so every tag showed twice. The tag stays on the note: the words are left untouched. The row ends in a quiet "+", not an open "tag" field, until clicked.
8. **Rename "Apple Intelligence" in the app to its own name**, a HAL or TARS-like name (to choose: "Hal" was the working idea). Where a limit or a requirement is shown, say it runs on Apple Intelligence.
9. **The insight feed, the rest of it.** Resurface, Connect and Reframe are built. Still to build: **Stretch** (the less obvious implication, or the question a note raises and does not answer), then **Surprise me** (every card shows its source notes, marked app-made; facts only from your notes or Wikipedia, never the model's memory). A finite batch of 7 to 10, made when the Mac is idle and charging, "That's all for today".
10. **[done 24 Nov] WordNet, offline.** In order: word families in search ("decide" finds "decision"), define a word anywhere (select it, or "define ephemeral" in ⌘K), save a word to your book. Then thesaurus by sense, broader and narrower words. The database is Princeton’s WordNet, on this Mac, and the entry says “WordNet. Copyright 2006 Princeton University.” The licence file ships with it.
11. **[done 24 Nov] MCP server, opt-in.** Off until switched on, read-only, never private notes. Settings › Other apps shows who connected and what each searched or read, and says when a private note was refused. It listens on this Mac at 127.0.0.1:47321.
12. **Journal and task insights about yourself**: moods over time, what you keep returning to, what you write about versus what you do, this time last year. Every insight quotes the lines it is built on; no diagnoses or labels; on-device only, never MCP; a clear switch. Lives in Wrapped or a monthly review.
13. **[one-way step done 25 Nov: “Book as a folder” in Settings, qa/book-folder.mjs; edits coming back in: ON ICE 26 Nov, the owner said "put this on ice"] Each book is also a real folder** ("file over app", from the Obsidian CEO vault video). ~/Documents/Haligtree/<book>/ kept current as you write: your pages at the top, folders as folders, Journal by date, People, Library (articles, PDFs, highlights), Gems, Decks (one file per deck, cards as folded callouts), Attachments; titles as file names, links as [[links]], properties in front matter. Grows out of today's "Markdown copies" setting (captures only, named note-N.md). One-way first: the app writes, the database stays the truth. Later: a note's words edited in Obsidian come back in, with a notice. Doubles as the premium export. A file deleted in the folder deletes nothing in the book (the app writes it back); once edits come back in, a file deleted outside sends its note to the Bin with Undo, never gone.
14. **[done 25 Nov, two parts unproven] Prove backup and export can be trusted.** (Every copy is now read back and counted against the book; Settings says when it was checked; exports and restores land under a temporary name; qa/backup-trust and qa/export-trust pass 20/20 and 14/14. Unproven: a full iCloud (macOS gives no sign), and pictures in backups and exports (the test book has none).) A real person's journeys, end to end, on a copy of a real book: make a book, write for days, check each day's copy opens and holds every note, page, gem, card, highlight, picture and review; delete a note, restore it from a copy; restore a whole book from a copy and compare it row for row with the original; export, open the folder in Obsidian, check every note, link, picture and deck is there and readable, and count them against the book; pull the plug mid-backup and mid-export and check nothing is half-written; a full iCloud or a read-only folder says so plainly. Settings shows when the last copy was checked, not only made. Nothing in the app may claim safety it has not proven.
15. **[done 24 Nov] Snapshots you can open and restore.** Settings › Import and backups lists each daily copy with what it held ("24 Nov · 137 notes, 20 pages"). Open one to read its notes. Nothing is written until "Bring back" copies one note into the open book, with Undo. "Restore as a new book" puts the copy on the shelf beside the open book and never over it. The sandbox refuses that restore, so a test never writes the real shelf.
16. *(Hidden on the live page; replaced by the done item "One rule for deleting books" in part 5.)* **One rule for deleting books: never your last one.** Today My book and the open book can never be deleted. Instead: the open book's "Delete…" opens another book first, then deletes it; My book is copied whole to deleted books like any other, then its notes leave and it goes from the shelf (its files sit in the app's own folder beside what every book shares, so only its own are removed); the last book left says "Your only book: make another to delete this one". After the backup and restore checks.
17. **[done 24 Nov] Deleted books: bring back, and clear.** Settings › Import and backups lists each deleted book with its size. "Bring back" puts it on the shelf as its own book, never over the open one. "Hold to delete" removes that copy for good. A copy older than 30 days is cleared when the list is read. The sandbox refuses the bring-back, so a test never writes the real shelf. Undo on the "is deleted" notice brings that book back onto the shelf.
18. **From the same video**, for the underlying need: link the first mention of anything, even before its note exists (an unwritten link you can fill later); a person's or film's page lists every note and meeting that mentions it; a 1 to 7 rating on anything (7 life-changing, 4 neutral, 1 harmful), and a page of everything rated; your own thoughts kept apart from things outside your world (people, films, books); a random note button, then follow its links; a rhythm the app can offer: every few days gather what stood out, a weekly page of to-dos, a monthly look back at those, a yearly look back with his 40 questions.
19. **Calendars that earn their place** (asked 18 Nov: "what exactly is the synergy between calendars and everything else"). Built since: a calendar can keep its notes in a folder, and a goal can show its sessions on a calendar of its own. Still to do: a tag that picks a calendar's colour; "Tasks" and "Study" set apart from your real calendars under My calendars (they are switches, not calendars); an event shows its notes and its recording on it; a Journal day lists that day's events, each one tap from a note about it; Today shows the next event with "Write a note about it"; the week and Wrapped say where your time went, by calendar.
20. **[on hold 25 Nov: the owner wants to think more about it first; do not start] Sync between Macs, with no server.** Each Mac adds only to its own change log in a folder you pick (iCloud Drive, Dropbox); the others replay it. The database file itself never goes in the cloud folder. Clashes settled by kind: newest edit wins field by field for titles, tags, dates and settings; both versions kept and you choose for note text, never merged silently; counters (usage, review logs) added together; deletes recorded so nothing comes back; pictures and PDFs copied once, named by their contents. Groundwork: an updated time on every synced table (task_links and put_away lack one), one list of which tables travel and which stay local (caches like picture_looks), check how ids are made. Build order: change log and replay between two Macs, tested by editing one note on two copies and losing nothing; then the clash screen; then pictures. *Open question for you: Mac to Mac only, or a phone later? A phone may need a server.*
21. **From the "deleted everything" essay** (beyond the 30-day archive above): a monthly "let go" moment ("40 things you kept and never came back to: keep any?", the rest to the Bin with Undo); an optional "why I kept this" line under a highlight, which is what the Feed brings back; a single pinned "what" note of the few things you must remember, one key away.

## 3. You asked, not done yet

- **[done 25 Nov] "Last tab wins"** for quick capture's source: when you started typing on one page and finished on another, credit the tab you were on when you saved.
- **[done 25 Nov] Apps and links you capture from**, as a stat (opt-in): which apps you are in when you capture, and which pages, never when the browser is in a private window. A clear switch that says exactly what is recorded.
- **[done 25 Nov] The setting that dims every line but the current one** while writing. Not found in the app or its history; build it beside Typewriter scrolling.
- **[done 25 Nov] Two-page PDF view stays two pages when zoomed**, scrolling sideways, as Preview does (today it falls to one column and the menu and thumbnails still say two).
- **Fandom and other sites' pictures** in the reader: fetching them the way a browser does needs your OK; and a setting to clear saved pages' pictures.
- **The Feed's review card** that graded "Nebulous" without you meaning to: make a review card in the Feed unmistakable, and say whether to delete that one review from your book (writes your data, needs your OK).
- **Wrapped's pulp voice**: a hand-written bank of pulp lines as the fallback when a model line fails and on Macs without Apple Intelligence (asked, never answered).
- **[done 25 Nov] Read mode**: kept thoughts sit at the bottom on a short note, as the note page now does.
- **[done 24 Nov] Stickies**: the tape on Today, a sticky note and a goal card stays hidden until the pill has opened past it, and on glass it sits on the card so the window cannot cut it.

## 4. Pitched, you agreed, never given the go

- **[done 22 Nov] "New" in the window opens a blank page**, as Apple Notes does, not quick capture (its tip says "New capture, in quick capture ⌘N" today). Quick capture keeps its own global key. With Writing hidden it makes a note. (Asked again 22 Nov; folds into the Writing change above.)
- **[done 25 Nov] The Feed: a shorter rest for liked things** (7 days instead of 14), so what mattered comes back more than twice a month.
- **[done 25 Nov] "More below" arrow**: keep it in the sidebar and side panels, remove it from full pages (Settings, Powers, Calendar, the matrix).
- **Article bookmark idea**: a small ribbon on the section you were reading, in the article's contents column (after ribbons were removed from articles).

## 5. Found while working, to fix

- [done 25 Nov] The tag page has things wider than the page at several sizes (a tag chip and a rolling number).
- [done 25 Nov, the "question from a deck" part unclear] ⌘K "New deck" does not open Decks with the name ready; a question asked from a deck opens far from it.
- [done 25 Nov] On Today, rows under a list jump 19px as a drag starts.
- [done 25 Nov] Background renames (long titles, recordings, tasks) overwrite without checking what is there now, as the group name did.
- [done 25 Nov] The steps shown under rows on Today and in Tasks lack the new subtask menu; a new subtask row opened mid-list pushes the rows under it at once.
- [done 25 Nov, not seen on screen] The session focus pill still grows sideways; a control's tip at the very top of the screen can fall under the menu bar.
- ⌘K has no "Copy link" for the reader.
- **[done 25 Nov] Send to another book, from a right-click.** As Arc's "Move Tabs to Profile ▸": a "Move to book ▸" line on any note, page or selection of them, its submenu listing your books (the open one ticked) and "New book…" at its foot; no box to type in. Moves with its pictures, files and links, kept as a copy in the book it left until the other book has taken it in, with Undo.
- **[done 22 Nov] One rule for deleting books**: any book but your last; the open one opens another first. The run that deletes a book it left is not yet driven end to end by a test.
- **[go, after Writing and projects] Start fresh, then bring back by choice.** One action that puts the book's current contents away without deleting: today's folders into one folder "From Obsidian", all decks onto an archived shelf in Review (apart from notes), gems archived, old tasks into an archived project. Searchable, but the Feed, Home, hints, suggestions and Study draw only from what is brought back. "Bring back" on one, a folder or a deck, and a sorting pass that walks the put-away things (keep, bring back, leave). Stats wiped for real (the user never used cards): streaks, heatmap, Wrapped, review history. Deleted for good, as test material (asked 22 Nov): everything made from PDFs and books (highlights, ribbons, reading progress and pages read, PDF notes and cards from them, the PDFs added for testing), and the other test leftovers that make sense for a fresh start (Feed history and likes, insight cards, hint history, focus sessions' stats, the reading queue). Kept: every capture, gem and Obsidian note. A screen lists each kind with its count before anything goes, and a whole copy of the book is made first; done in the app, never by hand.
- **[done 25 Nov] Private gems can come back too, if you choose.** Private notes and gems never show in the Feed, Home's "back" cards, hints or Wrapped. Add a switch beside the Feed's "Pages too", "Private too" (off by default, remembered), and the same in Settings › What comes back to you; with it on, a private one shows with its lock mark, and is never shared, copied as a card or sent to Apple Intelligence's feed cards unless you open it.
- **[done 25 Nov] Remove swipe-to-remove in the Queue.** A two-finger swipe on an "Up next" row slides it off the queue (queue-view.tsx useSwipeOff): a phone gesture, unneeded on a Mac, and glitchy (a row left shifted out of its column, as in the screenshot). The ×, ⌫ and the right-click stay; the row also stops blocking the swipe back (data-swipe-own). Sweep for any other swipe-to-remove.
- **[done 25 Nov] A swipe with nowhere to go says so.** In a tab opened on its own (the YouTube folder's), there is no page behind, and a two-finger swipe does nothing at all, which reads as broken. Answer it as Safari does: the arrow pulls in a little and springs back, never silent.
- **Folders that work like folders.** On the Folders page they feel more limited than groups: no dragging at all. Drag to reorder folders, drag a folder onto another to put it inside (and out again), drag notes and pages onto a folder, ⌘A, ⌫, right-click on several, ⌘Z, the same drop line and spring-open on hover as the sidebar and Finder. One drag for folders everywhere (page, sidebar, a folder's page), from the app's own drag (sortable.tsx), never a second one.
- **[done 25 Nov] Copying a picture flashes.** Every "Block as picture" (and every note, card or Wrapped copied as an image) briefly shows a framed copy on screen, because the picture is taken by photographing the window. Draw it in a hidden window instead (Electron's off-screen drawing), so nothing shows but the notice. Done 22 Nov: the button now says "Block as picture" and that it takes the whole block.
- **[done 25 Nov] "Copy as image" confuses.** A camera with no word reads as "add a picture"; one word picked ("Scaling") copies its whole paragraph; and the picture comes out with a heavy black frame, not the note's look. Offer it only where shape matters (code, tables, lined-up numbers), named "Copy as picture", saying it takes the whole block, drawn on the note's own paper.
- **[done 25 Nov] Words picked in a code block get a lone camera.** The toolbar over them is one unlabelled camera button (copy as image): no Copy, no Comment, nothing saying what it does. Give it the code's own few actions with words (Copy, Copy as image, Ask about this), as the words' toolbar has them.
- **[done 25 Nov] The selection toolbar's AI menu opens far from its button.** Picking a title and pressing the sparkle button opens "Fix it, Shorter, Friendlier, Plainer, In my words, Ask me about this, Pull the quote" detached, out to the right over the words, not under the button it came from. It should open from the button, as every toolbar menu does, clear of the picked words. Its key numbers 1 to 7 are grey boxes, not the app's keycaps.
- **[done 25 Nov] Sidebar folds that do nothing.** "Gems" in the sidebar shows a fold chevron, but pressing it does nothing (nothing under it to fold). Sweep every sidebar row: a fold only where something folds, and every fold works.
- **[causes fixed 25 Nov, no gain measured at low load] Calendar scrolling, smoother.** Scrolling through the Calendar (weeks in Month, hours in Week and Day) is not as smooth as it could be: measure frames while scrolling (no frame over 16 ms, no week redrawn as it comes into view, no jump when months change), and fix what drops them.
- **[done 25 Nov] The copied reader card looks terrible.** Settings' "Copy" under the book gives a flat card in a thick grey frame with rounded grey corners, and its words cut off at the right ("COMMONPLA / BO" instead of "COMMONPLACE BOOK", also cut on the 3D book itself). The copy should be the book as Settings shows it, its case, spine edge, pages, ribbon and light, on a clean ground (or transparent), at 2x, drawn off screen, every word whole.
- **[done 25 Nov] Audio as vinyl records.** Files' "Audio" stack (today grey cards of waveforms in a metal tray) becomes records: each recording a sleeve with its own drawn cover (from its name, or its meeting's), the record peeking out at the side as in the references (black, clear or coloured vinyl, a paper label at its centre with its name, date and length). Pointed at, the record slides further out; playing, it turns slowly. The stack of 11 reads as a crate of sleeves. All drawn, no real album art.
- **[done 25 Nov, Anki decks excepted] Imports land in a folder named after where they came from.** Every import goes into its own folder, named by its kind: "Obsidian", "Notion", "Apple Notes", "Anki", "Markdown", "Files" (today some land in "Imports › Markdown: vault › …", some loose in the Inbox). A second import of the same kind goes into the same folder, its own sub-folders kept under it.
- **Copy text from videos, as macOS Live Text does.** A paused video (a recording, a YouTube or local video in a note, a screen recording) can have its words picked and copied straight off the frame, the way Preview and QuickTime show Live Text: the words lit on hover, a Live Text button in the corner, select, copy, look up. Pictures already have it; videos should too.
- **[done 25 Nov] Files: pinch zoom as Photos does it.** Zooming the picture grid jumps between sizes and does not feel Apple-like or smooth: it should follow the fingers continuously, the picture under them staying under them, settling to the nearest column count with a spring, and keep pictures sharp while it moves.
- **[done 25 Nov] Folder covers: reposition, as Notion does.** Hovering a cover shows "Change", "Reposition" and save; "Reposition" lets you drag the picture up or down inside its frame ("Drag image to reposition"), then "Save position" or "Cancel". Same for every cover in the app.
- **[done 25 Nov] The Feed's ways to open.** ⌘-click on a post's title or a "From" note ("YouTube map") does not open it in a new tab; right-clicking a post's title does not offer "Open in side panel". Every link to a note in the Feed should open the way it does everywhere else: click, ⌘-click new tab, ⌥-click side panel, and the same right-click lines.
- **[done 25 Nov for the Feed] Lines in the wrong place.** A post's "…" offers "See everything you liked", which is about the whole Feed, not this post: it belongs in the Liked tab. Sweep every menu for lines at the wrong level (about the list, inside one item's menu), as the earlier complaint about options that make no sense where they are.
- **[done 25 Nov] Reframe's wording.** "The other side:" reads as a form label, and its lines often just flip the note's words ("1000+ contributors, no version control" → "few tools, tight control, no shared tracking"). Say it in plain words ("Seen the other way:"), and keep only a turn that says something new.
- **[done 25 Nov, not yet in ⌘K] Choose what the selection toolbar shows.** The bar over picked words (bold, italic, link, Aa, Capture, Gem, task, bookmark, page, say it again, picture, quote, AI) has grown long. Let a person switch its buttons on and off, as "Customize sidebar…" does for the sidebar: from the bar's own right-click and from Settings, each button previewed in place, the hidden ones still in the bar's "…" and ⌘K.
- **[done 25 Nov, Calendar and quick capture excepted] gg and G everywhere.** Some lists jump to the top and bottom with gg and G, others (the Feed) do not. Sweep every list and scrolling page so the keys behave the same in each, from one shared hook, with a test that walks every page and presses them.
- **[done 25 Nov] Clear the whole reading queue at once.** Today only "Read" has "Clear all"; "Up next" (8 here) must be emptied row by row. Add "Clear Up next" at its foot, as Read has, plus ⌘A then ⌫ on its rows and the queue's "…"; the notes stay where they are, with Undo and ⌘Z.
- **[done 25 Nov] Icon-only sidebar:** pinned and recent pages are identical blank page icons; you only learn which is which by hovering ("How I work"). Give each its own emoji or first letter, or leave pages out of the rail.
- **[done 25 Nov] Narrow window, top bar:** the sidebar toggle sits jammed against the green traffic light, and tab names cut short ("AI Engineering Buil"). Spacing and tab widths need a narrow-window pass.
- **[done 25 Nov] The "T" beside "Today"** in Journal is the key that jumps to today, but a lone letter in a grey box reads as a stray mark. Show the key in the tip only, or as a proper keycap on hover; check every toolbar for the same.
- **"New" moves to the bottom right**, a floating button as in Notion and Todoist, sharing that corner with "Top" (one place, never both overlapping); a setting to hide it. The top bar then loses its pill.
- **The sidebar toggle** moves somewhere that also makes sense on a phone (beside the sidebar's own top edge, or a swipe from the left edge), rather than next to the traffic lights.
- Old test checks to update: notes in Fraunces, "Start here" in the sidebar, the drop hint, and any test that scrolls by script after Back.

The book's test copy was rebuilt 27 Nov from all 4 of the owner's books (qa/make-book-master.mjs).
- 124. The Map: bring Sources and People into it, since notes already reference them (owner 27 Nov: "i think it would be cool if we integrate sources and people into it since we already have those references") | **on ice**
- 125. Hal AI's gems and suggestions "weak and sometimes down right pointless" | **done** 27 Nov, merged 2a34d49c5: one shared "worth showing" check for the Feed, From the archives, Hal AI's insights and Could be gems (Feed pool 151 → 83 on Garden, transcripts, to-dos, links, bug notes dropped; stored Hal AI cards 5 → 1). Open: product-idea notes with enough words still pass; only Hal AI's own yes/no catches them, unmeasured under test
- 126. An archived gem came back in quick capture's hint ("From The Bible… Isaiah 60:22"); the hint card couldn't be clicked | **done** 27 Nov, merged 4d36c24cc: a gem archived or binned takes its source note with it (607 such in the owner's book, repaired once at start with a backup first); placeholders never resurface; Wrapped skips archived things; one click on the hint opens the note
- 127. Journal: Month's ruled lines to the Week's dashed line; "Your week, in a paragraph" written on its own; one heading style; pages never take the caret on their own | **done** 27 Nov, merged: one dashed line under every Week/Month/Year field; the week's paragraph writes itself (kept per week, rewritten when the week changes); one heading style and edge; the Vim mode word no longer shows on a field without the caret (journal-pages 18/18, mac-ai 34/34). Not reproduced: a Month/Year field taking the caret on its own; a press on a field's name or hint puts the caret in it by design
- 128. "A call has started" fires on any app taking the microphone (dictation, voice memos) | **queued**: check which app holds the mic and offer only for known call apps and browsers, only on the mic's first use after a few minutes; learn from "Not now" (an app dismissed twice is never asked about again). Owner 27 Nov: "add to queue"
- 129. "Sound from" as window thumbnails | **queued, not asked to build**: ScreenCaptureKit (already permitted) gives each window's picture and title; sound is per app, not per window
- 130. Calendar Back "jarring" | **looking**: Back steps Week → Month → Day correctly in a built app (27 Nov check); the jump itself is instant, no glide between views
- 131. Wrapped, owner 27 Nov: (1) "The words you reach for" better as a graph; (2) animate more throughout, e.g. numbers like 21:00 count, choreographed; (3) intro lingers on the animated background, a real arrive/buildup like onboarding; (6) the book's cover/text matches the cadence (a weekly wrapped says which week); (8) backdrop colour matched to the book's on the intro; (9) next/prev as large arrows left and right of the card, styled like the Dia-style nav buttons; the end has a real finish-and-close moment, "make every moment FEEL like a moment" | **queued** for when the owner's tokens reset (owner 27 Nov: "its for when my tokens reset, not now"); a helper was started and stopped, its branch may hold partial work
- 132. Roast Wrapped: wording, UI/UX, stats, and stats not used yet (the Journal's fields, mood, well, learned, habits) for people who journal in Haligtree and the wider audience | **queued** for when the owner's tokens reset (owner 27 Nov: "its for when my tokens reset, not now"); a helper was started and stopped, its branch may hold partial work
- 133. Wrapped's room blur "slightly less again" | **done** 27 Nov: 1.5px (was 2.5px)
- 134. Does @ support page aliases like Obsidian? | **queued** for when the owner's tokens reset (owner 27 Nov: "its for when my tokens reset, not now"); a helper was started and stopped, its branch may hold partial work
- 135. A note's writing takes the caret at its first letter as it opens, so where to write is obvious (content vs footer) | **queued** for when the owner's tokens reset (owner 27 Nov: "its for when my tokens reset, not now"); a helper was started and stopped, its branch may hold partial work
- 136. x.com is shown as Twitter wherever the app names it (site blocking) | **queued** for when the owner's tokens reset (owner 27 Nov: "its for when my tokens reset, not now"); a helper was started and stopped, its branch may hold partial work
- 137. Calendar Month: the grain on a new month's days "is too abrupt" when scrolling into it; fade it in (a pseudo-element with an opacity transition per day cell) | **queued**
- 138. The owner's screenshots for 131-137 are in ~/Documents/haligtree/Studio/bug-reports/27nov/ (01 Words, 02 Hours, 03 intro, 04 question/caret, 05-07 year figures and nav, 08 December calendar, 09 and 10 the grain on scrolling into a month, the score WAVs); "maintain the image examples when you begin the work": kept there | **done**
- 139. Wrapped's new score (branch worktree-agent-ac6f116c65eca85e7, eb4648983) waits on the owner's ear: ~/Documents/haligtree/Studio/bug-reports/27nov/run-A-loud.wav | **done** 27 Nov, merged: the owner listened ("i like it"); wrap-alive 9/9
- 140. Calendar Month's "Jump to" month picker "looks low effort a.i slop, anti-Apple/Dia, nothing premium / thoughtful about it" (a bare 3x4 grid of month names in a box in a box, a red block on the current one): redo it as Apple's Calendar or Dia would (owner 27 Nov; ~/Documents/haligtree/Studio/bug-reports/27nov/11-month-picker.png) | **queued**
- 141. Feed insight cards (Stretch, Reframe): the "From" note chip is a tall grainy box with its words cut ("There was a comment on the post that announced Raycast P…"), a big empty gap sits between the card and it, and a short name ("Emperor") gets an oversized box: "whats happening here?" (~/Documents/haligtree/Studio/bug-reports/27nov/12-feed-from-chip.png, 13-feed-from-chip-close.png, 14-feed-gap.png, 14b-feed-emperor-chip.png) | **queued**
- 142. Lottie animations in Wrapped: possible (dotLottie player, small, plays vector animations); only with licences that allow selling (LottieFiles' free licence allows commercial use, each file checked) | **queued**: the owner gave four (27 Nov): Falling Leaf, Birds, Monstera leaf, Sea view, kept in ~/Documents/haligtree/Studio/bug-reports/27nov/lottie/ (dotLottie, 2-7 KB each, author "LottieFiles", no licence in the file: confirm each one's licence on its LottieFiles page allows selling before it ships). Place them where they fit Wrapped (leaves on the margins page, birds/sea on the horizon) through @lottiefiles/dotlottie-react, quiet under Reduce motion
- 143. Reframe ("Seen the other way") is "so tacky, nothing about it feels natural, worth while or intelligent": e.g. "An emperor is the (male) ruler of an empire." → "The emperor holds power over a vast territory…" (a definition reworded; ~/Documents/haligtree/Studio/bug-reports/27nov/16-reframe-emperor.png). Apple's on-device model (about 3 billion parameters) can reword but rarely has a real insight. Options for the owner: cut Reframe; or offer it only on opinion/claim notes with a strict "adds something" check; or replace it with what the app can do reliably (two of your own notes that disagree, a note from a year ago on the same subject, a question a note leaves open from your own questions) | **decided 27 Nov: cut Reframe** (owner: "Cut Reframe."): remove the Reframe insight from the Feed and every place it shows, its stored cards hidden, its words in What Haligtree can do and Settings gone | **queued**
- 144. Files' Documents shelf: the papers are drawn clipped (a bulldog clip on top) AND filed in the glass folder: "why are documents shown clipped AND filed in the glass file, remove the clip ui" (~/Documents/haligtree/Studio/bug-reports/27nov/15-documents-clip-and-glass.png) | **queued**
- 145. Files' Audio shelf: move from the vinyl look to cassette tapes (owner 27 Nov: "lets move from the vinyl look to tape"). Now: ~/Documents/haligtree/Studio/bug-reports/27nov/17-audio-vinyl-now.png. References, eight, in ~/Documents/haligtree/Studio/bug-reports/27nov/tape-refs/: clear shells with a paper label and reels showing, a handwritten "MIX TAPE" label, printed J-card labels, a 3D tilted tape. Drawn (no copied art: references only, the app is sold); each recording a tape with its name on the label, reels that turn while it plays | **queued**
- 146. A question's "From your notes" panel ends with Hal AI's verdict "Your notes do not answer this yet.": AI is hit or miss, so a confident verdict can be plainly wrong; remove the verdict line and keep only the clues offered (owner 27 Nov: "maybe safer not to have it"; ~/Documents/haligtree/Studio/bug-reports/27nov/18-notes-do-not-answer.png) | **queued**
- 147. Wrapped plays itself, as Spotify Wrapped does: each page holds long enough to read (timed by how much it says, e.g. ~6-10 s), then turns on its own, the turn landing on the score's bar line so the music's change blends into the next page (wrap-score.ts already keeps a beat grid); a thin progress bar per page in the foot (Stories-style) shows time left; hovering or a key holds it; ←/→ and the side arrows still step; the last page waits for "Finish" (item 131). Reduce motion: no auto-turn. Owner 27 Nov: "spotify wrapped auto slides… it gives you enough time to read the page and move on, which also helps in picking the right point in the soundtrack to move on" (~/Documents/haligtree/Studio/bug-reports/27nov/19-wrapped-autoplay.png) | **queued**
- 148. Wrapped's "What you saw" postcards float as the welcome's postcard does (memory-postcard.tsx Float: a slow lift with a hair of tilt, its shadow softening as it rises), choreographed: dealt in one at a time as the page lands, then each floats on its own slow clock, out of step with the others, never in unison; still under Reduce motion. Also the year's book page and any other postcard in Wrapped. Owner 27 Nov: "similar to the postcard on the onboarding, we should allow these to levitate too, choreographed" (~/Documents/haligtree/Studio/bug-reports/27nov/20-wrapped-postcards-float.png) | **queued**
- 149. "Explain it" in the Feed and Review, graded by meaning: Review already does it (typed answer → Hal AI "The same in meaning / Close enough / Partly there / Not the same", with what was missing, as a suggestion the person can overrule; review-view.tsx ~488, main/study-ai.ts). Bring the same to the Feed's quiz/card posts; say "what you missed" in a line; the grade stays the person's | **queued** (owner 27 Nov asked whether it would be good)
- 150. The drop zones that appear while dragging to split the window (Dia-like panes): their words shimmer in the metallic sweep AI apps use for "thinking" (a light band gliding across the text; reuse the orb loader's shimmering-words style if it is that), quiet, looping only while the zones show; still under Reduce motion. Owner 27 Nov | **queued**
- 151. More animated backgrounds for Wrapped, from React Bits (as Grainient, Silk and Blinds are): Magnet Lines, Holo Mosaic, Neon Glyphs, Ferrofluid, Particles, Beams, Galaxy (https://reactbits.dev/backgrounds/<name>). One per page kind or per span so it stays interesting, each tinted by the page's wash, calm enough to read over, rendered at the card's size from the first frame (item 131's rule), still under Reduce motion. Check React Bits' licence terms hold for a sold app, as for the three already in. Owner 27 Nov | **queued**
- 152. Excalidraw drawing: expanding it to the full window and back flashes white for a moment, as if it loses its theme (the canvas, or its window, is drawn before the paper colour is set). Paint the theme's paper from the first frame (window/background colour and the canvas's own viewBackgroundColor set before it shows), and glide the change of size (owner 27 Nov; ~/Documents/haligtree/Studio/bug-reports/27nov/21-drawing-inline.png, 22-drawing-expanded.png) | **queued**
- 153. Missing icons: ⌘K's "Actions" rows ("Go again: Chip at the wall for ten minutes, 10 min" shows a bare dot where "Close the week" has its calendar icon). Sweep every ⌘K action row for an icon (owner 27 Nov; ~/Documents/haligtree/Studio/bug-reports/27nov/23-missing-icons-actions.png) | **queued**
- 154. Onboarding needs a Dia/Apple pass (owner 27 Nov, "open to suggestions"). The owner likes these steps as they are: "Coming back" (the three moments and the forgetting curve), "Write it out" (the note → page → gems/task diagram), "Catch it before it goes", "Still more, from the first day" (the playing tiles), "Name your book" (the 3D book), "Make it yours" (the theme dial), all in ~/Documents/haligtree/Studio/bug-reports/27nov/onboarding/02-07.png. The one shown as the problem: "About you" (01.png): a form of five questions, chip rows, small inputs, a goal example floating at the right, long text: make it feel like those (one question at a time or one visual per step, big title, one line, the paper look), and give the others the same arrival, spacing and foot. Keep the painting behind | **queued**
- 155. The Camera permission says "So a focus session can keep a picture of you in its log": people will wonder why. Its real use: a picture of something you're holding, for a task. Reword everywhere it's asked/listed (Permissions panel, welcome, the macOS prompt's reason string in Info.plist): e.g. "So you can snap something you're holding into a note or task." (owner 27 Nov; 24-camera-permission.png) | **queued**
- 156. Dia's floating mode switch ("The Dia Lately | Changelog"): a white pill with a hairline and a soft shadow, the picked one a black pill that slides between them, floating at the foot of the page. The owner likes it: "where could we use this ui". Best fits, the page's own two or three views where one floating switch beats a tab row: Writing's Pages/Gems, the Journal's Day/Week/Month/Year (or the day page's "Today/Look back"), Review's Study/Stats, the Feed's For you/Liked, Wrapped's week/month/year. Build it once as a shared part (ui.tsx), in the theme's ink (dark pill on light, light on dark), the picked pill gliding, hand cursor and keys; then decide with the owner which pages take it (~/Documents/haligtree/Studio/bug-reports/27nov/dia-switch/01-04.png, also in Studio/research/dia-refs-26nov) | **queued**, places agreed 27 Nov: Files (its kinds, in place of the chip row "All / Books / Pictures / Audio / Unlinked"), and the Feed ("For you" / "Liked")
- 157. Files: "most people will not differentiate between 'books' and docs on this screen; the separation would feel forced". Fold Books and documents into one shelf ("Reading" or "Documents": any PDF, book or document), so the shelves are Reading, Pictures, Audio; the switch (item 156) carries All / Reading / Pictures / Audio, "Unlinked" as a quiet filter, not a peer. Check the Documents shelf (item 144, its clip) and Media's PDF shelf use the same word (owner 27 Nov; ~/Documents/haligtree/Studio/bug-reports/27nov/25-files-screen.png) | **queued**
- 158. Every opened or new note gives at least 5 lines of room to write: on a 1-2 line note the blank page below looks writable, a click there finds no note ("it keeps causing friction"). Make the writing area at least 5 lines tall, and a click anywhere in that room (or under the last line, down to the foot band) puts the caret at the end, adding a line if needed; the empty room reads as page, not as the foot. Also, the owner finds the title counted as line 1 confusing "but maybe I can live with that": consider numbering from the first line under the title (owner 27 Nov) | **done** 27 Nov: five lines of room (a spacer as tall as the lines short of five, the editor's own); a press well below the last line begins a new one, just under it the caret goes to its end. Line numbering from the title kept for now
- 159. The note's ⋯ menu is one long list of 27 lines: group it (owner 27 Nov, "some of these options can be grouped together"; ~/Documents/haligtree/Studio/bug-reports/27nov/27-note-menu.png). Proposed islands: Open (in a new tab, to the side, new window, small window: one "Open in…" row with a submenu or a row of four); Read (Read, Read it to me, Board view); Look (Page width, Footer: strip / to the bottom (item 158's option, which is in ⌘K's note actions and not yet in this menu), Scrapbook look, Smooth scrolling, Show details, Show in list); Keep (Add to Favorites, Keep in folder…, Move to book, Reading queue, Stick on the desktop, Date it…); Change (Change kind…, Make it private, Proofread, Version history); Share (Copy link, Export); then Archive, and Move to the Bin last in red ("Move to the Bin" now sits above "Date it…" and "Scrapbook look", which breaks the rule of the danger line last). Islands as every popover (ui.tsx Island) | **done** 27 Nov, merged: 14 lines at the top (was 26), 535px (was 953, down 44%), no scrolling; Open in… / Read / Look submenus, Keep and Change islands, Export (with Copy link) and Archive, Move to the Bin last in red; note-menu 6/6, kinds-dates 11/11
- 160. A Zimmer-style (Interstellar-like) score for Wrapped: original music in that style, never his. Plan, the owner's pick of the options laid out 27 Nov: (1) free sampled instruments (a recorded pipe organ and strings released for any use, e.g. CC0), played by wrap-score.ts so it stays original and on the page turns: a slow swelling organ, a four-note figure repeated and thickened, a ticking clock, a long build to the last page, then silence; (2) a licensed track, fixed; (3) a commissioned piece. Honest reach with today's pure synthesis: ~60% of the feeling, ~20% of the production. The owner's references, 27 Nov, kept in ~/Documents/haligtree/Studio/bug-reports/27nov/score-refs/: "sutton cinematic dramatic cinematic journey" (5:04, from a stock site: check its licence before any use), Cooper Cannell "When Johnny Comes Marching Home" (2:06, check its licence), and public-domain compositions in someone's recording: Grieg "Morning Mood" (3:42), Beethoven Symphony No. 5 (6:56), "Moonlight Sonata" (5:15), "Für Elise" (2:31). The compositions are free to use, but each recording has its own rights: a shipped Wrapped may use them only as recordings released for any use (Musopen / CC0) or played by the score itself. Use as references for mood, build and arc | **queued**
- 161. Note's Export submenu "there are issues here" (~/Documents/haligtree/Studio/bug-reports/27nov/30-export-menu.png): "Copy title" lives under Export; "Copy as picture" and "Save as picture…" sit beside "Share as picture…" (three picture lines for one act); Copy link here too. Regroup: Copy (link, title), Picture (one "Share as picture…" whose sheet has Copy and Save), Save attachments, Publish as a website | **queued**
- 162. "Share as picture" (31-33-share-*.png) "looks tacky, and why were the tags kept": the words carry #astrophysics; maths is dropped leaving gaps ("Earth's orbit is : almost a circle. Halley's comet is ."), links lose their mark, a drawing/graph is left out, lines run together with no paragraph room; the Square/Story cards are a wall of serif text. Strip #tags, render maths (KaTeX to the canvas) or leave the sentence out, keep paragraphs, pick a passage (first paragraph or the best line) not the whole note, and give the cards the Wrapped paper look; the Spread is closer, keep it the model | **queued**
- 163. Exporting a page as a picture ("Save as picture…", "Copy as picture"): Excalidraw drawings come out blank, and likely other live blocks (Desmos graphs, maths, embeds) too: draw each from its own picture (Excalidraw's exportToBlob/SVG, the graph's canvas) before the page is captured, and check every block kind (owner 28 Nov) | **queued**
- 164. The install window (the .dmg, "Drag Haligtree to Applications") needs the Wrapped treatment: "like the wrapped we need to incorporate the improvements here as well" (owner 28 Nov; ~/Documents/haligtree/Studio/bug-reports/27nov/34-dmg-window.png). Today: a framed parchment with a double border, a diamond rule, a brown hand-drawn arrow with a glow, and an italic foot line. Seen in the shot: the window is taller and wider than the picture, so a white band shows at the bottom (and edge on the right); the icon sits in a grey square (Finder's selection, but the picture's paper should not fight it). Bring Wrapped's look: the notebook-page paper with its grain and wash, the display face as Wrapped sets titles, the brand-ink arrow drawn like Wrapped's art (no glow halo), the Sticker if a mark is wanted, quieter frame. Redraw in build/dmg/render.mjs (background.svg, background.png and @2x), and size the window in electron-builder.yml's dmg block to the picture exactly. Check it in light and dark Finder | **queued**
