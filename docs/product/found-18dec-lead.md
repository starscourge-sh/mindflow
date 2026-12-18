# Found on 18 Dec (the lead session: Journal, Goals, Tasks, Calendar, digests, margin, Start fresh)

Each line: what was wrong, then where it stands. Newest at the bottom. Kept up as things are found.

## Fixed, on main, seen working in a test run
1. "/" on an empty Journal day: the menu opened and was lost at once. Fixed (b481a8ac6); week walk passes.
2. The peek card beside the Journal stayed on screen after its menu scrolled out of the window. Fixed (8dada3105).
3. Deleting a whole note (⌘A ⌘A ⌫) or Vim's dd left its pictures in Files; only "Remove from note" sent them to the Bin. Fixed (1c2874c06); editor walk passes.
4. Start fresh left archived things in sight: late pills in the Calendar, pictures on days, goals counting down, stats counting archived notes, Gems examples. Fixed (helpers, landed by 2f339ccb1); Start fresh walk 32/32.
5. A digest's "Share…" did nothing: its sheet threw on opening (no tooltip provider). Fixed (bdbbc7e5e); digests walk 56/56.
6. The shared digest page sat off centre on its dark mat. Fixed (6ed2772b1).
7. Pictures kept from a page came out twice the size meant on a Retina screen (4,488px wide, not 2,244). Fixed (f555e49e3).
8. The margin's "Add a note in the margin" stood 1,242px above its line on a scrolled page, and on a note's words. Fixed (bdbbc7e5e).
9. That hint stood 8px below its line. Fixed (c7d1dc898).
10. With line numbers on, a margin note came within 4px of the grip. Fixed (c7d1dc898), and the hint moved with the notes.
11. ⌘← at the start of a line with a margin note put the caret on the line above. Fixed (c7d1dc898).

## Tests that checked nothing, fixed
12. The editor walk did not run at all (two clashing names in a new step); later it stopped part way on two leftover names. Fixed (2305aeffb, 6ed2772b1).
13. The Start fresh walk's Calendar check had nothing to look at: the example book files no Inbox notes in folders. It now files one through ⌘K first (e7b93c530).
14. The digests walk took its share pictures mid fade, so they read washed out. Fixed (e7b93c530).

## Handed to the session that owns it
15. The picture's bar covered the line above a narrow picture. Fixed by them (296507e6e).
16. The grip stands 14px above a list's line under the pointer in the margin room. Open: their first patch did not reach it; a narrower one is on main, not yet seen working.
17. Editor walk 18 Dec 07:57: a caption with Vim on did not take " hey". Failed once, passed the run before; sent to them to judge.

## Found in the week walk's frames, 18 Dec 09:31 (read by eye)
18. Week digest cover: the picture ("Brancacci Chapel, your picture of 15 December") never drew; a flat blue sheet stayed. Why: clicking through the arrival showed the page at once, but its stamp, film and contents still waited out the whole 17-second arrival. Fixed (a316a5f91): after a click-through they come in 0.6 s and 1.2 s later.
19. Year digest cover: an empty black box over its top painting. Same cause: it is the film's sprocket hole (asked for 16 Dec), left there because the film never wound into place. Fixed by the same change.
20. Digest themes page nearly empty: not a bug, the frame caught it 0.5 s into its count-up; a week with fewer than 2 themes already skips the page.
21. Tasks with a task open beside the Eisenhower matrix: its details scrolled no further than under "New", so "New" sat on the Reminder's "Pull". The details now keep room at their foot for "New", as every other scroller does. Fixed (this commit).
22. The text bar (bold, italic, link) shows over ⌘K's preview panel. Sent to the editor session.
23. A picture's caption on the Matrix note runs under the "New" button. Sent to the editor session.
24. Andrew Ng's page says "Born" with no date. Sent to the editor session (Sources).
25. Year page: December's name read "The month of the move Boxes everywhere", both lines of its story run together, laid over October and November. The digest list's month titles did the same. Now a month is named as its own page names it: the story's first line. Fixed (this commit).
26. The week walk's On ice step read the tab's rolling number mid-roll ("12"); it reads the tab's label now. Fixed (79b94fad2).
27. “Share…” on a digest page: the preview faded in and “Copy” went live before the picture was on its canvas, so it showed blank for a moment (the digests walk read a bare 300px canvas twice). Now it is ready once drawn. Fixed (this commit).
Not bugs: the Goals and Tasks tab rows cut at one end beside an open item are the sideways-sliding row you asked for on 12 Dec; the gap in the week's Summary is the blank line between two kept paragraphs; "Task added" wrapping showed in one frame only, while it faded out. the Year page cut at the right was a frame taken mid-resize; "The week in figures" blank for one frame is its drawing in.

## The owner's afternoon asks, 18 Dec
28. Menus with a line missing its icon ("Eisenhower matrix" in Tasks' ⋯ menu, Files' "Longest", "Shortest", "Z to A", the Bin's "Oldest binned", a note's "Sepia", "Two inks", "In black and white", and the sidebar's "Writing as"). Why: menu icons come from the words, and words the rules did not know got a blank. Fixed (da3797fbf, 046339a8d). A blank is now marked, the icon unit test reads ticked lines, turned-round sorts and two-way rows, and qa/menu-icons-walk.mjs opens every menu and names any line with no icon where its neighbours have one.
29. Review's empty page: the painting stood 20px in from “Make a card” above it. Fixed: every empty page's painting stands on the page's box edge (cb9c7e151), Books' too (8596e3bef).
30. Gems after Start fresh said "Your gems are in the Archive" twice, in the sidebar's list and on the page. Fixed with the other session's one quiet sidebar line; Questions said "pages", now "questions" (cb9c7e151).
31. "Where is the consistency?": Feed's Liked, Books, Recent and others each had an empty look of their own. Then the owner: "i like the empty pages with ghost made up examples, i just want consistency". Every first-time empty page now shows its faded made-up example: Writing's Edited, Recent, Projects, Feed, Liked, Words, the Sources map, Books, Files, Review's cards, #meeting (5ced00f15 to f2e6c367d). The "Example" line stood 9px left of its painting; now flush (c3fa2bd04). start-fresh measures each.
32. Writing's and Gems' folders showed on the page only with the sidebar closed. Fixed: always listed first (37fe1b238); folders checks it with the sidebar open, hidden and back.
33. The folders walk's List edge check still wanted Favorites' rows level after the owner asked for them indented under their heading. Test fixed (0f2669a1e).
34. Not a bug: after Start fresh the Feed and Tags still show the Inbox's notes, which Start fresh keeps by design ("the Inbox left as it is", start-fresh.ts).
35. The notch's “New note” showed by itself on a workspace switch, hours after the “+” was last clicked, and AeroSpace's ⌥ h j k l could hand the keys to the notch. Why: the notch could take the keys, and kept a ring focused from a click; a key-driven switch showed that focus as the name. Fixed on branch notch: the notch drops its focus when left and takes the keys only while a goal card is open in it. windows-walk checks both.
36. Goals as a tab in Tasks, the current Goals page kept as a fallback (the owner: "ok lets try it and see, but keep the current page for easy fallback"). In progress.
37. Start fresh left every project in sight ("work" with 3 in Maybe and 11 done, eight more). Fixed: every project goes to Projects' “Archived”, once for a book that started fresh before (40c460c20); fresh-goals.test.ts and start-fresh check it.
38. The Calendar showed goals reached before Start fresh ("Settle down" on 31 December). Fixed (1694b1c21, bce16cd6c).
39. Hal AI's #study came back a moment after “Add the tag”, and pressing it again wrote #study three times. Fixed (17ba4f664, 7cdd4ddf1); no test can call the AI's offer.
40. The margin's “Add a note in the margin” stood by the noted line while the pointer was level with the line above or below (break-pointer). Fixed (52683ce42). The grip and + beside it are another session's.
41. The sidebar's right-click said “New folder” twice after “New board” came in: it dropped the menu's first two rows by count. Fixed: from the divider on. folders caught it.
42. With Tasks' All in the Eisenhower matrix, opening a project showed All's 27 tasks in the matrix under the project's name: a project's page shared All's look. Fixed: projects keep their own. menu-icons-walk caught it.
43. week-walk's On ice step counted the faded example's "Visit Hobbiton" as the real one. Test fixed.
44. Open, the owner's call: the example book's stickers (the marble head, the amphora) sit at a fixed place from the line, so in a narrow pane they land on the words ("Morpheus holds out…").
