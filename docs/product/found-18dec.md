# What the lead found, 18 Dec

## Start here (18 Dec, evening): where every session left things

All sessions are stopped. Main is the one to work on (b2bc5ddd8 or later). Restart the dev app (⌘Q, then npm run dev) to get Start fresh's one-time passes.

On main and tested: review at 30,000 cards, Start fresh leftovers, picture drag and see-through carry, sources and heading links to a split, the quote shortcut ("> "), pictures that would not lift, the lock's menu lines (unit test 7/7).
On main, not yet seen in a test run: the lock in the main window (box-parity steps), the grip left over a citation after a picture carry (b2bc5ddd8), the digest title page fit, the margin-room grip by a long wrapped line.

Open, in order:
1. A quote's "who said it" is set as the credit while still being typed (sandbox-works "a quote of their own"). Passed at 90659a820; suspect 345f5856d (a line carried out of a quote). Run `scratchpad bisect-quote.sh d1e9ec83f` and `345f5856d`; revert or fix the one that fails.
2. One kind of note (branch one-note, worktree .claude/worktrees/one-note, helper branch worktree-agent-a03e93a5dc72ca2f8): not on main. Left: the caret after a right-click menu's "New note inside" / "New board inside" lands on the folder row (two fixes failed; trace every focus change), and opening a note from ⌘K does not show its row in the list ("Rune Sentinel": no row, no "Show more"). Then merge main (the lock touched the same files) and run folders, folders+owner, sandbox-works, box-parity, first-week, note-imports, search-kinds; land when green.
3. The same caret race sits on main, hidden by timing (main opens the board one save later). The menu fix lands with one-note.
4. Digests: the draw-in's frame gaps at 1890 wide are not yet shown clean in the gate (the probe now holds its pictures during the move, 374022326). Rerun digests at load under 15.
5. Editor session's open faults (docs/product/found-18dec-editor.md): drops landing 13 to 130px from their line (break-drag gaps/into/off); the drop line crossing words in toggles and columns. Next: break-pointer QA_ONLY=pointer-margin and break-drag gaps-3 at load under 15.
6. notch session: run start-fresh once on main and read its sheets (its last fixes, Maybe tasks and empty decks, never ran). Gap: no way to bring back a journal day or event that Start fresh put away.
7. Digest storyboard (Figma https://www.figma.com/design/KHwScb4NmMmn0JyOQVzd5Y, storyboard node 4:2): waiting on the owner's verdict; drop items 2 and 7 of its tweak list before building.
8. Main's folders+owner stops at qa/folders.mjs:244 (looks for a Writing page the owner's book lacks); one-note's folders.mjs replaces it.
9. The "Add words" crash (React #185): fix 7fa605b50 on main; one-note's run on the owner's book shows no crash, but no run has checked that step on its own.

Other lists from today: docs/product/found-18dec-lead.md, docs/product/found-18dec-editor.md.

Every problem found today, what it was, and where it stands. Newest last in each part.
"On main" means typechecked and landed; "not yet on main" means fixed on a branch still being tested.

## Start fresh

| # | Found | Why | Status |
|---|---|---|---|
| 1 | Tabs for put-away folders and notes stayed open | Start fresh never touched the tabs | Fixed, on main (682ada286) |
| 2 | Quick capture showed a "Came back" card for an archived note | The card was picked before Start fresh, then shown without checking | Fixed, on main (2d763f6de) |
| 3 | Calendar kept old tasks and "23 late" | Held tasks still counted | Fixed by the other session, on main (3aac099dd) |
| 4 | Goals still "Need you now" | Goals were not put away | Fixed by the other session, on main |
| 5 | Month, Year and Stats counted the old book | Counts did not start from the Start fresh moment | Fixed by the other session, on main |
| 6 | Files showed 355 files of archived notes | Files listed every file | Fixed by the other session, on main |
| 7 | Gems showed five "Example" gems in a real book | Examples showed whenever no gem was in sight | Fixed: examples only in a book that never kept a gem |
| 8 | Goals: two goals with a day still under "Needs you now" | Today's fix only acts on a new Start fresh; your book started fresh before it | Fixed, on main (8bcd35fea): on next start, goals made before your fresh start go on ice once (checked on a copy of your book: exactly those two) |
| 9 | Tags: 14 tags with old counts; #vigil lists a task held in "From before" | Tags counted tasks on hold in "From before"; bug-report and haligtree are Inbox notes, which Start fresh keeps | Fixed, on main: held tasks left out; a tag with nothing left drops off |
| 10 | Sources: "The Law Book" lists the archived note "Heliocentrism" | By design: "Heliocentrism" is still in your Inbox, which Start fresh keeps | No change; a small leak of held tasks on a source page fixed |
| 11 | Calendar: "Hal AI" week line talks about "the patchy fix and the math app idea" | A bug: the "math app" notes were caught at 02:26, before your fresh start at 02:38; the summary read from before it | Fixed, on main: it starts at the fresh moment and skips archived notes |
| 12 | Gems sidebar: a big painting card repeating the page's message | The sidebar drew the same list as the page, empty card and all | Fixed, on main: the sidebar shows one quiet line |

## Review at 30,000 cards (all on main unless said)

| # | Found | Why | Before → now |
|---|---|---|---|
| 1 | Next card took 2 to 3 s | Every grade made every open list re-read all 30,000 cards and 100,000 reviews | 2,735 → 90 ms |
| 2 | Opening a deep deck was slow | The deck's round was worked out from scratch | 507 → 20 ms |
| 3 | Import froze the app for 27 s | One long write | 26,955 → 1,678 ms; the last 1.7 s is filing into folders, waiting for "one kind of note" |
| 4 | "Show more" got slower each press | Every row was redrawn | Now draws only rows near the screen |
| 5 | The "Finished" screen re-read all reviews | Nothing was kept between calls | 154 → 9 ms |
| 6 | Sorting A to Z took 901 ms | A new text sorter per pair compared | 788 → 40 ms (timed directly) |
| 7 | Decks waited for all 30,000 cards | It only needs your own decks | Decks' own read 0.5 ms |
| 8 | Home took 5 to 6 s after studying | Home's reads queued behind whole-book reads | 1,630 ms; goal 1,000, still open |
| 9 | Files re-read every note's pictures after each grade | A grade was treated as a change to Files | 30 → 0 ms |
| 10 | All cards showed "NaN" cards | All cards never came on show: the click was lost while Review loaded | Did not recur; cause not found |
| 11 | All cards took 1.2 s | The card list was read only on open; each card's month got its own date formatter | 1,233 → 403 ms, on main |
| 12 | Decks after import took 1.7 s | Its year of study was thrown away on any write, even a note | Fixed and on main, but the app still measured 1,698 ms: another cause remains |
| 13 | Showing the answer took ~750 ms by the test's clock | Timed inside the window, the answer is painted 75 to 122 ms after Space: the rest was the test tool | App meets 150 ms (139 ms). Late keys: after each grade the app counted every card; fixed, on main: slowest key 838 → 161 ms |
| 15b | Cards you got wrong are slower to move past (149 to 206 ms) | The "comes back once more" notice is drawn the first time then | Open: small, in the shared notice code |
| 15 | Next card, timed inside the window: median 161 ms, slowest 221 ms (goal 150) | Likely: the glowing edge round the answer added a fresh stylesheet every card, so the whole window's look was worked out again each time | Fixed, on main (755ec2261): next card 161 → 98 ms typical, 221 → 147 ms slowest; answer 87 ms. Also seen: two app-wide watchers in ui.tsx cost about 1.2 s over 20 cards |
| 16 | Import got slower in the last run: 12.5 → 22.7 s, main held up to 3 to 5.5 s | Not today's changes: the same import ran 7.3 s and 12.6 s back to back as the Mac's load changed; nothing new runs during it | No fix needed; the 3 to 5.5 s hold is the folder filing step, still waiting for one kind of note |
| 17 | Home and Decks after an import wait about 2 s | Short reads queued behind one long card-list read that could not be interrupted | The list is now read a thousand cards at a time, letting short reads in between: Home's reads 447 → 160 ms timed directly, but in the app Home is still 1,627 ms and Decks 1,536 ms: Cause found: every look at the Feed worked out grade dates for every due card, 6.5 s at 30,000 cards, and Home waited behind it. Now it stops at the two it needs: 6,518 → 85 ms (timed directly). On main (e6be40234). In the app: Decks 1,536 → 1,336 ms, but Home is still 1,593 ms. Cause: Home's pictures wait on a read queued behind the year of study, which read all 90,633 reviews in one go; and Home's own read checked every Anki card's fields. Year of study now read in parts, Anki fields skipped: Home's read 300-1,186 → 72-107 ms (timed directly). On main (a79fa339e). In the app: Decks 1,336 → 977 ms (meets goal); Home 1,593 → 1,343 ms after import, 1,203 ms mid-study (still over); with the helper |
| 14 | The scale test hung 30 s on every click | It dropped the deck as a file:// visit | Fixed in the test |
| 18 | After going to Home and back mid-study, the header jumps from "66 of 716, about 129 minutes left" to "67 of 709, about 89 minutes left" | A bug: cards you missed are promised "once more before you finish", but coming back re-read the queue without them. The minutes are right (your pace today is faster) | Fixed, on main (a15cf20d9): missed cards are kept for the day; test passes (716 before, 716 after) |
| 19 | Keys arrive up to 800 ms late while studying | The sidebar re-read everything after every grade; Sources alone took 1.3 s at 30,000 cards because it copied its whole list once per card | Sources 1,260 → 160 ms (timed directly); the whole window now waits while a card is in front (the sidebar's due count catches up when you leave Review). On main: slowest key 838 → 209 ms in the app |

## One kind of note (not yet on main)

Pages and notes become one kind: a note is in the Inbox, at Writing's top, or in a folder.

| # | Found | Why | Status |
|---|---|---|---|
| 1 | "Make 7 tasks" refused filed notes ("all 7 are out of the Inbox") | Tasks only took Inbox notes | Fixed, on main (5fbf965ce) |
| 2 | The move missed 227 links written as `"id": "article:` | A second spelling of links | Fixed in the move |
| 3 | Notes from gems and "Write from this folder" had nowhere to keep where they came from | The note table had no such field | Fixed: two new fields, copied in the move |
| 4 | ⌘G groups vanished from Writing | Groups only knew gems | Fixed |
| 5 | "Writing as a list" in the sidebar fell back to the tree | Not built for notes | Fixed |
| 6 | A titled note could not be found by its title in ⌘K | Saving a title never marked the note as named | Fixed |
| 7 | Writing's count said "2 items" with 15 things showing | Counted only notes | Fixed: "2 notes, 13 folders" |
| 8 | A note in a folder showed the Inbox menu ("Back to the Inbox"), no "Take out of" | The row menu was never given its folder lines | Fixed |
| 9 | The Gandalf page lost its book, so "The Fellowship of the Ring" asked Wikipedia | Saving a note never updated who and where | Fixed |
| 10 | A window stopped with an editor error on your book | Two side panes read the editor before it was ready | Fixed |
| 11 | Picking two notes in a group listed "Duplicate" twice | Two parts both added the lines | Fixed |
| 12 | The sidebar list's folder arrows were hidden off its left edge | A missing wrapper | Fixed |
| 13 | A moved page lost its visible title | Notes had no title field | Fixed, in the note and its window |
| 14 | Kept notes lost "check spelling as you type" | Notes were set to "only when asked" | Fixed |
| 15 | A group inside a folder is not drawn in the sidebar list (also when a folder is unfolded on Writing's page) | Folder rows had no group drawing or ⌘G for notes | Fixed, being tested |
| 16 | The folders test on your book stops: a note lookup returns nothing | Test fault: every live note in your book is in a folder; the old test found an archived page | Test now makes a loose note first; that run got 50 checks further |
| 17 | ⌘K "Shakespeare" lists four Hamlet works but not Act 1, Scene 3 | Works had no group of their own in ⌘K, so they shared "Notes" (5 shown) with notes that used to be pages | Fixed: works get a "Sources" group; test passes (60 of 60) |
| 18 | The sidebar List seemed not to show notes in nested folders | Test fault: it looked for folders by their "pages" count, which is always 0 now | Test fixed; those 3 checks now pass |
| 19 | With Vim on, Esc never closed a folder's words field, so "Add words" never came back | Two causes: Vim kept every Esc for the note, and the field closed only when it heard a blur, which a window without the keys never gets. Both already broken on main | Both fixes failed the test on your book; now the field reads Esc before the note does (93cbfd68e, on main); being tested |
| 20 | Notes inside a folder in the sidebar List: ⌘-click doesn't pick them with loose ones, ↓ doesn't move to the next row, private ones aren't blurred | The sidebar's Writing list had no picking or arrow keys for loose notes, and folder rows picked only among themselves | Fixed: one picking and arrow-key walk over the whole list; all 128 folder checks pass |
| 21 | Right-click the sidebar Writing list's empty space: “Search in Writing” is gone | The new Writing list lost the old list's blank-space menu, and had no empty room under its last row, so a right-click there hit the last note | Menu and room restored; being tested |
| 22 | In the example book, typing who said a quote of your own no longer sets it as the credit | The keys do reach the note (drag ruled out), but the caret is still inside the last quote when the credit is typed | With the helper |
| 23 | On your book: the window crashes (endless redraw) when “Keep in folder…” is opened on Writing with 12 or more folders | Not found. Also seen in the sandbox right after Esc in an empty folder's words; my own Esc fix (on main) is a suspect, not proven | Full stack logging added; being tested |
| 24 | Sidebar Writing list: Favorites sits 13 px right of the rows below it; carrying a note from the list to Favorites looks wrong | Loose notes sat outside the list's edge, and their rows were drawn without groups or a carried card | Fixed; being tested |
| 25 | Dragging a picture by its bottom half never shows the drop line or "Side by side"; by its top half it does. The carried picture is solid and hides the drop line | Likely the landing place follows the carried card's box, not the hand (unproven) | Fixed (e1390aecb): a picture is picked up after 5 px, from any part of it, see-through in the hand |
| 26 | Margin notes (a quote's credit, "from Seneca's Letter 84…") draw on top of each other, jump as the pointer moves, vanish during a block drag, and after a move sit beside the wrong quote | Not found yet | Fixed 18 and 19 Dec; editor-stress reads the margin note beside its own line after each move |
| 27 | A page link in a note can be dragged to open beside, but a person or source ("Mary Shelley") cannot | Person and source chips lack what makes a page link carryable | Fixed: a person, a character, a work, a tag and a citation are carried as a page link is (split-drop.tsx `sourceOf`) |

## Probe results so far (one kind of note, newest round)

folders 117 passed, then stops (#15); folders on your book 43 passed, then stops (#16); example book 59 of 60 (#17);
imports 39 of 39; search 95 of 95; Start fresh 31 of 31; new-user week 17 of 17; quick capture 32 of 32; Feed 25 of 25;
export 16 of 16; backups 21 of 21.

## Crowded break pass, first run (18 Dec, 12:43, on main before the margin and picture fixes: 44 passed, 56 failed)

| # | Found | Why | Status |
|---|---|---|---|
| 28 | The same margin credit drawn 4 to 5 times, stacked from the top of the note, after a few line drags | Not known yet | Margin helper |
| 29 | ⌫ at the start of the line after a quote loses that quote's credit | Joining lines drops the credit | Margin helper |
| 30 | A click in the margin moves every other credit 11 to 37 px, and they stay moved after Esc | Notes rebuilt without their place | Margin fix 861b62573 likely; margin helper checking |
| 31 | Stickers jump 5 to 73 px when a line is hovered or the margin is clicked; Return moves one 103 px | Not known yet | Picture helper |
| 32 | A sticker and the picture in columns sit on the block grip | Not known yet | Picture helper |
| 33 | Footnote marks move 64 to 429 px after a click in the margin and Esc | Not known yet | Picture helper |
| 34 | The grip vanishes as the pointer reaches it in a note with stickers, so those lines cannot be carried | Not known yet | Picture helper |
| 35 | Carried columns land in the wrong place | Not known yet | Picture helper |
| 36 | You cannot tell which line a margin note belongs to: the Vasari credit starts level with its quote but runs down beside the next paragraph, 230 px out from the words | Notes sit far from the words and nothing ties a note to its line | Margin helper: notes set close to the words; hovering a note lights its line and the reverse |
| 37 | Crowd pass rerun after the fixes: 56 → 13 failed. New: the picture at the top of "The creature's three books" squashes to a thin grey bar after a click in the margin, so the note below jumps | Not known yet | Picture helper |
| 38 | A row of columns cannot be picked up by its grip; carried "He wrote…" lands in the wrong place | Not known yet | Picture helper |
| 39 | Review at 30,000 cards, import part: all 10 checks pass at load 6 to 8 (Home after import 1,294 → 962 ms, Decks 1,278 → 950 ms, no freeze over a second) | Card list read in parts and steps aside for short asks; Sources builds each note once | On main 24a1888eb; filing 30,000 cards one by one and the folder list sending every card still being fixed |
| 40 | Decision (owner, 18 Dec): margin notes tie to words, not blocks. A click beside a line ties to that line's first word; quote credits stay on the quote | Block ties show notes at the wrong line and lose them when lines merge | Margin helper building |
| 41 | Review at 30,000 cards passes every check (import 10 of 10, study 12 of 12, load 5 to 7): "Study now" 446 ms, next card 88 ms median / 121 slowest, answer 117 slowest, Home mid-session 794, Home after import 854, Decks 912, longest freeze in the import 313 ms | All the Review fixes of 18 Dec | Done on main |
| 42 | Typing "> " at the start of a line no longer makes a quote: the words stay a plain line (worked at midday) | 0b2c6ef87: the margin notes' lighting ran inside every change, while the input rules worked | Fixed on main 7a0c934ed; sandbox-works passes the two quote checks |
| 43 | The window crashes ("This window stopped", React #185) right after Esc closes an empty "Add words" field on a folder, in the owner's setup (Vim on) | An editor keeps sending changes while the page redraws; likely the field's Esc closing it twice | Margin helper fixing, on main |
| 44 | Margin notes now tie to words (owner's go): all 54 of the owner's notes move onto words with nothing changed | | On main fe8697a3e |
| 45 | Writing's quill (and the pen icon) shook in 84 ms when pointed at, read as a glitch | A three-way shake squeezed into one beat | Fixed on main a6c3aaa10 |
| 46 | The digest's move from full screen to the window drops frames | The card's corners and a filter were redrawn every frame | Fixed on main 77a4a9386: longest frame 34 → 18 ms, slow frames 26 → 0; probe step in digests, rerun waits on load |
| 47 | Two pictures (the creature's by its bottom half, Mnemosyne's in columns by its top half) would not lift when dragged | The browser never started its own drag on those presses, and the picture waited for it | Fixed on main e1390aecb: the carry starts after 5px of pointer movement, like the grip; crowd pass reruns it |
| 48 | The main window has no way to lock a note; only the quick note window's ⌘K offers “Lock this note” | A variant has a feature its original lacks | Fixed: “Lock this note” in a note’s “…” and in ⌘K, kept with the note, the same in every window |
| 49 | A click in the margin beside “gives him Milton”, then Esc, scrolls the page 92px and leaves that line 28px taller | The test clicked 100px left of the words, which is the grip's “+”, not the margin: “+” adds a line and types “/” | Not an app bug; probe fixed 854a213ec |
| 50 | “Eisenhower matrix” in a project's ⋯ did nothing | The matrix only applies on Today and All; a project page never entered it | Fixed on main bc6f2de22: not offered on a project; “I have 15 min” and “Move every open task to Maybe” only when something would change |
| 51 | After Start fresh, subtasks of a task in Maybe drew as loose rows, and the task's page listed none (“hyperbolic chamber”) | The list grouped by Maybe before by parent; the page read only tasks not held. The book was intact | Fixed on main bc6f2de22 |
| 52 | A project's list end (Done, its month, the ↓) blinks every second with nothing touched | Not known yet; likely the scroll-only-when-needed check and the list's drawn rows changing each other | Fixed; tasks-tabs-walk watches the list for 2 s with nothing touched: drawn again 0 times (22 Dec) |
| 53 | Big note (6,672 blocks) froze the window 2.75 s on opening | The read-only first screen (10 Dec) shows it at once; the editor taking over after it holds the window | 2.75 → 1.4 s on a branch; helper continuing |
| 54 | Double-click on a task's title opens its page before renaming; the rename box is one line, cut at its start, loud yellow | Click opened at once; the rename used a plain one-line input | Helper building |
| 55 | Typing still worked while “Speak” listened, and its bar covered an unrelated row | No rule for keys while listening; bar placed at the window's foot | On main 703451f40; week-walk step to run |
| 56 | The bottom fade was thick on some pages, thin on others, missing on some, and popped in and out | Seven different foot fades; one strip opened and closed with the ↓ | On main b1e8ce438: one 2rem foot everywhere, fades over 200 ms; search-kinds steps to run |
| 57 | The year's day tip vanished at once when the pointer left | It faded in only when made, and was removed on leaving | On main b8db72702 (and c28844ee7: a name clash in it broke the Year's page for a few minutes; my typecheck read was a pipe with no exit line) |
| 58 | tasks-tabs-walk on bc6f2de22: 48 passed, 5 failed (subtask chip gap, three-picked menu islands, fold-all check, “+ date” stores 10:00 all day, a click timeout) | | Tasks helper fixing |
