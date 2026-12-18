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
- ⌘K or a dialog opening left the words' bar (and could leave the picture bar, table bar, "/" menu, link box) drawn over it. Each now steps away when the keys go elsewhere. week-walk.
- A page's last line could sit under “Top”, which stands over “New” at a long page's end. Every page ends with room for both. week-walk.
- A source's page drew empty facts' labels (“Born” with nothing after it). Empty facts now show only when the line is pointed at. week-walk.

## Not fixed

- The drag grip often belongs to the wrong block: pointing at a picture or a line with a margin note, the grip lifts a table or list far away, or moves off as the pointer reaches it. Cause: the drag library picks the nearest caret, not the block at the pointer's height, and my patch's retry stepped past pictures and formulas. Fixed: round 4 had no failed pick-ups (2 per gap run before).

- Sending from quick capture with ⌘↵ after pasting a picture: nothing reaches the Inbox. Cause not proven; the next run's step 8 says what the box held.
- Dropping a block lands 24 to 30px from where its line showed.
- The formula block: the drop line cuts through "E = mc²".
- Brain dump: "the hedge is overgrown" (names no job) and "I'm out of coffee, so groceries, milk, bread and coffee" (gives only "Buy coffee").
- Start fresh step: "Week of 2026-12-18: none of its 0 archived notes", likely an old step; run again.
- A notice covers the list's “More below” arrow at the bottom centre (seen in 2 frames).
- Pointing at a work's line in Sources with no year shifts “via …” right as the empty year appears: something moves under the pointer.
- Drops land 30 to 130px from where their line showed, or the drop line crosses words (gap runs, 11 each). The grip itself is now right: no failed pick-ups.
- Grabbing a line just above a callout or a quote lifts the callout or quote instead (drag-into, twice).
- A picture carried into a toggle, callout or column changes width as it lands (612 to 587 or 557px), and once set off from 28px below the card in the hand.

## Fixed 18 Dec, evening (on main, round 10 checks them)

- The grip stood 14px above a nested bullet when the pointer, left of the words, was level with it (all five pointer runs, round 9). Cause: the rule that holds the grip still while the hand reaches for it held whenever the pointer was level with the held block's box, and a bullet's box holds its nested bullets. It now holds only beside the block's own lines (d1e9ec83f). A first try in the drag library did nothing and was taken back (f42a2e54a).
- In the margin room beside the words the grip never moved: the room is the note's box, and the drag library hears the pointer only over the editor. Moves there are now passed to the editor (ebf548c00).
- The sidebar List's right-click had “New folder” twice: it dropped the space menu's first two rows by place, and the new “New board” row pushed “New folder” into the rest. It now takes the rest by name (a6a80421a).
- Test faults, not the app: break-drag and break-pointer looked for margin notes only on whole blocks and for a line's words in one piece of text, so a note tied to a word was "missing" and its line "not in the note" (a6d0f4da7, 4ebb40d62); keep-walk looked for Tidy and Decide in the Display panel, where F opens, not behind the Inbox's ⋯ (a6a80421a); week-walk counted Someday's faded example goal as a real one (the notch session, 786e0d183).
- In the margin room the grip stood 14px above a long wrapped line: the move was passed from far left of every block. It is now passed at the editor's own left edge (95729f140).
- A line in a quote or callout of several lines can be carried out by its grip; a one-line quote still goes whole (345f5856d).

Stopped 18 Dec evening at the owner's word: round 10 was halted at load 254, so the fixes since d1e9ec83f passed their typecheck but no test run yet. First run next time: break-pointer QA_ONLY=pointer-margin and break-drag gaps-3 and into-1, at load under 15.
