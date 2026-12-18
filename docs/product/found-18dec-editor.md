# Found on 18 Dec in the editor, drags, ⌘K and brain dump: what broke, and where it stands

One row a problem. Fixed means on main with a check that fails without it; not fixed means still open.

## Fixed (on main)

- Brain dump read only the owner's own sentences: a fresh dump gave 7 of 13 tasks, 2 wrong ("Upload the bank on the app"). Now every sentence counts unless it only sets the scene; five fresh dumps by different people give all their tasks, none wrong. test/day-lines.test.ts.
- Brain dump of short sentences came back word for word ("Maybe book a physio", "Renew it"): it was not read as a paragraph. Fixed. test/fixtures/brain-dump-short.txt.
- ⌘W in quick capture did nothing (its window cannot close). It now puts the box away, words kept. qa/break-pages.mjs pages-capture step 6.
- ⌃⌘N with notes picked in a list made an empty folder. Fixed. break-pages pages-lists step 3.
- The grip did not show between two list items or columns (the drag library found no block in the gap). Patched in patches/, applied on every install. qa/editor-walk.mjs.
- ⌘K: the owner's 16 cuts and 8 moves, and one “Import…” row in place of four.

- Return pressed while carrying a page opened the list's lit row under it. Now any key but Esc does nothing mid-carry. break-pages pages-lists step 7. (The other 6 of those 7 failures were the test: a plain click on a sidebar folder only folds it; ⌘-click opens it.)

## Not fixed

- The drag grip often belongs to the wrong block: pointing at a picture or a line with a margin note, the grip lifts a table or list far away, or moves off as the pointer reaches it. Cause: the drag library picks the nearest caret, not the block at the pointer's height, and my patch's retry stepped past pictures and formulas. Fix written (the grip now goes by the pointer's height), not yet run.

- Sending from quick capture with ⌘↵ after pasting a picture: nothing reaches the Inbox. Cause not proven; the next run's step 8 says what the box held.
- The margin room beside a line with a margin note: no grip shows there.
- Dropping a block lands 24 to 30px from where its line showed.
- The formula block: the drop line cuts through "E = mc²".
- Brain dump: "the hedge is overgrown" (names no job) and "I'm out of coffee, so groceries, milk, bread and coffee" (gives only "Buy coffee").
- Start fresh step: "Week of 2026-12-18: none of its 0 archived notes", likely an old step; run again.
- A notice covers the list's “More below” arrow at the bottom centre (seen in 2 frames).
- With words picked in the Journal day box, ⌘K opens and the selection bar (B, I, link, Aa) stays drawn over ⌘K's preview. Being fixed.
- On the Matrix note, the engraving's caption runs under the “New” button at the window's foot. Being fixed.
- Andrew Ng's page in Sources says “Born” with nothing after it. Being fixed.
