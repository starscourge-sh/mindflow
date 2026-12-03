# The final UI pass: findings (items 324 and 325)

<<<<<<< HEAD
Each line: page, book (sb = sandbox, own = the owner's book copy), light/dark, what is wrong, the picture, severity, and fixed (commit) or not (why). The owner's book is private: findings there are told by page and place only.

## Journal, Calendar, Tasks

Pictures read: every frame of the 12 pages in `pass/sb/` and in `pass/own/`, light and dark (round two read the owner's dark frames, all 30). Dark matched light; the faults found in the owner's dark frames are under "Round two". The whole UI references board was read (152 pictures, as contact sheets).

### Numbers that do not add up
- [x] Later, sb and own, light and dark: the tag group's count is not its rows. sb "No tag yet 17" over five tasks beside "5 to go"; own "No tag yet 105" beside "16 to go" (`later-1top-light.png`). The count was taken before light subtasks were dropped and before a folded task's steps were tucked away. Broken. Fixed b46f3b050: counted after the subtasks are laid, from the rows drawn.
- [x] Matrix, sb and own: "37 tasks" (own "136") beside All's "26 to go": the Matrix counted Maybe and light subtasks, which no list shows as rows (`matrix-1top-light.png`, `alltasks-1top-light.png`). Inconsistent. Fixed adab517b8.
- [x] Tasks Today, sb and own: "Today's three 3" over three slots (`today-1top-light.png`). Small. Fixed ae9f6dcf5: the heading is its name alone; the slots show what is filled.
- [x] Matrix, own: "Plan 0 tasks" over "Nothing here", said twice (`matrix-1top-light.png`). Small. Fixed b69bd16b8.
- [ ] Week page and Month page, sb: "8 going at once, 1 past the 7 you set" over a Week list of two habits (`weekpage-3foot-light.png`). Not a fault: the 8 are the daily habits and the goals together, and the Month page lists the other six and says "The 2 daily ones are asked in the week's review instead". Left.

### One thing, one word, one look
- [x] Week page, sb: the day strip says "10 kept", "6 kept", "39 kept" under "Caught this week", beside earlier weeks' "21 caught" (`weekpage-2mid-light.png`). Inconsistent. Fixed f51f2861b: "caught".
- [x] Calendar, sb and own: "Week 49 · Nov 30 – Dec 6" (month first) where the Journal says "30 Nov – 6 Dec '26" and tasks say "Late · 30 Nov" (`calendar-1top-light.png`); the event popover said "Thu, Dec 3". Inconsistent. Fixed 3b3bf0ac2: day first in the Calendar's range, its Day title and the event panel.
- [x] Journal day, sb: an event reads "9:30 to 10:30" under "On the calendar" while the Calendar's block a step away reads "09:30 – 10:30" (`day-1top-light.png`, `calendar-1top-light.png`). Inconsistent. Fixed 3b3bf0ac2: the day says the Calendar's words.
- [x] Month page, sb: "Earlier months" cards say the month twice, "Nov '26" over "November", for every month with no page (`monthpage-3foot-light.png`). Duplication. Fixed a6cf60dd9: the line over a pageless month's name says only its year.

### Text and controls
- [x] Goals, sb and own, light and dark: on the floating tab bar the chosen pill's count is grey on the dark pill, "Goals 6" reads "Goals" (`goals-1top-light.png`, `goals-1top-dark.png`). Broken (contrast). Fixed b730e471d in tab-chips.tsx, so every floating bar with counts gains it (Goals, Questions, Review, Feed, Stats, Tasks).
- [x] Goals, sb: two hint lines at once, the drag line over the list and the page's own line at the foot (`goals-1top-light.png`). Duplication (one voice). Fixed 3ae954b47: the drag line waits until the page's line is put away (OnceHint's new `after`, the same rule deck-due already used).
- [ ] Year page, sb: the line under "2026" ends "...on its month's page," (`yearpage-1top-light.png`). Not a fault: the picture caught the sentence typing in (`Typed`); it ends "...as these examples do." Left.
- [ ] Month page, sb and own: the legend under the grid sits behind the floating Day/Week/Month bar at the top of the page (`monthpage-1top-light.png`). Not a fault: the page scrolls and the legend clears the bar; every page with a foot bar does the same at its first screen. Left.

### Looks (tacky or first-draft)
- [x] Day page and Tasks Today, sb and own: Today's three are numbered 1, 2, 3 under their tick circle, on the meta line, not beside the name (`day-2mid-light.png`, `today-1top-light.png`). Tacky. Fixed 9feb93e74: a hanging numeral in the margin left of the circle, level with the name, clear of the three's band (and the same in an empty slot); the row keeps the room the number had, so a slot and the task that fills it stay one height, and the drop target is unchanged. Probe lines in `qa/task-in-session.mjs` (check "0 ..." and the two session checks rewritten for the number staying put).
- [x] Day page, sb and own: a lone "Versions" button floats at the right on its own row, with an empty band above it (`day-1top-light.png`). Tacky. Fixed 2da0b659a: a clock beside the day's arrows in the bar, where the page's date is (tip "Earlier versions of this day's page"); the row is gone and only the stepper shows there while you look back.
- [x] Day page vs Week and Month pages: the Day's picture is a rounded card with the title over it; the Week's and Month's fade into the page with the title under it (`day-1top-light.png`, `weekpage-1top-light.png`). Inconsistent. Fixed a5e09a7c7: one hero, the Day's. Why: the board's Dia "Tuesday Brief" masthead (a painting set as an object with the page's name on it) and the 3D book's bar (a made thing with edges, not a wash fading into the page) both point at the card. Week, Month and Year now wear the painting card with their name in the heading face over it and their dates under it; with Scenery off the old title stands in its place.
- [x] Year page: no picture at all, where Week and Month have one (`yearpage-1top-light.png`). Inconsistent. Fixed a5e09a7c7: its own painting picked by the same code as the Week's and Month's (scenery.tsx `choose`, seed `year:2026`, from the same public-domain scenery folders, never a near-black one and never one another banner shows).

### Round two (owner's dark frames, and the lead's asks)
- [x] Journal day, own, dark: one note stood under "Captured" (struck through, "Resolved") and again under "Resolved" (`day-3foot-dark.png`); sb had the same shape (`day-3foot-light.png`). Duplication. Fixed 7f04e3f41: a note caught and settled the same day stands once, under "Resolved".
- [ ] Journal day, own, dark: a "What's new in Haligtree" panel sits in the day's page with news dated 12 Oct and 10 Oct, seven weeks old, and keycaps "G" "D" loose after a "Show me" (`day-2mid-dark.png`). Stale and tacky. Not fixed here: the panel is `whats-new.tsx`, the Home and capture helper's area (checklist "What's new"); passed to the lead.
- [ ] Calendar Month, own, dark: scrolled to its middle and foot the month view reads "December 2049" and "November 2199" (`calendar-2mid-dark.png`, `calendar-3foot-dark.png`): the months scroll on for centuries. Small (no one scrolls there by hand). Not fixed: the month list's length is the Calendar's scroller design; left for the lead to judge.
- [ ] Tasks, own, dark: "Maybe 30" at the foot of Later and "Maybe 31" at the foot of All (`later-3foot-dark.png`, `alltasks-3foot-dark.png`). Not a fault: each tab's Maybe holds the tasks whose home is that tab; All holds every one.

### Retake to see each fix
- Tasks › Later, sb and own, light: the tag group counts equal the rows and "to go".
- Tasks › Today, sb, light: "Today's three" heading with no number.
- Matrix, sb and own, light: the count beside All's "to go"; own's empty "Plan" box.
- Week page, sb, light, middle: the day strip says "caught".
- Month page, sb, light, foot: "Earlier months" cards ("2026" over "November").
- Calendar, Week, sb, light, top: "Week 49 · 30 Nov – 6 Dec"; Calendar Day view title; an event opened in the side panel.
- Journal day, sb, light, top: "09:30 – 10:30" under "On the calendar".
- Goals, sb, light and dark, top: "Goals 6" readable on the chosen pill; one hint line only (the page's), and after "Got it" the drag line.
- Tasks › Today and Journal day, sb and own, light and dark: the three's numbers in the margin, level with each name, clear of the band; an empty slot's number the same.
- Journal day, sb and own, light, top: no "Versions" row; the clock beside the arrows in the bar, and pressing it shows the stepper above the writing.
- Week, Month and Year pages, sb and own, light and dark, top: the painting card with the name over it; Year with its own painting. Also with Scenery off in Settings: the old titles in place.
- Journal day, own and sb, foot: a caught and settled note under "Resolved" only.

## Library and remembering

Pages: Review, Queue, Gems, Questions, Looked up, Sources, Writing (articles), Files, Feed, Map, Tags. Pictures read: every `review`, `queue`, `nuggets`, `questions`, `lookups`, `sources`, `articles`, `media`, `feed`, `map`, `tags` frame in both folders, top/middle/foot where taken.

Fixed
- Review, sb, both: the Film deck said "1 due · 1 not studied yet" over "1 card": a new card was counted both as new and as due (its due date is set when it is made), in your own decks only; shared decks already counted it once. `review-3foot-light.png`. Numbers. Fixed b73da6055 (decks.tsx `ownDecks`).
- Queue, sb, light: a Gem row and a Page row wore the same page drawing as a Note; the sidebar and Recent draw a gem's books and a page's page. `queue-1top-light.png`. Inconsistent. Fixed eb98dbff2 (lib/reading-queue.ts `kindOf`, used by the Queue page, Home's small queue and the queue panel).
- Queue, own, dark (empty): the example's "Up next" island stood 20px wider on each side than the painting and the Example line above it. `queue-1top-dark.png`. Layout. Fixed eb98dbff2 (queue-view.tsx).
- Gems, own, light/dark: every gem with no card and no source ended "4d ·", a dot with nothing after it; sb dark: "1y · · #work", two dots. `nuggets-1top-light.png`, `nuggets-2mid-light.png` (own), `nuggets-3foot-dark.png` (sb). Bug. Fixed 8abae2636 (items-view.tsx `rowOf`: no sub line when there is nothing to say). Writing's Gems tab used the same rows, so it is fixed there too (`articles-2mid-dark.png`, own).
- Questions, both: the count sat on the right behind a hairline with nothing before it, because the floating Open/Answered/Looked up/Words switch was passed as the line's "lead" while it is drawn at the foot. Gems and Queue open their line with the count. `questions-1top-light.png` (sb), `questions-1top-dark.png` (own). Inconsistent. Fixed 43bca613b (items-view.tsx).
- Looked up, both: same stray hairline, and the count said "8 items" / "10 items". `lookups-1top-light.png` (sb), `lookups-1top-dark.png` (own). Inconsistent / text. Fixed 0d4b20bfc ("8 looked up", count at the left; home.tsx, captures-view.tsx unit, questions-view.tsx wrapper takes no room).
- Sources, both: the search box read "Find a person or a so", cut off; the sort said "Recents". `sources-1top-light.png` (both), `sources-3foot-dark.png` (sb). Text cut off. Fixed cfea4e8b6 ("Find by name", "Recently cited").
- Files, both: Recent tiles read "Recording · Added ..." and "Video · Opened 29 ..." cut short; the tape, cover and play mark already say the kind. `media-1top-light.png` (sb), `media-1top-dark.png` (own). Text cut off. Fixed 1ef075db4 (files-shelves.tsx; a document keeps its kind word, its face may be only an icon).
- Review, own, light: "50% of days studied" over a year's grid with one filled square: the share counts from the first review, not the year. `review-1top-light.png` (own). Numbers. Fixed 797f411eb ("of days since you began").

Fixed in the second round (the lead: decide, do not park; the whole ui references board read, 164 pictures, as contact sheets)
- Goals, both: the same stray hairline as Questions, its floating switch passed as the line's lead. Fixed b1d9e0434 (goals-view.tsx). Stats passes its switch the same way but shows no count, so its line has no hairline: left as is.
- Feed, both: three header styles in one stream. Decided: one header line for every post, who, what it is, when, then why it is here ("You Quote · 28 Nov · back after 3 days", "You Decision · check back on 5 Dec", "You Someday goal · on your life list since 25 Oct"). Why: the post line already said who and what, so a second sentence over it in another grammar only repeated it. App-made cards (Review due, pairs, insights) keep their label over the card: app-made looks app-made. Fixed 8ec690c7c (feed-view.tsx; qa/feed-insights.mjs updated for the new words).
- Review, sb: the streak wrapped to three lines. Now "in a row, 2 rest days in hand", two lines at most. Fixed c1c540913.
- Review, both: the year grid stopped short of its card. A whole year now grows its squares (up to half again, in half pixels) to the card's width; narrower windows keep the old size and drop the oldest weeks. Fixed c1c540913 (study-stats.tsx).
- Review, sb, Paper: empty deck middles. Decided: the tile is the deck's top card, so its middle is that card's face, ruled as an index card (red head rule, faint blue lines, the deck's first question written on them in serif italic, three lines at most, lines carried on below). Why: true (it is the deck's real first card), and it is the board's printed-card and journal-page detail, not a decoration. Fixed 03a617cc1 (deck-shelf.tsx, main.css `.mf-deck-face`).
- Queue, sb: the count said three ways. Decided: the top line's "5 to read" is the count; Up next's head drops its number (uncounted); "2 of 7 read" stays, as progress, a different fact. Read rows are now Up next's shape: name over "Gem · read 29 Nov". Fixed 3e6b6ff7b (queue-view.tsx).
- Looked up, own: meanings repeated the headword. The shown line now drops a leading "The X," / "X is" (Heliocentrism  A superseded astronomical model); what was looked up is stored whole. Fixed 965a849e8 (note-list.tsx `meaningShown`, used by every word row). Lowercase headwords left: they are the person's own words.
- Sources, both: three "New" buttons. Decided: one "New" menu in two islands, "By name" (A person: someone your quotes are by; A book, film or place: just its name, to cite it) and "A work, with its details" (DOI or ISBN, Zotero, BibTeX). Why: the difference is said in place at the moment of choosing, with no new word to learn. Fixed c4b4ff744 (source-page.tsx; the data-add-work, data-add-work-doi, data-from-zotero marks kept, so qa/citations.mjs still finds them).
- Sources, sb: a work split into many. The view now puts parts cited two or more times under their work's name as a section ("Hamlet": Act 5, Scene 2 / Act 2, Scene 2 / …; "Frankenstein": Chapter 10 (1831) / …); one part alone stays a plain row. Stored names and pages unchanged. Fixed c4b4ff744.
- Map, own, dark: dots lifted toward white on a dark page (a plain note's grey was mixed with the black page itself). Fixed 2c5aa9d44 (graph-canvas.tsx; the Inbox graph draws with the same code, so it reads better there too).
- Tags, both: "Find a tag" and "Sort:" (Most used, Lately, A to Z) now on the top line, the Display sort menu every list uses. Fixed b9a12d2f0 (tags-view.tsx). The order chosen before is not carried over (no migrations in development).
- Writing vs sidebar, sb: both counts were right. Writing's top-level tabs count only what is in no folder (folders.ts 'unfiled'); the sidebar's Gems 122 counts every gem, and Writing 23 every page. The tabs now say "Loose pages 11" and "Loose gems 115", with a tip. Fixed ee34e54b7 (folder-view.tsx).

Still not fixed
- Review, own: one deck "Empty: click to make a card" while "How much of each book has cards" says 2 of 25 pages have cards: those cards sit in no deck. True to the data; worth a line on Review saying how many cards are in no deck.
- Sources, own: "Recently cited" puts people with "No notes yet" first. True to the data.

## Home, Inbox, capture, ⌘K

Read: home, inbox, captures, whatsnew, tidy, decide, cmdk (top, middle, foot; light and dark) in both books. No `box-*` pictures were in either folder, and both `cmdk-*` pairs show other pages (Decide, and an Inbox capture with a toast), so quick capture's box and ⌘K were not seen: retake them.

1. Sidebar, every page, both books, light and dark: the "More below" ↓ pill sits on the last row in full ink and cuts its name in two ("Readi↓ng", "Questi↓s", "Red p↓ blue pill?"). home-1top-light.png and every other frame. Tacky. Fixed: the sidebar list fades over 3.5rem at every width (was 2rem), so the row under the pill is under the fade. Commit "The sidebar's last row fades under its ↓".
2. Inbox, both books, light and dark: a word (Sonder, digest, Dry run, Anagnorisis) is drawn with no square in front, on the list's own edge, while every other row has its picture square and its title 82px in. inbox-2mid-light.png (sb), inbox-1top-light.png (own), cmdk-2typed-dark.png (sb). Inconsistent. Fixed: a word row leads with the same square (its picture or its kind's mark) as every row. Commit "Words in the Inbox line up with every other row".
3. Home, "Your newest page", sb, light and dark: a list note's lines run together into one sentence ("Jane Austen Frankenstein, Mary Shelley Hamlet, William Shakespeare Meditations"). home-1top-light.png. Broken. Fixed in the main process (main/book-home.ts): a line with no stop at its end keeps a " ·" after it. Restart the dev command to see it. Commit "Home's excerpts keep a list's lines apart".
4. Home, Start here, own, light: "Inbox 13 new this week · 7 older wait" while the Inbox's own foot says "3 older captures, from before 26 November". home-1top-light.png against inbox-3foot-dark.png. Numbers that do not add up. Cause: Home counted by capture date over a fixed 7 days; the Inbox counts by its own rule (Settings' "Inbox shows", and a note edited, imported, snoozed or pinned lately is recent). Fixed: Home uses the Inbox's rule and days, and says "this week" (7 days), "in the last N days" or "waiting" (all). Commit "Home's Inbox numbers are the Inbox's own".
5. "captures" page, both books: the tab says "Haligtree" with a window icon over Home's content. captures-1top-light.png. Broken. Cause: an id the app does not know draws Home (home.tsx's fallback) but named itself by the app's name. Fixed: such a tab says "Home" with Home's house. Commit "A page the app does not know is named Home".
6. What's new tab, both books: the window icon (no icon of its own); "What Haligtree can do" had the same. whatsnew-1top-light.png. Inconsistent. Fixed: What's new wears a sparkle, the powers page its compass (as the sidebar foot draws it). Same commit as 5.
7. Home, Continue reading, own, light and dark: book covers are flat prints, no thickness, spine or shadow, beside the Settings book's standard. home-2mid-light.png, home-2mid-dark.png. Tacky. Fixed: a book being read is drawn bound: the hinge's shadow, ridge and groove a little in from the spine, light across the board, the block of pages at the fore-edge and foot, and its shadow (picture-row.tsx `data-book-face`, pdf.css). Square corners kept (the owner, 27 Nov). Commit "Books part way through are drawn as bound books".
8. Tidy, sb, light: its two actions ("Tag T", "Come back Thursday C") are loose words while Decide's sit in labelled islands; "Next" and "Done" sit 3px lower than the islands' buttons in Decide. tidy-1top-light.png, decide-1top-light.png. Inconsistent. Fixed: Tidy's ways are an island named "Tidy"; Next and Done sit on the islands' line. Commit "Tidy's ways sit in an island, as Deciding's do".
9. Inbox beside an open capture (narrow list), sb, dark: wrapped notice lines touch ("...catches you up. Review now" runs straight into "Deciding day:"). cmdk-2typed-dark.png. Layout. Fixed: each line keeps 4px above and below (a one-line notice is the same height as before). Commit "Inbox notices keep room between them in a narrow list".
10. Inbox, sb, light: "Previous 7 days 19" reads as one phrase: name and count in the same grey and weight. inbox-1top-light.png. Small. Fixed (kept-groups.tsx, shared by every list grouped by date or kind): the name a step stronger. Commit "A list's group name stands apart from its count".
11. What's new, sb, light: "without touching the note itself; ; puts the caret there" reads as a typo. whatsnew-3foot-light.png. Small. Fixed: "...the note itself. The ; key puts the caret there." Commit "What's new says which key, not a stray semicolon".
12. Home, Start here, own: "Pick up where you left off  AI Engineering  · Book": 8px before the dot where every other line has a word space. home-1top-light.png. Small. Fixed. Commit "Pick up where you left off spaces its dots as the lines under it".
13. Inbox, both books: the "Graph" chip stands alone on a line of its own at the far right, under the notices. inbox-1top-light.png. Inconsistent. Fixed (round 2, decided): Graph is a view of the list, so it moved into the Inbox's toolbar beside "Sort" and the panes, one control in one place, never alone on a line. The kind chips keep their row. GraphChip is deleted; probes ghost-link and ghost-link-book click `[data-graph-toggle]`.
14. Inbox, Home and Tidy, both books: "2 old captures to tidy" beside "81 older captures, from before 26 November" and Tidy's "1 of 19": three counts, "old" in two of them. inbox-1top-light.png, tidy-1top-light.png. Inconsistent words. Fixed (round 2, decided): one word, one rule each. "Older" only for what is past the Inbox's days (Home's "7 older wait", the Inbox's foot, and now "older captures were put away today"). Today's few brought back (rot) say "2 captures picked for today's tidy", and Home's section is "Picked for today's tidy". Tidy's count says what it counts: "1 of 2 picked for today" or "1 of 19 from this week"; Deciding's "1 of 12 to decide" (qa/decide-pass.mjs expects it). Settings' "Old captures" section is the Settings helper's to rename.
15. Home, Start here, both books: about 400px of empty card between the sticker and the lines. home-1top-light.png. Tacky. Fixed (round 2, decided: close it up, since nothing true needed the room): the heading and sticker take only their own width and the day's lines the rest (home-brief.tsx, `auto` first column, 48px gap).
16. Home, "Who and what you took from lately", sb: "Person · 1 quote · 1 othe..." cut. home-2mid-light.png. Small. Fixed (round 2): "1 quote · 1 note", which fits.
17. Home, Continue reading, own: "p. 29 · 53 of 535" beside "p. 247 of 423": the second number unexplained. home-2mid-light.png. Small. Fixed (round 2, decided): a book whose printed pages differ from the file's says "p. 29 · 53 of 535 in the file" (pdf-library.tsx ReadingRow only; the scrub overlay keeps its short form).
18. Tidy, sb: the tag shows twice, as a chip on top and in the body's last line. tidy-1top-light.png, decide-1top-light.png. Duplication. Left as reasoned (lead agreed): the body's last line is the note's own words.
19. What's new, both books: the newest entry was 10 October. whatsnew-1top-light.png. Stale. Fixed (round 2): two new release pages from the work list's done items and their commits, newest first. 2 Dec "Search that remembers, and a calmer Feed" (⌘K's Suggested; the Feed only from your own book). 27 Nov "Citations, columns and the writing desk" (Stretch and Surprise me, Cite a source, columns, a random note and 1 to 7 ratings, How you got here, Live Text on a paused video). Each name was checked against the code (slash titles, ⌘K labels, Feed labels) before it was written.
20. Decide and Inbox, both books: violet "Go through..." and "A year old, and not tidied yet" on brown pages. Left as reasoned (lead agreed): violet is the reading pass's own mark app-wide.
21. Journal Day page (found by the Journal helper): a What's new panel with news from 12 and 10 October, and loose "G" and "D" keycaps after "Show me". Fixed (round 2): the card on Home and the Journal asks only with news from the last 30 days (older stays on the What's new page), and keys after "Show me" read "or press G D", on the card and the page alike.

### Round 2: quick capture's box and ⌘K (pictures in `pass/sb2/` and `pass/own2/`)

22. Box, Tasks tab, sb, light and dark: the add field's lesson is cut, "Add a task, with the date in the words · >project to fi…". box-today-light.png. Text cut. Fixed: the field says "New task, date in the words", so the lesson TaskInput adds after it fits whole (today-panel.tsx; the same field on the Tasks page).
23. Box, Review tab, both books: the answer field's placeholder wraps to two lines over its ruled line ("against the card." sits on the rule). box-review-light.png (sb), box-review-dark.png (own). Text over a line. Fixed: "Type the answer first, if you like: ⌘↵ checks it", one line (review-view.tsx).
24. ⌘K typed "the", sb: the project "The Hab" is listed under "Actions", where it reads as a verb. cmdk-2typed-light.png. Truth. Fixed: the group is "Actions and places" (projects, Decks, Liked and the like open places).
25. Box, Inbox tab, both books: a word ("digest") has no square, on the list's edge. box-inbox-dark.png (own). Inconsistent. Fixed by item 2 (the box draws the same row).
26. Box, Inbox tab, both books: the Inbox tab has no count while Tasks, Review and Saved do. box-inbox-light.png. Decided, left: the code says why on purpose (App.tsx counts): the Inbox is somewhere to set things down, never a queue with a number on it. Home and the Inbox page give its numbers.
27. Box, Inbox tab, sb: "Start here" twice, as the pinned row and as the list's first row. box-inbox-light.png. Duplication. Left: the pinned strip is your pins, kept on top of every tab; the row is the capture in its place in the Inbox.
28. Box, Inbox tab, sb: the kind chips run off the panel's edge ("Check b…"). box-inbox-light.png. Small. Left: it is a row that scrolls sideways and fades at its end, as every chip row does.
29. Box, both books, dark: a dark hairline across the top of the card, about 20px down, from the writing's left edge almost to the right. box-inbox-dark.png, box-review-dark.png. Small. Not fixed: not found in the code without running the box; the lead should take one dark frame with the element picker, or name it from the DOM (`document.elementFromPoint` at that line).
30. Box, Review tab, sb: the progress line is a short grey stub at the left of "1 of 27  11 new today", with "about 3 minutes left" centred under it, while everything under is set left. box-review-light.png. Inconsistent. Not fixed: the Review helper owns the session bar (review-view.tsx); passed on.
31. ⌘K empty and typed, both books: the active row is a clear fill now (the owner's "barely see" is answered), the preview card is large for a two-line preview ("The Hab", "A project in Tasks, 4 open"). cmdk-2typed-light.png. Small. Left: the preview's size is fixed so it never jumps between rows.

Retake for both rounds: the sidebar foot on any page (both books, light and dark); a tab on view `captures` and the What's new tab; the Inbox with words, light (sb top and middle, own top) and its toolbar with Graph; the owner's Inbox foot beside Home's "Start here"; Home's "Start here" (both books, wide); "Your newest page" (sb); Continue reading (own, light and dark); "Who and what you took from lately" (sb); Tidy opened from "Tidy them" and from the Inbox, and Decide (sb); the Inbox narrow beside a capture (dark); What's new top (both books) and the Journal Day page; the box's Tasks and Review tabs (both books); ⌘K typed "the".
=======
Each line: page, book, look, what is wrong, the picture, severity, and fixed (commit) or not (why). Pictures are in the
session scratchpad's `pass/sb/` (sandbox), `pass/own/` (a copy of the owner's book) and `dj/` (the digest).

## Stats, Settings, the rest

### Stats ("At a glance")
- Both books, both looks. "How you find things" draws a full-width row for every way in, most at 0 and 0%: in the sandbox ten rows of zeros under one of 26. `sb/stats-3foot-light.png`, `own/stats-3foot-dark.png`. Tacky. **Fixed** 020b77962: a bar only for what was used; the rest named in one line ("Not used yet: ..."). Same for "Pages you open most" ("Not opened: ...").
- Both books. Way names cut mid-word: "⌘K commands, like “Go to Inb…”", "A sticky, a note window or the ...". `sb/stats-3foot-light.png`. Text. **Fixed** 020b77962: shorter names, wider name column.
- Owner's book. Today: "2 things noted down" then "You noted down 2 things." `own/stats-1top-dark.png`. Duplication. **Fixed** 020b77962: the sentence says only what else happened ("You also ..."), else nothing.
- Both books. This week: "8 things noted down since Monday" then "You noted down 8 things since Monday, up 33%". `sb/stats-1top-light.png`. Duplication. **Fixed** 020b77962: "Up 33% on the same days last week. You closed 7 tasks."
- Both books. Days you opened it: "75 of the last 84 days" in the heading and again as the sentence's start. `sb/stats-2mid-light.png`, `own/stats-2mid-dark.png`. Duplication. **Fixed** 020b77962.
- Both books. The year of writing cuts its first month's name to "ar" at the left edge. `sb/stats-1top-light.png`, `own/stats-1top-dark.png`. Text. **Fixed** 020b77962: the cause was cells sized in rem while the room and the month columns were reckoned in px, so the grid ran wider than measured; cells are now 10px (days-heatmap.tsx, shared with Home's twelve weeks).
- Dark. The writing key says "the darker the more words you wrote", but in dark the most is the lightest. `own/stats-1top-dark.png`. Truth. **Fixed** 020b77962: "the bolder the more", Review's own words for its year.
- Owner's book. "Pages you open most: 1,823" beside "things found again: 1,880": two different measures (pages; pages and notes), each says so in its sentence. Checked, not a bug. Round 1,000 and 200 checked against main/usage.ts: no cap.
- Month and year tabs: not in the pictures (only "At a glance" was taken). Not checked by eye.

### What Haligtree can do (powers)
- Both looks. The how-to on a card cut at two lines: "...or of bullets with bullets under them, then..."; 19 of the cards' how-tos were longer than two lines. `sb/powers-2mid-light.png`. Text. **Fixed** 5e49f6602: room for three lines under the sheet (canvas 17 to 18rem), the three longest said shorter.
- Dark. The embeds card's picture is a flat dark-green bar over "route-map.png": reads as a picture that failed to load. `sb/powers-3foot-dark.png`. Tacky. **Fixed** 5e49f6602: a drawn street map, river, dotted walk and pin.
- Big empty paper on some demo sheets (Properties, the Stoics line) in still frames: the demos animate, the frames catch a step. Not fixed: needs frames through the animation to judge.
- Card title "Obsidian embeds come with it" names an app in UI copy. Not changed: the feature is that app's own syntax; owner's call.

### Archive
- Sandbox, light. Empty Archive is a blank page under one header line, "Nothing archived yet"; the Bin, empty, shows faded examples. `sb/archived-1top-light.png`. First-draft / inconsistent. **Fixed** 9f2ed9c8c: three faded example rows (Archive's own EntryRow) with "Try it".
- Owner's book, dark. An archived empty folder says "0 things archived". `own/archived-1top-dark.png`. Small. **Fixed** 9f2ed9c8c: "An empty folder".
- Counts add up: 0 + 663 + 40 + 121 + 22 = 846, the header's figure.

### Bin
- Both books. Rows say their kind as a grey word ("Note", "Task") while the chips above and Archive's rows show the kind's icon. `sb/discarded-1top-light.png`, `own/discarded-1top-dark.png`. Inconsistent. **Not fixed**: the Bin is drawn by the shared table row (TABLE_ROW, its lift-away on Restore); moving it to Archive's EntryRow is its own change.
- Counts add up: "Restore all 197" equals "197 things".

### Settings
- Both books. The `settings-*` pictures show the Decide sheet, not Settings (a Decide session was open when they were taken). `sb/settings-1top-light.png`, `own/settings-1top-dark.png`. **Not checked**: no picture of Settings; retake.

### The digest (Wrapped), month, sandbox
- Notes, both looks. The arrival frame is only the backdrop, no page yet. `dj/notes-01-intro-dark.png`. Taken mid-arrival. Not a finding until retaken at rest.
- Journal. Title page "In this issue" is empty under its rule. `dj/journal-01-intro-light.png`. The contents write in one by one after the ticket lands; the frame was taken before. Retake at rest to judge.
- Journal. "You wrote in your journal on 8 days" (journal page) while "What went well" says "22 nights of “What went well today?”". `dj/journal-08-journal-light.png`, `dj/journal-09-well-light.png`. Numbers. **Fixed** 21815861f: a night's answers at Close the day count as a day in the journal (main/wrap-book.ts).
- Notes, dark. "The tag you kept reaching for: #history, on 3 notes, more than any other" beside "#physics 8 notes, #greek-myth 7 notes". `dj/notes-08-tag-dark.png`. Broken. **Fixed** 21815861f: the tag page takes the themes page's own count.
- Journal. "Who you met": "Quoted most, 3 times: Giorgio Vasari" and 9 people, while "Lines" says 7 lines in 5 voices and "Where your lines came from" gives Lives of the Painters 1. The people count reads every capture with a name on it, the lines only kept quotes. `dj/journal-06-met-light.png`. Numbers. **Fixed** 21815861f: the page says what it counts ("named on what you caught, notes as well as lines"; "Named most, on 3 things").
- Journal. Figures: "Busiest hour 9 pm, 46 written then" beside "44 things caught". The hour counts notes and gems. `dj/journal-12-figures-light.png`. Numbers. **Fixed** 21815861f: "46 notes and gems".
- Journal. What went well's strip: "Days written on" wraps to two lines, and reads as the journal's days. `dj/journal-09-well-light.png`. Text. **Fixed** 21815861f: "days of writing".
- Journal. Day by day key names the filled and ringed dots but not the grey ones (days not written). `dj/journal-08-journal-light.png`. Small. Not fixed (time).
- Journal. Title page spends a figure: "You snagged more than last month. Things caught: 44, against 15 the month before." The owner: "do you not know what suspense is?" `dj/journal-01-intro-light.png`. Tacky. **Not fixed**: the figure line is work list 210's, kept on purpose so Home's cover and the title page never seem to disagree; holding it back needs the owner's word.
- Journal. Learned, What went well: near-identical lines ("Walked to the river before work, night 29.") are the probe's seeded data, not the app's. Not a finding.
- Foot: "Esc or click outside to close" in place of "HALIGTREE" until the pages are first closed, which moves the pager about 150 px between openings. `dj/notes-11-days-light.png` against `dj/journal-11-habits-light.png`. Small. Not fixed: it never moves within one opening.
>>>>>>> 59976e6dc (UI pass findings for Stats, What Haligtree can do, Archive, the Bin, Settings and the digest: each with its picture, fixed in which commit or why not)
