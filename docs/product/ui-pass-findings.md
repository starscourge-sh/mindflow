<<<<<<< HEAD
# The final UI pass: findings (items 324 and 325)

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
=======
# Final UI pass: findings (items 324 and 325)

Each line: page, book (sb = sandbox, own = the owner's book copy), light/dark, what is wrong, the picture, severity, and fixed (commit) or not (why). The owner's book is private: findings name only the page and the place.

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

<<<<<<< HEAD
Not fixed
- Feed, both: the same floating-switch-as-lead pattern (feed-view.tsx `tabs`), but Feed has no count, so nothing visible is wrong on its line except the hairline before "9 quotes, 5 gems…" which is Feed's own. Left. `feed-1top-light.png`.
- Goals and Stats pass their floating switch as `lead` too (goals-view.tsx:776, stats-view.tsx:216): if either also shows a count, it has the same stray hairline. Outside my area; named for their helper.
- Feed, sb: three header grammars in one stream ("You your decision, in your own words · check back on 5 Dec", "You Question · 14 Nov", "A quote you kept, back after 3 days" above "You Quote · 28 Nov"). `feed-1top-light.png`, `feed-1top-dark.png` (own). Inconsistent. Not fixed: needs one decided post header; a design choice for the owner.
- Review, sb, both: "39 days in a row now · 2 rest days in hand" wraps to three lines while the other three numbers take two. `review-1top-light.png`. Small. Not fixed.
- Review, both: the year grid stops about 320px short of its card's right edge (it fits whole weeks only). `review-1top-light.png`. Small. Not fixed.
- Review, sb, Paper: each deck tile has a tall empty middle between its counts and its foot. `review-3foot-light.png`. Tacky. Not fixed: needs a look decision (cover, sample card) against the 3D book bar.
- Review, own: one deck "Empty: click to make a card" while "How much of each book has cards" says 2 of 25 pages have cards and the year has 1 review: those cards sit in no deck. True, but reads as a contradiction. Not fixed.
- Queue, sb: "5 to read" (top line), "Up next 5" and "2 of 7 read" say the same count three ways on one screen. `queue-1top-light.png`. Duplication. Not fixed: which one goes is a call for the owner.
- Queue, sb: Read rows are one line with the date on the right; Up next rows are two lines with "Note · added yesterday" under. Same object, two row shapes. Inconsistent. Not fixed.
- Looked up, own: Wikipedia meanings repeat the headword ("Byzantine Empire  The Byzantine Empire, also known as…"); some headwords lowercase ("digest", "skeuomorphism") beside capitalised ones. `lookups-1top-dark.png`. Small. Not fixed (the person's own words and the source's text).
- Sources, sb: one work split into many sources ("Hamlet, Act 5, Scene 2", "Act 2, Scene 2", "Act 1, Scene 5", four "Pride and Prejudice, chapter N"). `sources-3foot-dark.png`. Duplication. Not fixed: grouping a work's parts is a data change.
- Sources, own: "Recently cited" puts 35 people with "No notes yet" first. `sources-1top-light.png` (own). Not fixed: true to the data; worth a look whether empty people should sort last.
- Sources, both: "New person", "New source" and "Add a work" side by side; a newcomer cannot tell a source from a work. Not fixed: naming decision.
- Map, own, dark: dots about 3px and dim grey on near black, spread thin over the whole pane. `map-1top-dark.png`. Small. Not fixed.
- Tags, both: the search box and the Most used / Lately / A to Z switch sit in the page body, where every other list keeps search and sort in the top line. `tags-1top-light.png`. Inconsistent. Not fixed: moving them changes tags-view's layout; worth doing in the next round.
- Writing, sb: the sidebar says Gems 122, Writing's Gems tab says 115; sidebar Writing 23 against "11 pages, 7 folders". `articles-1top-light.png`. Numbers. Not checked to the bottom in time: needs the two queries compared.
>>>>>>> ce462fc69 (UI pass findings for Library and remembering: what each picture showed, what was fixed, and what still needs a decision)
=======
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
>>>>>>> a0ef1c4 (UI pass findings, Library and remembering: the second round's decisions and fixes, and what is still open)
