# Found, 19 Dec

Every problem found tonight, why, and where it stands. Newest last.

| # | Problem | Why | Status |
|---|---|---|---|
| 1 | Window stopped (React #185) typing fast in a folder's words, and on the Week page | The picture bar watched the caret and redrew at once on every key in every editor; past 50 keys React gives up | Fixed a4eb36d11, folders+dev and folders+owner passed the 115-key step |
| 2 | ⌥h j k l in AeroSpace landed on the notch's "+" and stickies | Floating windows said "AXFloatingWindow", which AeroSpace keeps once focused | On main ae1636db9; the owner checks by hand after a full restart |
| 3 | A PDF drawn far too big at "50%", cut on the left; "Fit" made it bigger | Every page was scaled by page 1's size | On main 60282919e; pdf-reader steps were the probe's mistake (zoom readout in "More") |
| 4 | A PDF called by the title inside the file, not the name the owner gave it | Title read from the file first | On main 443168348, then e1aa643c8: each copy keeps its own name (one name per file was kept before) |
| 5 | Books details panel took the books' room, glitched, hid a cover; deleting the last book glitched | A slot grew beside the covers and re-counted them each frame | On main ec13e6542 and 4105b9635, waiting for reading-everyday |
| 6 | Rename box six lines tall in the narrow list | The probe's own 77-letter name; the app was right | Probe fixed fc65ef2aa, tasks walk 58/58 |
| 7 | Frames dropped deleting several notes; gap then jump; Undo popped back | Nothing moved until the write; the gap closed while every list redrew | On main 04605d635 and dc114f631 |
| 8 | Drag to the Bin: two loose pills, clipped, blank sidebar, footer swap, jump, cut toast | See the helper's report | Helper working, with the crumple near the Bin |
| 9 | "Not what you were after? Keep asking" on every unsorted word | The rule only checked "word" and "in the Inbox" | Removed ffb250840 (page line and row menu) |
| 10 | The page "…" menu: junk-drawer "Turn it into", group names that lie, P labelled wrong; no way to make a word a question | Grown one row at a time | Helper working |
| 11 | No way to get a saved word's meaning afterwards | The lookup never ran on a saved word | On main 93c3e83ff for one word; Wikipedia for several words being added |
| 12 | Writing tools menu opened 450 px from its button; "Pull the quote" on a one-word title | Bar menus hung from the picked words' bottom (came back after 25 Nov) | On `tonight` cc86f4c3d |
| 13 | The Inbox page stopped scrolling | Landed untested work on main while the owner's app runs from it; cause being proven | Helper working, goes to main at once |
| 14 | Untested work landed on main all evening | The lead followed an old "land after typecheck" habit, against the 18 Dec rule | From 00:55 everything collects on `tonight` |
| 15 | "Ebbinghaus bug" gets no meaning | The dictionary takes single words only | Wikipedia fallback being added |
| 16 | "New note" pill sits over content at rest | The owner's 16 Dec rule: pages run under the fade | Waiting for the owner's decision |
| 17 | Half-typed "days”." hint on Upcoming | Not found | Not a fault: the hint was read while it was still typing itself in |
| 18 | The ↓ "more below" mark sits on row words in the Inbox, the Journal and Home ("p↓ease help me") | Not found yet | Waiting for the owner’s decision, with 16 |
| 19 | "New note" pill covers words on Writing ("Lives of the Painters… Buona") and on Home in the dark look | Same as 16 | Waiting for the owner's decision on 16 |
| 20 | The Journal's Day / Week / Month / Year switch sits on the "On this day" entries | Not found yet | Waiting for the owner’s decision, with 16 |
| 21 | The Feed's floating Notes / Liked switch and arrow sit on the quote | Not found yet | Waiting for the owner’s decision, with 16 |
| 22 | The "Films and books" hover tip hides "Writing", and the hover buttons cut the folder name to "Films an…" | Not found yet | Fixed (cdbe1065f): the tip stands beside its row. The name still gives way to its two buttons while pointed at; the tip says it whole |
| 23 | Writing's empty tip says "New page", the button says "New note" | Copy left from before the rename | Fixed (955195582): both say “New note” |
| 24 | Writing's header count is clipped next to the search chip ("‹,n notes, 4 folders") | Not seen on today's build | Checked 22 Dec: whole at 1440 and 1000 wide, left out at 760, never cut |
| 25 | Sources keeps "49 people and works" while a search narrows it to 1 | Not found yet | Fixed (4aa4ecaec): it counts what the search finds |
| 26 | A blank page with only "Kept as a question" showing (keep-walk) | Not found | Not seen again: none in the 27 sheets of keep-walk read on 22 Dec |
| 27 | The sidebar counts roll to wrong numbers on Home for about 2 seconds (Gems 39, then 51) | Not seen on today's build | Checked 22 Dec: every count stood still for 5 seconds on Home |
| 28 | The drag polish (9eb33e9e6) passes its checks but the frames show the carried row too wide, a filled block on a lit place, no Bin at the foot, and two drop prompts at once | Its probe steps do not read those | Taken off main (e77f3f52f); helper reworking |
| 29 | Dropping a row on a folder takes 65-170 ms: removing the 27-element row restyles about 834 elements | Not focus (tested); selection or a style rule, being measured | Helper measuring |
