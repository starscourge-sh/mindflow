# Haligtree: what to cut (combined, 15 Dec)

Nothing here is removed until the owner says yes.
This combines the defended list (docs/product/cut-list-defended.md) with what the owner actually uses, what each thing has cost in fixes, and which whole pages could merge.

## The answer

**127 cuts, folds or renames for you to rule on, about 9,500 lines of code, plus 10 calls only you can make.**

How the count adds up, from the 130 the second pass defended (plus its 4 owner's calls):
- In: 130 cuts, folds or renames.
- The same thing listed twice, merged into one entry: 5 (3.8% of 130). "Card" in the bar (A5 into A4), the reader card (H5 into C23), "Everything rated" (D12 into B1), the ⌘K reader card and "Try a celebration" (D13 into C23 and C11), and "Season" used twice (counted as new, but it sits inside I3). Left: 125.
- Moved to "Your calls" because you asked for them by name: 4 whole entries (3.1%): "Pictures' palette" (B6), "Torn edges" (C4), "Gallery wall" (D9g), the top as a home (E3). A fifth, "Painted", is half of A12: it moves to your calls and "Where it tears" stays a cut on its own. Left: 121.
- Dropped because of what you use: 1 (0.8%): folding "Smooth scrolling" into "Motion" (you have Motion on and smooth scrolling off; the fold would turn it back on). Left: 120.
- Kept as cuts but changed to keep what you chose: 7. The frame rows keep your black postcard border, progress bubble and bubble at the notch (C3); the session sounds keep your cinematic "Dark pulse" and "Clock under cinematic sounds" (C9); Scenery's fold keeps your Dimness 0.3 (C12); quick capture's fold keeps auto-close off (C13); "Sections as" is cut only with One list fixed on Tasks' Today and All (E5); Review keeps satin (G6) and the List of decks (G7).
- Also narrowed, found while checking your asks: "Sidebar side" (C15) keeps its place in the book menu, because archive item 265 (30 Nov) is your ask for it there ("i want the option from settings to be here too"); only the space menu's copy goes.
- New: 7 whole-page merges (5.4% of 130), from the WHOLES share (the six kind pages, the second Matrix page, Design language, What's new, Stats' month and year, two word lists, Books' author page).
- Final: 120 + 7 = **127** (down 3 from 130, 2.3%).

Your calls: the second pass had 4 (Feed vs Home, the five ways to prioritise, site blocking, "Sites it kept you off"). Site blocking and its count are settled as keep, because you use them (4 focus sessions, 8 sites turned away). That leaves 2, plus the 5 you asked for, plus 3 more (Goals as a Tasks tab, "Other apps", the rewording card): **10**.

Lines the 127 remove: about 9,500, down about 800 (7.8%) from the second pass's "about 10,300":
10,300, less 539 (the reader card was counted twice: 539 as H5 and 135 as C23; only C23's 135 can go, as the welcome and digest keep the card), less 351 (the four moved to your calls: B6 about 45, C4 about 20, D9g about 250, E3 36), less 311 to 385 for "Painted" (lib/painted.ts is 311; A12's other 74 are shared with "Where it tears"), less 3 (smooth scrolling), less about 50 (C9, narrowed and not recounted), plus 488 new (Design language 349 out of the shipped app, Books' author page 137, the kind pages 2) = about 9,460 to 9,530.
The dead fixed toolbar (A17, about 3,030) is about a third of it (32%).

### The top 15, strongest first

1. "Name long notes for me" and its banner (C19): never turned on; 19 commits, 5 read as fixes; you called a banner like it "noise after the first time" and leaned to cut; about 70 lines.
2. "Rate it" and "Everything rated" (B1): 0 ratings and 0 visits in the whole book; your "why the fuck do i have an option to rate my own notes"; about 171 lines.
3. The fixed editor toolbar (A17): never drawn for anyone; 15 commits, 5 read as fixes; about 3,030 lines, and a trap that shows a stock toolbar if a new editor forgets one setting.
4. The "Margin" look's source block (B18): 0 notes in that look; you said the author showed twice and the margin "said it was for their notes"; about 30 lines.
5. "Sort out the Inbox" and "Let go" (F8): no capture ever tidied; 8 commits, 6 read as fixes; 244 lines; ten names for "go through my notes".
6. The "Check back" kind (B15): 0 notes of that kind; 28 commits, 8 read as fixes; about 170 lines.
7. Giphy and "What plays for each" (C11): never set up; 17 commits, 2 real fixes; about 660 lines; a sold build has no Giphy key and its default search is a cartoon the app may not ship.
8. Goals on screen, six doors (I12): you switched 14 of 16 goals off one by one while Settings said "always"; "Stick all goals" was added, removed and put back in three days; your "they why GIVE ME THE OPTION???"; 9 lines.
9. "Why I kept this" (B3): 0 of 796 gems have one; your "what does 'why i kept this' actually add besides 'another thing ill have to do'"; 66 lines.
10. The Feed's "Liked" charts (F11): 0 likes, so the tab is empty for you; 21 commits, 6 read as fixes; 85 lines.
11. The Feed's "Reading" tab (F6): 0 posts read, and the Queue it repeats holds 0 items; 229 lines.
12. "Snap what you are holding" (I14): 0 pictures ever; a camera permission for a timer; 219 lines.
13. "Time as dots" and "Time gone" (C20): never on; 19 commits, 3 read as fixes; about 160 lines.
14. "Sound pack" (C10): left at Soft, the other nine never picked; one fix was Settings no longer building; about 100 lines.
15. The ⋯ "Look" foot pair (B5): never set; you called the pair "confusingly named"; 8 lines.

## Whole pages to merge

From the WHOLES share. Today the main window has 44 pages and 76 fixed tabs. After these: 34 pages (down 10, 22.7%) and 73 tabs (down 3.9%); counting the 9 other windows and 3 overlays, 56 to 46 (down 17.9%). Every old page id keeps working: it lands on the page that now holds it, as `landing()` already does for Everything, Tomorrow and This week (home.tsx:338-341). The merges save few lines; they save places a person has to learn. The heavy pages (Settings 265 controls, Review 145, Gems and Questions 126, the reader 110, Tasks 106: 70.0% of all 1,565 controls with the next five) are untouched by merges; row cuts are what lighten them.

The WHOLES share's count (44 pages, 76 tabs) does not match the 12 Dec count (76 pages, 93 tabs); how the 12 Dec count was made could not be found.

- M1. The six kind pages go (44 to 38). Lost: a full page of one kind alone (Notes, Tasks, Quotes, Terms, Links, Check backs). Four have no way in at all; the other two open only from "Show me" in What Haligtree can do (lib/powers.ts:166, :248). The Inbox already folds by kind (h/captures-view.tsx:237) and Tasks is a sidebar row. Defence: Q2, Q6; you: "i see all of them as notes", "dont also know what 'term' means". keep-walk's step at qa/keep-walk.mjs:144 moves to the Inbox's fold.
- M2. The separate Matrix page goes; the matrix stays (38 to 37). Lost: G Q straight to every task in four boxes. Tasks › Today already draws the same `MatrixView` (h/tasks-view.tsx:2359, :2379); Tasks' "All" tab would draw it for all tasks. You use the matrix (cards fixed 11 Dec), so only its second home goes. see-through opens `matrix` by id (qa/see-through.mjs:13, :131).
- M3. "Everything rated" goes with "Rate it" (37 to 36). The same as B1 below.
- M4. "Design language" leaves the shipped app (36 to 35). Lost: nothing for the person; it draws the app's parts for whoever builds it, and only ⌘K opens it (h/design-language.tsx:24). Kept behind the developer flag. 349 lines out of the shipped app.
- M5. "What's new" becomes a tab of What Haligtree can do (35 to 34; tabs +1). Lost: nothing; same page, one tab over. Two help pages answer "what can this app do?". keep-walk's step (qa/keep-walk.mjs:702) checks the tab.
- M6. Stats' "Your month" and "Your year" move onto the Month and Year pages (tabs -2). Lost: none of the figures. "How did my month go?" has three answers today (the Month page, Stats, the Digest). You, on the Year page: "that bottom is mostly unjustified duplication: maybe we could consolidate". Stats keeps "At a glance".
- M7. Questions' "Looked up" and "Words" become one "Words" tab (tabs -1). Lost: the split between a word looked up once and a word you are learning; the gem mark shows both in one list. You: "dont also know what 'term' means".
- M8. The Feed's "Reading" tab goes (tabs -1). The same as F6 below.
- M9. Books' author page folds into the person's Sources page. Lost: an author view inside Books; its own comment sends you to Sources (h/reading/author-view.tsx:58-60). About 137 lines, less the shelf Sources gains.

Looked at and kept apart, as you asked: Books and Files, Questions as its own row, the Journal's Week, Month and Year, the Digest and Wrapped, Bin and Archive, Recent, Gems against Writing's Gems tab. Goals as a Tasks tab is in "Your calls".

## Costly systems the list missed

These are questions, not cuts. Each is either for another audience (the Anki and Obsidian academic) or something you are working on. Fix counts are commits since 1 Nov that read as fixes (about 2 in 3 of those really are fixes, by a hand check of 15); your use is from your book, 22 Nov to 3 Dec for activity.

Systems that are costly and not what the app is for:
- Groups in lists (h/kept-groups.tsx): 33 fixes in 93 commits (35.5%), 1,211 lines. Folders already group. Question: do lists need groups as well as folders?
- One icon on every menu line (menu-icon-rules.ts, 557 lines): 35 fixes in 115 commits (30.4%), 600 lines, the most fixes per line of anything. Question: could menus carry icons only where they help, instead of a rule that every line needs one?
- What Haligtree can do, with its live demos: 30 fixes in 115 commits (26.1%), 3,608 lines, 2,723 of them demos (power-demos.tsx). Question: could the page show pictures instead of live demos?
- The sandbox (example book): 23 fixes in 54 commits (42.6%), 1,134 lines, the highest fix rate of any system. Question: is the sandbox worth its upkeep beside the welcome and What Haligtree can do?
- The welcome and onboarding: 41 fixes in 109 commits (37.6%), 5,790 lines, seen once. "Show the welcome again" alone cost 10 real fixes in 12 commits on 13 and 14 Nov, all in the replay (a new window, a loader, a hand-over); the cut (J4) only removes two doors. Question: is a replay needed at all?
- Scenery: about 20 real fixes (95 commits); its fold (C12) saves none of them. The fixes sit in the four "Where they show" places. Question: one place for paintings instead of four?
- The thought bar: 14 real fixes in 48 commits, four on 13 to 15 Dec with a revert between; six standing probes name it. It is your ask, so it stays; the fold (B17) saves none of it. Question: should its "off" be what you see by default?

Areas you barely use, which the list does not cut because the app also serves the Anki and Obsidian audience:
- Review: 49 visits in 10 days, but 1 grade (2 Dec, from the Feed's quiz). 5 cards in the whole book, all made 31 Oct to 19 Nov; 0 study sets, 0 recall scores, 0 of 13 tags with their own deck settings. Question: is Review for you, or only for the academic?
- The Feed: 47 visits, 0 likes, 0 posts read, 0 restacks, 0 polls. Of 176 AI insight cards, 157 failed (89.2%). 191 commits, 44 read as fixes (the most of anything on the list). Question: see "Feed vs Home" in your calls; and why do 9 in 10 AI cards fail?
- The Week, Month and Year pages: 171 visits (9.5% of 1,798 page visits), but 0 fields ever written on any of them. Question: should they lose their writing fields and show what you kept instead?
- Never used in the whole book: practices, habits, Calendar events of its own (you read the Mac's calendar), milestones, Journal questions, contacts, the MCP log. The Queue: 24 visits, 0 items. Question: which of these are for the other audience, and which can go?
- Calendar (43 fixes, 6,714 lines) and Goals (34 fixes, 2,511 lines) are costly and not central, but you work on both (multi-day tasks, goal bars), so they are yours to call, not cuts.

## Every cut

The ranking rule, in one line: points for never used by you (3; used and kept by the verdict -3; not measurable 0), for fixes the cut takes away (10 or more 3, 5 to 9 2, 1 to 4 1; the hand count where COST gives one, else the word-test count), for your own words against it (3), and for lines saved (500 or more 3, 100 to 499 2, 20 to 99 1); ties go to more fixes, then more lines.

"Fixes so far" is from COST: commits that name the candidate, how many read as fixes by a word test, and the hand count where COST read them. "Owner's use" is from USE: your book, copied 3 Dec; activity counts cover 22 Nov to 3 Dec only, because "Start fresh" on 22 Nov wiped the stats tables; saved content covers the book's whole life. "Touched" means set once and left at the default. Paths: h/ = src/renderer/src/components/haligtree/; SV = h/settings-view.tsx; IDX = src/main/index.ts.

### Score 9

#### 1. "Name long notes for me" and its banner (C19)
- Where: SV:1079 (LongNamesSetting, h/long-names.tsx:112-140); the banner "A shorter name: …? Use this name" in h/note-offers.tsx:340-350 and :514-535.
- Lines: about 70 (RecordingNames in long-names.tsx stays; Review uses it).
- Owner's use: never turned on (nameLong never set).
- Fixes so far: 19 commits, 5 read as fixes (no hand count).
- Defence: Q8, Q1. An automatic guess as a banner between title and writing; you called a banner like it "noise after the first time" (item 16) and leaned to cut. Its rename once left cut copies of a gem's first line (archive item 241).
- Verdict: Cut.

#### 2. "Rate it" and ⌘K "Everything rated" (B1, with D12 and M3)
- Where: the note bar's gauge on gems and sourced notes (h/note-extras.tsx:884, h/rate-it.tsx); ⌘K "Everything rated" (home.tsx:2720) and its page (h/rated-view.tsx, home.tsx:669-670, :1193-1196).
- Lines: about 171 (rate-it.tsx 66, rated-view.tsx 57, src/main/ratings.ts 38, home.tsx about 8). Leave the `ratings` table; drop the UI. Part B also wrote D12 as "about 125 with Rate it"; whether the second pass added that 125 on top could not be checked.
- Owner's use: 0 ratings in the whole book; 0 visits to "Everything rated".
- Fixes so far: 17 commits, 3 read as fixes, 1 real by hand (a1b90e7c8). Tests: week-walk's chapter (qa/week-walk.mjs:233-250), properties; 3 unit tests use the word "rating" (kind-of, properties, property-tags; check before cutting).
- Defence: Q1, Q2. A fourth rating scale on every gem. You: "why the fuck do i have an option to rate my own notes" (12 Dec) and "dont think these features as adding meaningful" (7 Dec).
- Verdict: Cut, with its page.

### Score 8

#### 3. The fixed editor toolbar (A17)
- Where: drawn only when a host leaves out `toolbar` (h/haligtree-editor.tsx:2756-2763, contents :2495-2527); every host that is not a preview passes it.
- Lines: about 3,030: the 40 above plus eight folders in components/tiptap-ui/ used only by it (heading-dropdown-menu 260, list-dropdown-menu 346, blockquote-button 397, code-block-button 407, text-align-dropdown-menu 244, heading-button 474, list-button 479, text-align-button 383).
- Owner's use: never drawn for you (no host shows it).
- Fixes so far: 15 commits, 5 read as fixes.
- Defence: dead code that comes back by mistake: a new editor that forgets the prop shows a stock toolbar (item 338). The biggest single weight on the list.
- Verdict: Cut, so a missing prop means no bar.

#### 4. The "Margin" look's source block (B18)
- Where: ⋯ › Look › "Margin" (h/page-looks.tsx:68), the source at h/note-extras.tsx:863, beside "said by".
- Lines: about 30.
- Owner's use: 0 notes in the Margin look.
- Fixes so far: 5 commits, 2 read as fixes.
- Defence: Q2, Q7. You said the author showed twice (7 Dec), and the margin "said it was for their notes" and could not be clicked into (12 Dec, item 10). Margin notes (⌥⌘M) and the "In the margin" people panel are other things and stay.
- Verdict: Fold the source into "said by"; the Margin look keeps margin notes only.

### Score 7

#### 5. Ten ways through the pile: "Sort out the Inbox" and "Let go" (F8)
- Where: Inbox "Go through…" (h/captures-view.tsx:669), "Sort out the Inbox" (h/sort-out.tsx:330-487), Brain dump (h/sort-out.tsx:24-329), Read through's sort mode (h/read-through.tsx:1117), Gems' "N to sort" (h/kept-groups.tsx:969-979), "Let go" on the month page (h/let-go.tsx, periods-view.tsx:620).
- Lines: 244 (sort-out.tsx:330-487 and let-go.tsx 86). Main-process code behind it not counted.
- Owner's use: no capture ever tidied (`tidied_at` 0); the daily routines never changed; "Let go" not measurable.
- Fixes so far: 8 commits, 6 read as fixes. Tests: keep-walk and line-tasks drive sort-out.
- Defence: Q2, Q3. A newcomer meets ten names for "go through my notes" and cannot tell Tidy from Decide from Sort out.
- Verdict: Fold into two: Deciding (one card at a time, with keys) and Brain dump.

#### 6. The "Check back" kind (B15)
- Where: kind picker (components/capture-kinds/capture-kind-picker.tsx:46), its fields (kind-fields.ts:63-68), its page part (h/kind-back.tsx, 117). Beside it: "Remind me" (h/items-view.tsx:1717), "Hide until…" (lib/tasks.ts:556), `@1y`.
- Lines: about 170 (kind-back.tsx 117 and 71 mentions in 16 files).
- Owner's use: 0 notes of that kind.
- Fixes so far: 28 commits, 8 read as fixes. Tests: keep-walk, search-kinds, calendar-keys (standing); insight-checks, properties (unit).
- Defence: Q2, Q6. A fourth way to make a note come back later, taught as a kind. Existing check-backs (anyone's) carry into "Remind me" with their question.
- Verdict: Fold into "Remind me", with an optional question.

#### 7. "What plays for each" and Giphy (C11, with the "Try a celebration" half of D13)
- Where: SV:1019-1026; CelebrationPicks SV:2416-2576, FileThumb and FileKind :2577-2599, GiphySearch :2600-2678, GiphySettings :2697-2714, GiphyFavourites :2716-2772; ⌘K "Try a celebration" (home.tsx:2737).
- Lines: about 660 (about 360 in SV, src/main/giphy.ts 276, src/main/moment-source.ts 23). test/moment-source.test.ts goes with it.
- Owner's use: Giphy never set up: key empty, no pins, no stars, default words; per-moment sources `{}`. The celebrations folder was set; 14 celebrations recorded (they stay).
- Fixes so far: 17 commits, 7 read as fixes, 2 real (404802411, 2944a15c6: the sandbox wore the developer's files).
- Defence: Q1, Q4, Q5, selling rule. 13 rows for something rare. Giphy's default search is "ed edd n eddy celebrate" (giphy.ts:39), and the built-in key comes from a git-ignored .env.local, so a buyer's Giphy rows do nothing.
- Verdict: Cut the per-moment chooser, the Giphy rows and main/giphy.ts; keep "Celebrate milestones", "Celebrations folder" and "Try a celebration" in Settings only.

#### 8. Goals on screen: six doors (I12)
- Where: per goal "On screen: Always / Now and then / Off" (h/goals-view.tsx:1066-1070); Settings "On your desk" (SV:1226-1227); "Goals on Home" and "How many" (SV:1248-1256); Home's goals island menu; ⌘K's goal lines (home.tsx:2653-2682); "Stick all goals" (h/goals-view.tsx:811, :816).
- Lines: 9 (SV:1226-1227, SV:1252-1256, goals-view.tsx:811 and :816).
- Owner's use: you switched 14 of 16 goals off one by one while Settings said "always"; "Goals on Home" never set.
- Fixes so far: 18 commits, 5 read as fixes, 3 real: "Stick all goals" added, removed and put back in three days (91cb337b2 on 6 Nov, 8aacb8922 and f225b7383 on 8 Nov). Tests: settings-walk, week-walk, windows-walk.
- Defence: Q5. Six places to set one thing. On the Mistakes page: "they why GIVE ME THE OPTION???", and "Take it down" did nothing because an "Always" setting put the card back.
- Verdict: Fold into each goal's own "On screen" and one "Goals on Home" switch.

#### 9. "Why I kept this" (B3)
- Where: under a gem's page (h/items-view.tsx:1370, h/kept-why.tsx); in the Feed (h/feed-view.tsx:854).
- Lines: about 66 (kept-why.tsx 48, src/main/periods.ts:185, lib/haligtree.ts:721-722, src/main/feed.ts:61, feed-view.tsx:854).
- Owner's use: 0 of 796 gems have one. (COST quotes the work list's "of the owner's 801 gems, none has a 'Why I kept'": the two counts of gems differ, 796 against 801; both say none.)
- Fixes so far: 6 commits, 3 read as fixes, 0 real.
- Defence: Q1, Q2. You: "what does 'why i kept this' actually add besides 'another thing ill have to do'" (7 Dec). The writing under the title already holds a reason.
- Verdict: Cut; any existing lines become the note's first thought.

### Score 6

#### 10. The Feed "Liked" tab's charts (F11)
- Where: the weeks strip and "What you keep liking" (h/feed-liked.tsx:235-317).
- Lines: 85 (`WeekStrip` 47, `LikedSideColumn` 36, two uses at :163 and :169).
- Owner's use: 0 likes, so the tab is empty for you.
- Fixes so far: 21 commits, 6 read as fixes.
- Defence: Q4. A chart about pressing a heart.
- Verdict: Cut the strip and the side column; keep the list.

#### 11. The Feed's "Reading" tab (F6, also M8)
- Where: Feed tabs Notes / Reading / Liked (h/feed-view.tsx:248); the tab is h/feed-reading.tsx.
- Lines: 229 (feed-reading.tsx whole).
- Owner's use: opened and re-sorted once (`feedReadingOrder = priority`); 0 posts read; the Queue holds 0 items.
- Fixes so far: 15 commits, 2 read as fixes. Tests: keep-walk.
- Defence: Q2. Three "to read" lists in three places (this, the Queue, Books' Want to Read), four with Home's "Continue reading".
- Verdict: Fold into the Queue (Unread is the Queue, History its Read list).

#### 12. "Snap what you are holding" (I14)
- Where: the focus pill's log, a camera button beside "Screenshot" (h/focus-pill.tsx:1300-1302), opening `Selfie` (:1322).
- Lines: 219 (h/selfie.tsx 201, 18 in focus-pill.tsx); the camera permission in src/main/index.ts:6660 not counted.
- Owner's use: 0 pictures in any session log.
- Fixes so far: 7 commits, 2 read as fixes.
- Defence: Q4. A camera in a timer, asking for camera permission. "Screenshot" and dropping a file put a picture in the log.
- Verdict: Cut.

#### 13. "Time as dots", "Time gone" in the Journal and in the menu bar (C20, with the "Time gone" half of D4)
- Where: SV:1259-1262 and :1480-1483; h/time-gone.tsx (36, used by h/home-view.tsx:6 and h/day-moments.tsx:2); menu bar submenu IDX:5803-5812, drawn by drawTempus and tempusBar IDX:5549-5649.
- Lines: about 160 (100 in main for the menu bar pictures).
- Owner's use: "Time as dots" and Home's time gone never on; the menu bar's not measurable.
- Fixes so far: 19 commits, 3 read as fixes. Tests: windows-walk; goal-days names "time gone" for goals (goals keep their own line).
- Defence: Q4. Helps nobody read, write, find or remember; three places, two settings.
- Verdict: Cut all three; or keep the menu bar's and cut "Time as dots".

#### 14. "Sound pack" (C10)
- Where: SV:1209-1215, h/sound-packs.tsx (139), lib/sound.ts:487-505 (10 packs).
- Lines: about 100 (of about 160).
- Owner's use: touched, left at Soft.
- Fixes so far: 9 commits, 5 read as fixes, 2 real (fd012b9c8: Settings stopped building; 24f6491a3).
- Defence: Q5. Ten sound characters is a store, not a setting.
- Verdict: Cut to three, keeping Soft.

#### 15. The ⋯ "Look ›" foot pair: "in a band" / "on full paper" (B5)
- Where: h/note-extras.tsx:813-816 and ⌘K (lib/notes.ts:347-348); it sets the whole app (`noteFoot`, lib/haligtree.ts:1114).
- Lines: about 8, plus the `[data-foot-look=full]` styles.
- Owner's use: `noteFoot` never set.
- Fixes so far: 2 commits, 0 read as fixes. Tests: together-looks; editor-kinds, menu-icons (unit).
- Defence: you called the pair "confusingly named" (15b). A setting about the frame in one note's menu. The contents rows beside it stay (your word, 9 Dec).
- Verdict: Cut the pair; keep "in a band".

### Score 5

#### 16. The Week page asks the same thing twice: "Wins" and "Intentions for next week" (I1)
- Where: Week page "Summary" and "Theme" (h/periods-view.tsx:485-488), "Wins" … "Intentions for next week" (:499-503); Close the week fills Summary and next week's Theme (h/close-week.tsx:118, :182-195, :228-231).
- Lines: 2 (periods-view.tsx:499, :503); the digest reads `wins` (h/wrap-story.tsx:236, :331) and would read Summary.
- Owner's use: 0 Week page fields ever written (`period_pages` has 0 rows).
- Fixes so far: 21 commits, 5 read as fixes. Tests: week-walk.
- Defence: Q2, Q3. "What went well" asked twice, its answer landing in a field named "Summary"; next week's plan has three homes.
- Verdict: Fold "Wins" into Summary and "Intentions for next week" into next week's Theme.

#### 17. "Gleam on the bubble" and "Smoke in the bubble" (C8)
- Where: SV:1200-1207, under Sound though they are pictures; h/focus-pill.tsx:660, :1438, :1521.
- Lines: about 70.
- Owner's use: never set (both on by default).
- Fixes so far: 7 commits, 3 read as fixes.
- Defence: Q4. Decoration, filed in the wrong section, on by default.
- Verdict: Cut both.
- Decided 18 Dec: the switches went earlier (27b084a15). The owner, asked which edge effect stays: "Keep the travelling line". The Gleam (the light that goes once round the bubble) stays; the Smoke (the breathing glow all session) is gone.

#### 18. "Put the old folders back" / "Move the old folders into Writing" (C1)
- Where: SV:2073-2081 under "Daily backup"; the notice's Undo (h/folder-picker.tsx:79).
- Lines: about 65 (SV 10, lib/folders.ts:172-185, src/main/folders.ts:321-345 and :443-455; the folder_move table). qa/folders.mjs:565 loses a step.
- Owner's use: the move ran 23 Nov (1 folder, 711 notes); no record of "put back".
- Fixes so far: 4 commits, 1 read as a fix.
- Defence: Q1, no migrations in development. A lasting button to undo a one-time move, in the backups island; a backup from before the move is kept.
- Verdict: Cut.

#### 19. Two tab systems in quick capture (C14)
- Where: "Side panel in quick capture" SV:166-174 (⌃1 to ⌃5); "Glance tabs" SV:934-937 (⌃⌥1 to ⌃⌥3, ⇧⌘[ ]); "Quick capture tabs" SV:987.
- Lines: about 60 of Settings and preview, more in App.tsx.
- Owner's use: side panel closed; glance tabs and boxTabs never set.
- Fixes so far: 18 commits, 5 read as fixes, 3 real, all things a person feels: the side panel hung on a missed resize (74ac6ca6b), never finished opening (a884a1e38), glance tabs flashed a bare ring (0622352e1).
- Defence: Q2, Q5. Two ways to see Review and a today list in one small window, each with its own keys, each switched off by the other's setting.
- Verdict: Fold into one tab row with one key set.

#### 20. "Evening at sunset" beside "Close the day" (C22)
- Where: h/sun-setting.tsx:19-73; it only sets "Close the day"'s time to 'sunset' (:70), the value SV:1275 edits.
- Lines: about 60. lib/sun.ts and test/sun.test.ts stay.
- Owner's use: closeDayAt never set, so sunset was never picked.
- Fixes so far: 6 commits, 1 read as a fix.
- Defence: Q3. Two rows set one value, near a third clock with a near-same name.
- Verdict: Fold: "At sunset" becomes a choice in "Close the day"'s time field.

#### 21. ⌘K "Open the “What” note" ⌥⌘W (D10)
- Where: home.tsx:2862, :1351-1360, :1941-1946; lib/what-note.ts (23); caretAsked in h/items-view.tsx:17.
- Lines: about 45 and a key.
- Owner's use: never made (`whatNote` unset).
- Fixes so far: 2 commits, 1 read as a fix.
- Defence: Q2, Q6. A special note kind for what a favorite already is.
- Verdict: Cut.

#### 22. "Where your notes come from" (C29)
- Where: SV:1552-1555 and FromStat SV:211-240.
- Lines: about 35, plus a count query in main.
- Owner's use: `captureApps` never on (15 notes carry a window or page anyway, 11 from Dia).
- Fixes so far: 1 commit, 1 read as a fix.
- Defence: Q4. A statistic nobody acts on, behind a switch; each note already keeps its app on its chip.
- Verdict: Cut.

#### 23. "Dark frame", "How dark", "Grain", "Tabs fade into the bar" (C7)
- Where: SV:755-770; DarkFrame and Win samples in settings-show.tsx:972-1040.
- Lines: about 30 in Settings, more in CSS.
- Owner's use: darkFrame, frameDepth, frameGrain touched but left at defaults; tabsFade never set.
- Fixes so far: 9 commits, 2 read as fixes.
- Defence: Q4, frame rule. Four rows for the strip round the page, one of them not even about it.
- Verdict: Fold into "Dark frame" on or off (depth 75, grain on); cut the other three.

#### 24. "Create more" switch and ⌥C (D2)
- Where: the switch on every quick capture (App.tsx:3119-3127), ⌥C (App.tsx:1782-1795, lib/shortcuts.ts:133), ⌘K line (App.tsx:2582); ⌥⌘↵ already sends and keeps the box open (shortcuts.ts:127).
- Lines: about 30.
- Owner's use: the switch is stored off.
- Fixes so far: 6 commits, 1 read as a fix.
- Defence: Q2. A switch in plain sight on the smallest window for what one key does.
- Verdict: Fold into ⌥⌘↵.

### Score 4

#### 25. "Page previews" hover cards (C16b)
- Where: SV:961-964; every sidebar place and Tags wears it (home.tsx:3136-3173, :3268-3273); h/page-peeks.tsx:13-16 says it shows "a small picture of the page with made-up rows from lib/examples.ts, and one line on what the page is for".
- Lines: about 310 (page-peeks.tsx 300, SV 4, wrappers in home.tsx).
- Owner's use: never set (still on); whether you read them is not measurable.
- Fixes so far: 27 commits, 7 read as fixes.
- Defence: Q4. A card of made-up rows over the sidebar every time the pointer rests. You asked to "remove all instances" of a hover tip that repeats a folder's name; this is the same, bigger.
- Verdict: Cut.

#### 26. Sound switch in the tab row (D15)
- Where: home.tsx:3866 `<SoundToggle>`; h/ui.tsx:3440-3578. Also Settings (SV:1149), ⌘K, quick capture's ⋯ (App.tsx:2699).
- Lines: about 140 (139; it holds a press-and-slide volume control).
- Owner's use: not measurable (sounds on).
- Fixes so far: 22 commits, 5 read as fixes. Tests: settings-walk; reader-clean (unit).
- Defence: Q5. The fourth door to one switch, on every page.
- Verdict: Cut.

#### 27. "Learn Haligtree in Review" (G9)
- Where: the offer button (h/study.tsx:455-466), toast "N cards about Haligtree are in Review".
- Lines: 106 (`LearnOffer` 26, its uses in h/getting-started.tsx and h/powers-view.tsx 4, src/main/learn-deck.ts 54, handlers src/main/haligtree.ts:4438-4459 22).
- Owner's use: not measurable.
- Fixes so far: 19 commits, 6 read as fixes. Tests: study; quoted-labels (unit).
- Defence: Q6. The app's help sitting in the person's own Review queue.
- Verdict: Cut.

#### 28. Slash: five rows for columns (A6)
- Where: `/` › Layout: "Text in two columns", "Text in three columns" (components/slash/slash-items.tsx:301-310), "Two columns", "Three columns", "Cards in a row" (:328-344).
- Lines: about 15 of rows, plus 5 preview entries (slash-peek.tsx:82-83, :103-104). Tests: slash-every, together-actions, editor-walk, labels-whole; slash-rank, menu-icons (unit) need names changed.
- Owner's use: 2 notes use side-by-side columns (31 Oct, 15 Nov); 0 newsletter columns. The fold keeps both blocks.
- Fixes so far: 4 commits, 2 read as fixes.
- Defence: Q3, Q5. You asked "what exactly is the difference here" (7 Dec, 15e) and leaned to fold.
- Verdict: Fold into "Columns" (side by side) and "Newsletter columns" (one flow); 2 or 3 and "Cards" on the grip.

#### 29. The Link kind's "Status" and "Rating" (B16)
- Where: components/capture-kinds/kind-fields.ts:56-58; filtered in the Inbox (h/captures-view.tsx:1322-1364).
- Lines: about 15.
- Owner's use: 0 links with either field.
- Fixes so far: 2 commits, 1 read as a fix.
- Defence: Q2. A second reading list and a third rating scale.
- Verdict: Cut both fields; leave saved values.

#### 30. "Writing's groups" and "Gems' groups in the sidebar" (C16c)
- Where: SV:965-981.
- Lines: about 10 fewer.
- Owner's use: never set.
- Fixes so far: 2 commits, 1 read as a fix.
- Defence: Q5. Two rows for the same choice about two lists.
- Verdict: Fold into one "Groups in the sidebar".

#### 31. Queue rows: two right-click menus (N2)
- Where: the Queue page's row menu (h/queue-view.tsx:85-97, 11 rows) and Home's `QueuePanel` (:424) with its own menu (:448-458, 6 rows, "Mark as read" only there).
- Lines: 10 net (11 out, one call in).
- Owner's use: the Queue holds 0 items.
- Fixes so far: 11 commits, 2 read as fixes. Tests: gestures; menu-icons (unit).
- Defence: Q3, Q5. The same row, two menus; "What the Pictures Check" kind 17 ("One object, one look") and the Mistakes page ("one thing, one source") both name it.
- Verdict: Fold into one menu, keeping "Mark as read".

#### 32. Feed "Changed my mind" beside "Say it again" (N1)
- Where: a post's ⋯ "Changed my mind" (h/feed-view.tsx:196, :712); "Say it again" (:928); both open `Restack` (:967, :1597).
- Lines: 6 (:196, :202-203, :686-687, :712), plus the `mind` flag.
- Owner's use: 0 restacks.
- Fixes so far: 3 commits, 1 read as a fix. Tests: feed.mjs.
- Defence: Q2, Q3. Two names for one box; the Feed's own help line (:964) skips it.
- Verdict: Fold into "Say it again".

#### 33. "Notes only" font switch (C16d)
- Where: SV:998-1000, under "Text font" (SV:990); the two rows' notes disagree on which font the app's words use.
- Lines: 3, plus the CSS branch.
- Owner's use: never set.
- Fixes so far: 5 commits, 3 read as fixes.
- Defence: Q3. Two rows decide one thing.
- Verdict: Fold into "Text font" with one fixed rule.

#### 34. "Files in the / menu" (C28)
- Where: SV:1084-1086, off by default; its own note says "type /files to see them there all the same".
- Lines: 3, plus reads in 5 files.
- Owner's use: never on.
- Fixes so far: 26 commits, 2 read as fixes (13 were test upkeep). Tests: files-walk.
- Defence: Q2. The row says the setting is not needed.
- Verdict: Cut.

#### 35. Month page "Focus" against "Intentions for next month"; "Season" used twice (I3)
- Where: Month page "Focus", "Season of life", "Intentions for next month" (h/periods-view.tsx:610-615); habits' "seasons" (h/season.tsx:129).
- Lines: 2 (:610-611).
- Owner's use: 0 Month page fields ever written.
- Fixes so far: 5 commits, 1 read as a fix. Tests: week-walk.
- Defence: Q2, Q3. Two fields for this month's plan; "season" means two things.
- Verdict: Fold "Focus" into last month's "Intentions for next month"; rename the habits' season ("Habit round") or the month's ("The month's story").

#### 36. Feed "Less of this" twice on one post (F5)
- Where: the post's × (h/feed-view.tsx:823) and its ⋯ row (:714).
- Lines: 1.
- Owner's use: 0 Feed reactions.
- Fixes so far: 8 commits, 2 read as fixes. feed-mattered (unit) tests the fade, not the button.
- Defence: Q2, Q5.
- Verdict: Cut the ⋯ row.

#### 37. "Caption banner" (A9)
- Where: `/` › Layout (components/slash/slash-items.tsx:417-426), page-looks.css:226-233.
- Lines: 0 (a rename).
- Owner's use: no banner in any note.
- Fixes so far: 3 commits, 1 read as a fix.
- Defence: Q3. It is the journal heading you asked for (item 251); the trouble is "Caption" already means the line under a picture.
- Verdict: Rename to "Banner line".

#### 38. Three names for one live line (A10)
- Where: "Embed a note" (extensions/note-embed.ts:20), "Copy and sync" (block-menu.tsx:1096-1099), "Show the line here" (clicked.tsx:283); the result says "Synced from" (note-embed-view.tsx:200).
- Lines: 0 (a rename).
- Owner's use: 0 embeds or synced lines.
- Fixes so far: 12 commits, 5 read as fixes, 2 real (8cc9cde87: Embed found only quick notes; 2882d4ade). Tests: editor-walk, line-vim, meeting-record, together-actions.
- Defence: Q3. One thing, four words.
- Verdict: Rename to "Sync a note here", "Copy as synced", "Sync this line here".

#### 39. "Practise" means three things (G4)
- Where: Review's rounds (h/review-view.tsx:1085), Practices (h/practices-view.tsx, h/practise-it.tsx:13-17).
- Lines: 0 (a rename). Tests: review-walk, study, week-walk; properties (unit).
- Owner's use: 0 practices in the whole book.
- Fixes so far: 11 commits, 3 read as fixes.
- Defence: Q3.
- Verdict: Rename Review's rounds "Extra rounds".

#### 40. "Change kind…" and its six kinds (B14)
- Where: every row menu (lib/one-or-many.ts), Details (h/captures-view.tsx:1177); kinds at capture-kind-picker.tsx:41-47.
- Lines: 0 (a rename). Tests: gestures; one-or-many (unit).
- Owner's use: no former kind saved (`kind_was` 0 rows), not proved to be its only record.
- Fixes so far: 8 commits, 4 read as fixes.
- Defence: Q6. You: "i see all of them as notes".
- Verdict: Rename the choices to plain jobs ("A task", "Someone's words", "A word to look up", "A link", "Ask me again on a day"), "Note" first.

#### 41. Inbox exits named for the app's kinds (F3)
- Where: lib/capture-links.tsx:76-86 ("Save as a gem", "Move to Writing", "Start an open question from this"); the Deciding keys (lib/shortcuts.ts:329-333).
- Lines: 0 (a rename).
- Owner's use: 626 captures taken to a gem or page (the rename keeps the act).
- Fixes so far: 6 commits, 1 read as a fix.
- Defence: Q6. You: "i see all of them as notes".
- Verdict: Rename to the outcome: "Keep it to see again", "Write it out", "Keep wondering about it".

#### 42. "Scrapbook look" (B22)
- Where: ⋯ › Look › "Scrapbook look" (h/scrapbook.tsx, h/note-extras.tsx:699, :722, :854).
- Lines: about 90. Tests: together-looks (:245, :362).
- Owner's use: 0 notes.
- Fixes so far: 3 commits, 0 read as fixes.
- Defence: Q4. Tape and tilted prints over your own pictures, the family of looks you had removed (Book furniture: "its ugly, i dont want it"). Stickers stay.
- Verdict: Cut.

#### 43. "How much did you remember" self-score (G2)
- Where: the end of a review session (h/review-view.tsx:1291).
- Lines: 83 (h/recall-score.tsx 82, plus 1).
- Owner's use: 0 recall scores.
- Fixes so far: 4 commits, 0 read as fixes.
- Defence: Q1, Q2. Asks you to grade what you just graded.
- Verdict: Cut.

#### 44. "Where it tears" on a picture (A12, the tear half; "Painted" moved to your calls)
- Where: the picture's right-click "Where it tears ›" (Let it choose, Top, Right, Bottom, Left, No tear) in block-menu.tsx:960-994 and image-menu.tsx:250-262, the `tear` attribute (haligtree-editor.tsx:1608).
- Lines: not counted on its own; at most 74 (A12's about 385 less lib/painted.ts's 311, shared with "Painted").
- Owner's use: a non-default tear on 1 note (31 Oct). "Painted" is on 7 notes, so it moved.
- Fixes so far: A12 as a whole: 6 commits, 0 real fixes.
- Defence: Q4. You called torn edges "trashy" (site, 14 Dec). But it was built the same day as "Painted" under item 236, after your "painted with the torn edge, go"; if you keep "Painted", say whether its tear goes with it.
- Verdict: Cut the tear choices; a painted picture keeps a plain edge.

#### 45. A tag's "Manage" tab repeats "Deck settings…" (G3)
- Where: Manage tab (h/tags-view.tsx:317-319, :337, :344-350, :357-361); the same in Deck settings (h/deck-shelf.tsx:748, :801-814).
- Lines: 47.
- Owner's use: 0 of 13 tags have their own new-cards or retention.
- Fixes so far: 8 commits, 0 read as fixes. Tests: anki-apkg.
- Defence: Q2, Q3. One setting in two places; you cannot tell which wins.
- Verdict: Fold into Deck settings; the Manage tab keeps a link.

#### 46. "Inbox shows", "Put away captures I haven't sorted after", "Put away everything before" (C22c)
- Where: SV:3015-3035, :3037-3061, :3063-3089; "Start fresh…" (SV:1575-1577, h/start-fresh.tsx).
- Lines: about 40.
- Owner's use: neither set. "Start fresh" used once (22 Nov: 714 gems, 130 tasks, 2 folders put away), so the fold lands on a door you used.
- Fixes so far: 3 commits, 0 read as fixes.
- Defence: Q2, Q3. Three rows and a page that all mean "get old captures out of my way".
- Verdict: Fold "Put away everything before" into "Start fresh" (a date on it), and "Inbox shows" into "Put away … after".

#### 47. "The year in forty questions" (I2)
- Where: the Year page (h/periods-view.tsx:673-674), `YearQuestions` (:688-713) from `YEAR_QUESTIONS` (:680-686).
- Lines: 36.
- Owner's use: 0 Year page fields ever written.
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q1. Forty empty fields, the largest single chore in the app; the year's digest already looks back.
- Verdict: Cut all forty (USE: nothing written, so the second pass's "keep the first ten" has no reason left).

#### 48. "Save as a study set…" (G8)
- Where: a deck's menu (h/deck-shelf.tsx:171), `StudySets` (:486-516).
- Lines: 32.
- Owner's use: 0 study sets.
- Fixes so far: 6 commits, 0 read as fixes.
- Defence: Q2, Q6. A third container beside decks and tags; a tag's "Exam date…" does the job.
- Verdict: Fold into the tag's exam date.

#### 49. "Page tabs: Plain / Boxed" (C16)
- Where: SV:946-948, TabLookSample SV:3291-3305.
- Lines: about 30.
- Owner's use: never set (Plain).
- Fixes so far: 4 commits, 0 read as fixes.
- Defence: Q4, frame rule. How a tab is drawn is the app's job.
- Verdict: Cut; keep Plain.

#### 50. "Keep quick capture centred" (C13b)
- Where: SV:914-917; acts only when the side panel opens, off to start.
- Lines: about 25 with its preview.
- Owner's use: never set; your side panel is closed, so it never acts.
- Fixes so far: 1 commit, 0 read as fixes.
- Defence: Q5, frame rule.
- Verdict: Cut.

#### 51. "Focus on: Sentence / Paragraph" beside "Dim all but the current line" (B10)
- Where: the Quiet room's Tools (h/writer-tools.tsx:229-235, store `writing-focus` :25-40) and Settings (SV:693, :1113-1116, `dim-line`).
- Lines: about 25 and a second stored flag.
- Owner's use: `writing-focus` off; `dim-line` and `typewriter` never set.
- Fixes so far: 3 commits, 0 read as fixes. Tests: folders, settings-walk, together-looks name it.
- Defence: Q2, Q3. Two switches, two stores, one fade.
- Verdict: Fold into one "Dim all but…" with Line / Sentence / Paragraph.

#### 52. "Sidebar side" in the two right-click menus (C15)
- Where: SV:953-954; the space menu home.tsx:2514-2515; the book menu home.tsx:3695-3710.
- Lines: about 20.
- Owner's use: touched, left at Left.
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q5. A once-only choice in two everyday menus. "Sidebar style" stays where you asked for it (home.tsx:2516). Note: archive item 265 (30 Nov) is your ask for the side in the book menu ("i want the option from settings to be here too"), so this cut takes back an ask; the second pass missed it. Treat as weak, or drop.
- Verdict: Cut from the space menu; keep it in the book menu (your ask, item 265) and Settings.

### Score 3

#### 53. Seven routines for one pile (C21)
- Where: "Morning sort" SV:1306, "Daily tidy" :1320, "Deciding day" :1329, "Close the day" :1274, "Habits and goals together" :1325, "Back after a while" :1316, "Welcome back" :1285.
- Lines: about 70 of rows.
- Owner's use: none changed; they run at their defaults (the tidy offer fired 30 Nov, the weekly digest 29 Nov, put-away 3 Dec).
- Fixes so far: 57 commits, 11 read as fixes, about 6 real (305daf974, 71109e7b4, 6421353e8, f756d18bf, 0c9ac7245, a1cee6e0e). Tests: week-walk, keep-walk; dates (unit).
- Defence: Q2, Q5. Seven names for "look at what piled up"; nobody can tell "Morning sort", "Daily tidy" and "Deciding day" apart.
- Verdict: Fold into a morning look and an evening close; keep "Back after a while" and "Welcome back".

#### 54. The frame rows: 17 looks in Layout (C3)
- Where: SV:821-906: "Dim when you leave", "Highlights", "Tag look", "Rule under the title", "Pictures on film", "Icons", "Folders", "Contents style", "Coloured icons", "Postcards", "Postcard border", "Tilt pictures in notes", "Link pictures", "Margin marks", "Session bubble", "Bubble sits", "Steps aside for the pointer", "Shapes on decks".
- Lines: about 385 in Settings, plus each look's second drawing elsewhere (not counted).
- Owner's use: you changed 3 of the 17: "Postcard border" black (default auto), "Session bubble" progress (default circle), "Bubble sits" notch (default free). The other 14 never changed.
- Fixes so far: 14 commits, 4 read as fixes. Tests: together-looks.
- Defence: Q4, frame rule. 17 rows that redraw the frame, each doubling the screens to check.
- Verdict: Cut to one look each; where a row goes, the look kept is yours (black border, progress bubble, bubble at the notch), else keep those three rows. Already out of this item: "Progress bars" (you use the saber bars), "Paper", "Pictures in notes" size, "Pictures in lists", "New" button.

#### 55. Tour, beside Getting started (J1)
- Where: h/tour.tsx:21-25, from Settings › Help "Show me around" (SV:1581), Home's page hint (h/page-hint.tsx:208), Getting started's step (h/getting-started.tsx:42, :96).
- Lines: about 160.
- Owner's use: taken once, 17 Oct.
- Fixes so far: 28 commits, 6 read as fixes, 1 real (60cd53bc7); two probe steps were taken out on 13 Dec because they "passed without the feature" (064441bf2, 275b0178b). Tests: first-week, settings-walk.
- Defence: Q2. Two first-run guides that send you to each other; the checklist teaches by doing.
- Verdict: Cut the tour and its step; keep Getting started, page hints and Powers.

#### 56. ⌘K "Open my playbook" and the Season page's playbook (D11)
- Where: home.tsx:2733; lib/playbook.ts (94); h/season.tsx:122-172.
- Lines: about 145.
- Owner's use: you have a playbook note (4,244 characters, made 3 Nov, last saved 7 Nov), now archived. Hear this before cutting.
- Fixes so far: 7 commits, 2 read as fixes.
- Defence: Q2, Q6. Another special note kind; any note can be a favorite.
- Verdict: Cut; your note stays as an ordinary note.

#### 57. Four lists of "opened lately" (F9)
- Where: the Recent page (h/recent-view.tsx, 89), the sidebar's Recent group, the Recent panel and "All history" ⌥⌘Y (h/recent-panel.tsx, 248), Back's hold menu, the Details "Recent" island (h/recent-island.tsx, 82).
- Lines: 141 (the island and `HistoryPanel`, recent-panel.tsx:190-248).
- Owner's use: Recent page 0 visits in the 10 days; the sidebar's Recent group open; 139 notes opened lately. You found a lost note on the Recent page once (work-waiting.md:368), so the page stays.
- Fixes so far: 23 commits, 1 read as a fix. Tests: week-walk.
- Defence: Q2. Four lists, one idea.
- Verdict: Fold: cut the Details island; "All history" becomes the Recent page.

#### 58. "Reader card" (C23, with H5 and the ⌘K half of D13)
- Where: SV:1566-1570 with StampLedger (h/reader-card.tsx:105-230); ⌘K "Your reader card" (home.tsx:2856). The card is also drawn in the welcome (h/welcome.tsx:2015) and the digest (h/wrap-story.tsx:2638).
- Lines: about 135. The two parts disagreed: H5 said cut all 539 (reader-card.tsx 538 and the row), C23 said keep the card for the welcome and digest. Merged to C23's, since both of those are yours.
- Owner's use: you redrew it once in Settings (`readerSeed` set, picture `shape`). Hear this first.
- Fixes so far: 46 commits, 12 read as fixes, 3 real; 44 commits changed reader-card.tsx, mostly redesigns (fec6f6a95, 6f270a79e, 73f3346ca, 9c8824355). The most churn on the list. Tests: settings-walk:82-85.
- Defence: Q4. A badge about yourself at the top of Settings, the first thing ⌘, shows.
- Verdict: Cut the Settings row, its ledger and the ⌘K line; keep the card in the welcome and digest.

#### 59. PDF "Laser pointer" (H1)
- Where: PDF tools menu (components/pdf/pdf-reader.tsx:1337), a toolbar button (:1405), key L.
- Lines: 100 (pdf/laser.tsx 88, 12 in pdf-reader.tsx).
- Owner's use: not measurable.
- Fixes so far: 4 commits, 2 read as fixes.
- Defence: Q4, Q5. A presenting tool in a private reader.
- Verdict: Cut.

#### 60. "Preview on hover" switch on Theme (C6)
- Where: SV:749-752; ThemeTiles (settings-show.tsx:100-159).
- Lines: about 15.
- Owner's use: never on.
- Fixes so far: 3 commits, 0 read as fixes.
- Defence: Q5, frame rule. A setting about how a setting behaves.
- Verdict: Cut; keep hover-to-try.

#### 61. "Your photo" bio field (C25)
- Where: SV:902-906; the bio in YourProfile SV:3091-3123.
- Lines: about 15.
- Owner's use: bio never written; Avatars changed to initials (stays).
- Fixes so far: 6 commits, 0 read as fixes. Tests: sandbox-works.
- Defence: Q1. A profile for a book with one person in it.
- Verdict: Cut the bio; keep the photo and "Avatars".

#### 62. "A working day" beside "Day ends at" (C22b)
- Where: SV:1312-1314 and SV:2898-2913.
- Lines: about 15.
- Owner's use: neither set.
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q3. Two rows that each say how much a day holds, beside a third clock.
- Verdict: Fold into one "A day holds".

#### 63. "What surprised you?" (I10)
- Where: a task's page during a focus session (h/tasks-view.tsx:3564-3573).
- Lines: 9.
- Owner's use: all 4 session recaps empty.
- Fixes so far: 0 commits name it.
- Defence: Q1, Q2. A second recap box while you are meant to be working; the end screen already asks "How did it go?".
- Verdict: Cut.

#### 64. "Spellcheck in the Journal" and "in Writing" (C27)
- Where: SV:1092-1097.
- Lines: 6, plus reads.
- Owner's use: never set.
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q5. Three switches for one checker.
- Verdict: Fold into "Spellcheck".

#### 65. "Read" on the note bar (B2)
- Where: h/note-extras.tsx:885-887, :803; the same read-through opens with ⇧⌘R (h/kept-panel.tsx:125).
- Lines: about 5 (read-through.tsx stays).
- Owner's use: the read-through was used (its exit tip counted 4); which door is not recorded.
- Fixes so far: 0 commits name it.
- Defence: Q2. You: "if i want a quiet/zen read i can just collapse the sidebars" (7 Dec).
- Verdict: Cut the bar button; keep "Read it to me" and ⇧⌘R.

#### 66. The six kind pages (M1, new)
- Where: `kind:note`, `kind:todo`, `kind:quote`, `kind:link`, `kind:word`, `kind:checkback` (home.tsx:475, :615-616). Only two doors: "Show me" in What Haligtree can do (lib/powers.ts:166, :248).
- Lines: about 2 plus the `kind()` helper.
- Owner's use: not measured.
- Fixes so far: not measured (COST covered the list's candidates).
- Defence: Q2, Q3, Q6. You: "i see all of them as notes", "dont also know what 'term' means". See "Whole pages to merge".
- Verdict: Cut as pages; their ids land on the Inbox's kind folds and Tasks.

#### 67. File › "New note", "New page", small window, and ⌘N "New capture" (D1)
- Where: src/main/app-menu.ts:73-76; the Dock IDX:5669-5673; ⌘N (lib/shortcuts.ts:136). "New note" opens the box, the same as "Quick capture" above it.
- Lines: 2 menu rows. Tests: first-week and folders rename "New page".
- Owner's use: not measurable.
- Fixes so far: 0 commits name it.
- Defence: Q6. You: "i see all of them as notes"; today "New note" does not make a note page.
- Verdict: Fold into "Quick capture", "New note" (the page) and "New note in a small window".

#### 68. Stats' "Your month" and "Your year" onto the Month and Year pages (M6, new)
- Where: h/stats-view.tsx:233, :285, :295; the Month page (h/periods-view.tsx:550) and Year page (:635).
- Lines: 0 (moved).
- Owner's use: Stats visited 28 times; Week, Month and Year 171.
- Fixes so far: not measured.
- Defence: Q2. You, on the Year page: "that bottom is mostly unjustified duplication: maybe we could consolidate".
- Verdict: Move; Stats keeps "At a glance" with no tabs.

#### 69. Questions' "Looked up" and "Words" as one tab (M7, new)
- Where: h/questions-view.tsx:70-71; home.tsx:592.
- Lines: not counted.
- Owner's use: Lookups not opened in the 10 days.
- Fixes so far: not measured.
- Defence: Q3, Q6. You: "dont also know what 'term' means".
- Verdict: Fold into one "Words" tab.

### Score 2

#### 70. "Hide from recordings" with four switches (C17)
- Where: SV:1380-1393; ⌘K "Hide from recordings" (home.tsx:2778); quick capture ⋯ "Show in screen recordings" (App.tsx:2714).
- Lines: about 12 fewer.
- Owner's use: written with every switch on, the same as the default.
- Fixes so far: 19 commits, 5 read as fixes.
- Defence: Q5. Five rows for "keep Haligtree out of my screen share".
- Verdict: Fold into one switch.

#### 71. Seven places for figures (H3)
- Where: Books "Reading stats" (h/reading-stats.tsx, 77), Study stats, focus stats (h/focus-stats.tsx, 554), Stats' tabs, "More stats" (h/more-stats.tsx, 166), "Writing stats" (h/writing-stats.tsx, 64).
- Lines: 0 (moved into Stats).
- Owner's use: the Stats page visited 28 times.
- Fixes so far: 22 commits, 7 read as fixes.
- Defence: Q2. One Stats page with a tab per area (fits with M6).
- Verdict: Fold.

#### 72. Focus mode ⇧⌘F (B4)
- Where: lib/shortcuts.ts:69; App.tsx:615, home.tsx:1339; h/scenery.tsx:733-746; Settings › Scenery › "Focus" (SV:1033).
- Lines: about 60.
- Owner's use: not measurable (`focus: off` on 13 Dec).
- Fixes so far: 3 commits, 2 read as fixes. Tests: settings-walk.
- Defence: Q2. The third and fourth way to a quiet page; ⇧⌘B and the Quiet room do it.
- Verdict: Cut, with its Scenery row.

#### 73. "Markdown copies" beside "Book as a folder" (C2)
- Where: SV:1627-1629 (on by default) and SV:2774-2811 (off by default); BookFolder's comment says it "took the place of 'Keep a Markdown copy'" (SV:2771).
- Lines: about 55, plus 32 call sites.
- Owner's use: never set, so Markdown copies are on for you; "Book as a folder" never on. The fold must not leave you with no Markdown.
- Fixes so far: 20 commits, 4 read as fixes. Tests: save-keeps.
- Defence: Q2, Q3. Two switches that both keep notes as Markdown.
- Verdict: Fold into "Book as a folder".

#### 74. "Sticky note material": paper or glass (C17b)
- Where: SV:1376-1378, stickyChoices settings-show.tsx:867-906.
- Lines: about 40, plus the glass branch.
- Owner's use: glass is on (the default); your 13 Dec look says glass dark; 0 stickies at the copy. Cutting glass changes your stickies' look.
- Fixes so far: 13 commits, 5 read as fixes, 4 real (261f14591, 0f2cb1524, fc4db7e16, 856b0933e: lost motion, a cut-off stamp, a dimmed pane).
- Defence: Q4. You removed "the glass glare", and the look rules keep layered surfaces solid.
- Verdict: Cut glass, keep paper.

#### 75. "Why is it so? Because…" under every answer (G1)
- Where: the Review card after a grade (h/review-view.tsx:1425-1445).
- Lines: 33.
- Owner's use: 1 grade in the 10 days, so it showed at most once.
- Fixes so far: 8 commits, 3 read as fixes. test/study.test.ts names "because" (check first).
- Defence: Q1, Q2. An empty field on every card, every day.
- Verdict: Cut the field; keep showing a "why" already written.

#### 76. Journal's "Week", "Month", "Year" rows in the sidebar (E2)
- Where: h/places.tsx:103-108; home.tsx:3206-3221 and others.
- Lines: 30.
- Owner's use: 171 visits to the three pages (62, 68, 41); the door is not recorded. Keep G K and G M.
- Fixes so far: 1 commit, 1 read as a fix.
- Defence: Q2. "What the Pictures Check" names this as its duplication case; each page has its own Day / Week / Month / Year switch.
- Verdict: Cut.

#### 77. Writing help's rewording rows: "Shorter", "Friendlier", "Plainer", "In my words" (A2)
- Where: h/writing-help.tsx:342 (⌃⌘W) and the right-click "Writing help ›" (clicked.tsx:458).
- Lines: about 30 (writing-help.tsx:39-42; src/main/write.ts:58-61, :66-77, :197-214).
- Owner's use: not measurable.
- Fixes so far: 10 commits, 4 read as fixes.
- Defence: Q5 and PRODUCT.md: AI "never writes the person's notes"; "In my words" imitates your voice.
- Verdict: Cut the four; keep "Fix it".

#### 78. Three rows to free up space (C30)
- Where: "Saved pages' pictures" SV:3306-3333, "Make pictures smaller" SV:3335-3373, "Unused pictures and files" SV:1617-1619.
- Lines: about 30 fewer.
- Owner's use: not measurable.
- Fixes so far: 4 commits, 1 read as a fix. Tests: settings-walk:384.
- Defence: Q5. Three rows for "my book is too big".
- Verdict: Fold into one "Free up space" row.

#### 79. PDF "Only this page in colour" and "Page strip in Details" (H4)
- Where: components/pdf/pdf-reader.tsx:1276-1303; pdf.css:1321; pdf-rail.tsx:38.
- Lines: 24.
- Owner's use: not measurable (rail set to pages).
- Fixes so far: 2 commits, 2 read as fixes. Tests: reading-everyday touches the strip.
- Defence: Q5, frame rule.
- Verdict: Cut both; keep the plain strip.

#### 80. The sidebar's space menu and the book menu carry the same 15 rows (E1)
- Where: `spaceMenu` (home.tsx:2502-2535), the book menu (home.tsx:3660-3754).
- Lines: 23 from the space menu.
- Owner's use: not measurable. You asked for the space menu ("why the heck cant i right click on the side bar") and for "Sidebar style" in it, so it stays.
- Fixes so far: 27 commits, 6 read as fixes, 3 real (5c71e663f: the book menu stopped the main window; bdaa10005, 40ad5372c); 7 lines in found-bugs.md. Tests: files-walk, folders.
- Defence: Q5; the Mistakes page's "one thing, one source".
- Verdict: Fold: sidebar rows in the space menu, book rows in the book menu.
- Decided 18 Dec, the owner: "keep them in both menus". Not cut: the book's rows stay in the sidebar's right-click as asked on 6 Dec ("there are some options here that should be here too ... if not all").

#### 81. "Start a list ›" with eight ready-made lists (E4)
- Where: right-click Gems (home.tsx:455-472), ⌘K (:2780-2781), the menu row (:3041); the tip in lib/page-tips.ts:19.
- Lines: 21.
- Owner's use: not measurable.
- Fixes so far: 4 commits, 1 read as a fix.
- Defence: Q4, Q5. Seed content behind a row; "New page" does it in one step.
- Verdict: Cut, and fix the tip.

#### 82. "Design language" out of the shipped app (M4, new)
- Where: h/design-language.tsx:24; ⌘K only (home.tsx:2722).
- Lines: 349 out of the shipped app.
- Owner's use: not measured.
- Fixes so far: not measured.
- Defence: Q4. A tool for building the app, not for the person.
- Verdict: Keep it behind the developer flag; not in the sold build.

#### 83. Books' author page into the person's Sources page (M9, new)
- Where: h/reading/author-view.tsx (137), whose comment sends you to Sources (:58-60), with a button (:83-84).
- Lines: about 137, less the shelf Sources gains (not counted).
- Owner's use: Books not opened in the 10 days (opened before 22 Nov).
- Fixes so far: not measured.
- Defence: Q2. An author with two pages.
- Verdict: Fold.

### Score 1

#### 84. "Pair two at random" on Gems (E6)
- Where: Gems' toolbar (h/items-view.tsx:853; state :584; the pair :895-909).
- Lines: 17.
- Owner's use: not measurable.
- Fixes so far: 11 commits, 4 read as fixes.
- Defence: Q2. A toolbar button for a rare game; ⌥⌘J and the Feed's "Connect" card do chance meetings.
- Verdict: Fold into the Feed's "Connect" card.

#### 85. Feed "Share to Twitter" and "Save as image…" (F7)
- Where: a post's ⋯ (h/feed-view.tsx:722-723, :728-742); main's `feed:save-image` and `feed:share-x` (not counted).
- Lines: 17.
- Owner's use: not measurable.
- Fixes so far: 12 commits, 1 read as a fix. Tests: feed; site-hosts (unit).
- Defence: Q5. Two rows to share a private note; the UI names an outside app.
- Verdict: Fold into one "Share as picture…"; the digest's share stays.

#### 86. "N captures" on a multi-line selection (A14)
- Where: h/selection-actions.tsx:241-275 (shares the hide switch with "Look up", lib/bar-hidden.ts:15).
- Lines: about 15, plus lib/line-captures.ts.
- Owner's use: not measurable.
- Fixes so far: 4 commits, 2 read as fixes.
- Defence: Q5. A rare dump-mode button wearing another button's place.
- Verdict: Fold into "Keep as…" as "Each line a capture".

#### 87. Selection bar "Card" (A4, with A5)
- Where: h/selection-actions.tsx:76-85; "Card" in the bar's settings (h/bar-choice.tsx:39). The ⋯ › Share › "Share as picture…" makes the same card (lib/share-card.tsx:876-881).
- Lines: about 12.
- Owner's use: not measurable.
- Fixes so far: 8 commits, 3 read as fixes. Tests: feed.
- Defence: Q3, Q5. "Card" means a study card everywhere else.
- Verdict: Cut the bar button; keep "Share as picture…" and "Copy as picture".

#### 88. "Dim quick capture" beside "Auto-close quick capture" (C13)
- Where: SV:918-924; "Close when you click away" in quick capture's ⋯ (App.tsx:2712).
- Lines: about 10 fewer.
- Owner's use: you turned auto-close off; Dim never touched. The fold must keep "stay".
- Fixes so far: 4 commits, 2 read as fixes.
- Defence: Q3. Two answers to one question; "Dim" shows on but does nothing until two other switches are on.
- Verdict: Fold into "When you click away: close, dim, or stay", yours on "stay".

#### 89. Stored picture: "Remove from note" and "Remove and move to the Bin" (A11)
- Where: block-menu.tsx:1151-1165.
- Lines: 7.
- Owner's use: not measurable.
- Fixes so far: 2 commits, 1 read as a fix.
- Defence: Q3, weak: the 12 Dec rebuild kept both on purpose.
- Verdict: Fold into "Remove from note" with Undo. Low value.
- Decided 18 Dec, the owner: "yes: #89 “Remove from note”: when a picture leaves its last note, should its stored file go to the Bin by itself?" Done: one “Remove from note” (and the picture's bin button, and ⌫ on a picked picture); a picture no other note holds goes to the Bin with it, said with one Undo that puts both back. One another note holds, or one kept in Files, stays. A cut is not a removal and bins nothing.

#### 90. Quick capture ⋯ rows that repeat Settings (D3)
- Where: App.tsx:2701-2715: "Hide buttons", "Vim keys", "Close when you click away", "Show in screen recordings", "Show private titles".
- Lines: about 7.
- Owner's use: not measurable.
- Fixes so far: 4 commits, 1 read as a fix.
- Defence: Q5. Settings copied into a small window's menu.
- Verdict: Cut those rows; keep "Word count", the window's three and "Window".

#### 91. "Make study questions" (B13)
- Where: ⋯ › Edit (h/note-extras.tsx:926-927), ⌘K (lib/notes.ts:381-382), the unasked offer (h/note-offers.tsx:574).
- Lines: about 6.
- Owner's use: 5 cards in the whole book.
- Fixes so far: 11 commits, 2 read as fixes. Tests: together-actions; note-questions (unit).
- Defence: Q2. The bulk version of "Make a card"; the unasked offer is the fat.
- Verdict: Rename to "Make cards from this note"; cut the unasked offer.

#### 92. "Linked from" in Details (B19)
- Where: h/lineage.tsx:127-131; the foot's "N linked mentions" (h/mentions.tsx:180).
- Lines: 5, plus a read in src/main/haligtree.ts:2288.
- Owner's use: not measurable.
- Fixes so far: 7 commits, 2 read as fixes.
- Defence: Q2. The same list one page apart. "How I got here" is navigation and stays.
- Verdict: Cut "Linked from".

#### 93. Settings › Help "What pages are for" switch (J5)
- Where: SV:2367-2370.
- Lines: about 5.
- Owner's use: page hints are on and seen (14 or more pages in `hintsSeen`); the cut keeps "Show them again".
- Fixes so far: 1 commit, 1 read as a fix.
- Defence: frame rule. A switch for hints that go away by themselves.
- Verdict: Cut the switch; keep "Show them again".

#### 94. "Collect what I copy into this note" in ⋯ (B7)
- Where: h/note-extras.tsx:928-931 and quick capture's ⋯; also ⌃⌥⌘C, the menu bar, ⌘K.
- Lines: 4.
- Owner's use: its first-time notice was shown, so you started it at least once; which door is not recorded. Tell before cutting.
- Fixes so far: 12 commits, 3 read as fixes. Tests: box-shot-copy (uses the key), together-actions.
- Defence: Q5. A rare row with three other doors.
- Verdict: Cut from both ⋯ menus; keep ⌃⌥⌘C.

#### 95. "Blurring" does two jobs (C26)
- Where: SV:807-810; it greys out "Dim when you leave" (SV:823) and "Dim quick capture" (SV:923).
- Lines: about 2.
- Owner's use: you turned Blurring off (the rename keeps the switch).
- Fixes so far: 14 commits, 3 read as fixes.
- Defence: Q3, Q7. One switch hides private titles and fades new words in, and greys out two dims.
- Verdict: Rename to "Blur private notes"; the word fade moves under "Motion"; the dims stand alone.

#### 96. Keys from anywhere for stickies ⌃⌥⌘T, ⌃⌥⌘H (D5)
- Where: IDX:7866-7869; the menu bar's "Sticky notes" (IDX:5843-5856).
- Lines: 2.
- Owner's use: not measurable; 0 stickies at the copy.
- Fixes so far: 9 commits, 2 read as fixes. sticky-menu-icons (unit).
- Defence: Q5. Keys taken from every Mac app.
- Verdict: Keep ⌃⌥⌘N; cut the other two as global keys.

#### 97. ⌘L and ⌥⌘4 checklist; ⌃F and ⌘F find (D7)
- Where: lib/shortcuts.ts:176-177 and :149-150.
- Lines: 2.
- Owner's use: not measurable; Vim is on, so ⌃F is your Vim page down.
- Fixes so far: 1 commit, 1 read as a fix.
- Defence: Q2, Q3. Spare names, each clashing with another meaning.
- Verdict: Cut ⌘L (checklist) and ⌃F (find).

#### 98. "Proofread" in ⋯ and in Writing tools (B11)
- Where: h/captures-view.tsx:883; h/writer-tools.tsx:155, :240.
- Lines: 1.
- Owner's use: "Mark mistakes as I write" is on; which door is not recorded.
- Fixes so far: 13 commits, 2 read as fixes. Tests: together-actions.
- Defence: Q5, weak.
- Verdict: Fold to Writing tools.

#### 99. "Set a word aim" vs Settings' "Words to write today" (B12)
- Where: h/writer-tools.tsx:152; SV:1121.
- Lines: 0 (a rename).
- Owner's use: 2 aims set in Tools (300 words on 30 Oct, 8,000 on one Writing page); the Settings row never set.
- Fixes so far: 17 commits, 4 read as fixes. Tests: together-actions; measure-before-paint, word-aim (unit).
- Defence: Q3.
- Verdict: Rename the Settings row "Words to write each day".

#### 100. Sandbox "Freshen" (J3)
- Where: h/sandbox.tsx:312.
- Lines: 0 (a rename).
- Owner's use: sandbox only.
- Fixes so far: 2 commits, 1 read as a fix. Tests: see-through.
- Defence: Q3. One action, two names.
- Verdict: Rename to "Reset the sandbox".

#### 101. Two global keys while the focus timer is off (C24b)
- Where: IDX:7870-7872 (⌃⌥⌘= and ⌃⌥⌘S).
- Lines: 0.
- Owner's use: your timer is on, so this never bites you.
- Fixes so far: 5 commits, 2 read as fixes. Tests: focus-wave.
- Defence: Q5. Keys taken from every app for a feature off by default.
- Verdict: Fold: take them only while the timer is on.

#### 102. ⌘O does two things (D9)
- Where: lib/shortcuts.ts:133-134.
- Lines: 0 (a branch).
- Owner's use: not measurable.
- Fixes so far: 1 commit, 1 read as a fix.
- Defence: Q3, Q7. The result depends on what is in front.
- Verdict: Fold: ⌘O only moves a note to its own window; ⌘P opens by name.

#### 103. "Study this" on a gem makes a task (G5)
- Where: h/kept-panel.tsx:113; h/items-view.tsx:1787.
- Lines: 0 (a rename).
- Owner's use: not measurable.
- Fixes so far: 2 commits, 1 read as a fix.
- Defence: Q3. Reads like "Test me on this".
- Verdict: Rename to "Plan to study it".

#### 104. "Fresh start: every open task into Maybe" (I7)
- Where: Tasks' ⋯ "More" (h/tasks-view.tsx:2370).
- Lines: 0 (a rename). Tests: start-fresh, tasks-tabs-walk; held (unit).
- Owner's use: not measurable.
- Fixes so far: 10 commits, 2 read as fixes.
- Defence: Q3. You asked "so when i say 'start over' the move to 'maybe'?".
- Verdict: Rename to "Move every open task to Maybe".

#### 105. "Let it go" and "Drop it" (I8)
- Where: h/tasks-view.tsx:785 and :808; both call `closeTask`.
- Lines: 0 (a rename).
- Owner's use: 115 tasks dropped (the act stays).
- Fixes so far: 3 commits, 1 read as a fix.
- Defence: Q3. Two names for one action, neither says the Bin.
- Verdict: Rename both "Move to the Bin".

#### 106. Throwing quick capture to an edge (D8)
- Where: lib/shortcuts.ts:107-110, :121; App.tsx:1663-1738; IDX:4071.
- Lines: about 80.
- Owner's use: not measurable.
- Fixes so far: 4 commits, 0 read as fixes. throw-spot (unit).
- Defence: Q5. Five keys and a gesture to place a window; the flick cost the box its swipe back and forward.
- Verdict: Cut; swipe back and forward can return.

#### 107. Scenery's eight rows (C12)
- Where: "When there is nothing to do", "Journal", "Recaps", "Focus" (SV:1028-1039); "Match the hour" (:1041), "Dimness" (:2296-2311), "Film grain" (:1045), "Another picture" (:1010).
- Lines: about 40.
- Owner's use: you set Dimness 0.3 (default 0.5), pressed "Another picture", set your own folder. No "where" row, "Match the hour" or "Film grain" changed.
- Fixes so far: 95 commits, 34 read as fixes, about 20 real, but the fold touches none of them (see "Costly systems"). Tests: settings-walk:305-320, digests, export-trust.
- Defence: Q5. Seven switches and a slider for where paintings show.
- Verdict: Fold into "Scenery" on or off, its folders, "Show another" and "Dimness" (or 0.3 fixed).

#### 108. Thought bar and "Thoughts on this note" (B17)
- Where: the bar under every page (h/thought-bar.tsx, 257; SV:1293) and the Details list (h/gloss-line.tsx:304).
- Lines: about 40.
- Owner's use: 81 thoughts: 77 from the 25 Oct import, 4 since (last 12 Nov); the Details island is folded shut.
- Fixes so far: 48 commits, 16 read as fixes, 14 real, all in the bar, which stays (your ask); the fold saves none. Six standing probes name it.
- Defence: Q2. One set of dated thoughts behind two doors.
- Verdict: Fold the Details list into the bar's history.

#### 109. "Turn the dial" in Settings (C5)
- Where: SV:753, ThemeDialRow SV:1893-1918; h/theme-dial.tsx stays for the welcome.
- Lines: 27.
- Owner's use: theme changed 9 times; the door is not recorded.
- Fixes so far: 32 commits, 7 read as fixes, 3 real, all in the welcome, which keeps the dial.
- Defence: Q2. The same choice drawn twice on one screen.
- Verdict: Cut from Settings; keep in the welcome.

#### 110. Writing help in the PDF and web readers (A3)
- Where: components/pdf/read-bar.tsx:289-310.
- Lines: about 22.
- Owner's use: not measurable.
- Fixes so far: 5 commits, 0 read as fixes.
- Defence: Q3, Q5. A "writing" submenu on words you did not write; "Pull the quote" and "Keep as a gem" end in the same gem.
- Verdict: Fold: "Ask me about this" becomes a plain row; "Pull the quote" goes.

#### 111. Menu bar "Import ›" (D4; its "Time gone ›" is in C20)
- Where: IDX:5827-5835; also File › Import (app-menu.ts:78-84), Settings, ⌘K.
- Lines: about 20 (both rows; Time gone's 100 are in C20).
- Owner's use: not measurable.
- Fixes so far: 0 commits name it.
- Defence: Q5. A once-a-year act in a 17-row tray menu.
- Verdict: Cut.

### Score 0

#### 112. Review "Finish: Satin / Paper" (G6)
- Where: SV:1398 and Review's toolbar (h/review-toolbar.tsx:24-60).
- Lines: 47 (review-toolbar.tsx:23-66, SV:1397-1399); the satin CSS not counted, and it stays now.
- Owner's use: you chose satin (default paper).
- Fixes so far: 25 commits, 5 read as fixes. block-room (unit).
- Defence: Q4, frame rule. A setting about the frame, offered twice.
- Verdict: Cut the choice; keep satin as the one finish.

#### 113. Inbox "Graph" (F1)
- Where: the Inbox toolbar (h/captures-view.tsx:672-676), drawn at :760; App.tsx:1722.
- Lines: 231 (h/inbox-graph.tsx 225 and 6).
- Owner's use: turned on in quick capture (`inboxGraph:on:prompt = on`), off in the Inbox; the Map visited 14 times.
- Fixes so far: 36 commits, 5 read as fixes, 1 real (41f340a7f). Tests: keep-walk.
- Defence: Q2. A second map showing a slice of the first.
- Verdict: Fold into the Map as an "Inbox only" filter, so quick capture's view becomes that filter.

#### 114. "Show the welcome again", five doors (J4)
- Where: app menu (src/main/app-menu.ts:56), sidebar space menu (home.tsx:2530), book menu (home.tsx:3749, peek h/menu-peeks.tsx:138), ⌘K (home.tsx:2734), Settings › Help (SV:2356); ⌘K "Show the welcome in the sandbox" (home.tsx:2736).
- Lines: about 16 (4 for two rows, 12 for the sandbox row).
- Owner's use: shown again on 2 Dec; the door is not recorded.
- Fixes so far: 12 commits, 10 read as fixes, 10 real, all on 13 and 14 Nov (45b141776 to 2214a128f), the highest fix rate on the list (83.3%); but all are in the replay, which this cut keeps. See "Costly systems".
- Defence: Q5. A once-a-year action in two everyday menus.
- Verdict: Cut from the sidebar and book menus and the sandbox row; keep the app menu, Settings and ⌘K.

#### 115. Right-click "Make a question" beside "Make a card" (A15)
- Where: clicked.tsx:440-456; h/note-questions.tsx:101-111.
- Lines: about 13.
- Owner's use: 24 open questions exist; their door is not recorded.
- Fixes so far: 1 commit, 0 read as fixes.
- Defence: Q3, Q6. Two rows that end in the same card.
- Verdict: Fold into "Make a card".

#### 116. "What the Week page shows" in Settings (C22e)
- Where: SV:1497-1503; its own note says "The same switches as the Week page's ⋯ menu".
- Lines: 7.
- Owner's use: not measurable (added 6 Dec, after the copy).
- Fixes so far: 0 commits name it.
- Defence: Q2. The row says it is a copy.
- Verdict: Cut from Settings.

#### 117. Export "Save as JSON…" and "Save as HTML…" (B8)
- Where: lib/export.ts:28-29, :104-108.
- Lines: about 6.
- Owner's use: not measurable.
- Fixes so far: 0 commits name it.
- Defence: Q5. Five formats for one note; "Publish as a website…" makes HTML.
- Verdict: Cut the two rows.
- Decided 18 Dec, the owner: "reemove: #117 Export “Save as JSON…” and “Save as HTML…”: HTML repeats “Publish as a website…”. Does anyone need one note as JSON?" Done: the rows went on 15 Dec (d89a9c0dc); the last mention, a comment pointing to "Export as JSON", went on 18 Dec.

#### 118. G U and G + both open Upcoming (D6)
- Where: lib/shortcuts.ts:80 and :86.
- Lines: 1.
- Owner's use: not measurable. (Pages were reached by the sidebar 1,000 of 1,855 times, 53.9%; by ⌘K 12, 0.6%.)
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q2.
- Verdict: Cut G +.

#### 119. Two Settings rows named "Style" (C18)
- Where: Appearance's "Soft / Brutal / Paper" (SV:770) and Citations' style (SV:1138); "Paper" also means a theme, a page pattern, Review's finish and a PDF page colour.
- Lines: 0 (a rename).
- Owner's use: not measured.
- Fixes so far: not in COST's table (the second pass did not re-argue it).
- Defence: Q3.
- Verdict: Rename Appearance's to "Drawing style". (Review's "Paper" finish goes with G6.)

#### 120. Quick capture ⋯ "Raw data" ⌘E (D3b)
- Where: App.tsx:2717.
- Lines: not counted (the row and the JSON view).
- Owner's use: not measurable.
- Fixes so far: 3 commits, 0 read as fixes.
- Defence: Q4, Q5. A developer tool in the person's menu.
- Verdict: Cut.

#### 121. The separate Matrix page (M2, new)
- Where: the Matrix page (G Q, home.tsx:628); the same `MatrixView` on Tasks › Today (h/tasks-view.tsx:2359, :2379).
- Lines: not counted.
- Owner's use: the Matrix page 0 visits in the 10 days; you had its cards fixed on 11 Dec, so the matrix stays.
- Fixes so far: not measured on its own (the five priority systems: 86 commits, 27 read as fixes).
- Defence: Q2, Q5. One drawing, two homes. This does not settle I6 (your call).
- Verdict: Cut the page; Tasks' "All" tab draws the matrix.

#### 122. "What's new" as a tab of What Haligtree can do (M5, new)
- Where: h/whats-new.tsx (233).
- Lines: 0 (moved).
- Owner's use: not measured.
- Fixes so far: not measured.
- Defence: Q2, Q3. Two help pages.
- Verdict: Move.

### Score below 0: cuts only on your terms

#### 123. "Session sound" and "Clock under cinematic sounds" (C9)
- Where: SV:1182-1198, SessionSounds SV:3262-3290; lib/sound.ts:1046-1063 (14 sounds: 7 clocks, 7 cinematic).
- Lines: was about 50 in SV and sound.ts; not recounted for the narrower cut.
- Owner's use: you chose cinematic "Dark pulse" and turned "Clock under cinematic sounds" on (default off). The cinematic set is your pick (sound.ts:1047-1048, 17 Nov).
- Fixes so far: 11 commits, 1 read as a fix.
- Defence: Q5. 14 choices for a ticking clock.
- Verdict: Cut the clocks to three; keep the cinematic set and "Clock under" (or its "on" without the row).

#### 124. "Resolve" beside "Archive" and "Leave it open" (F2)
- Where: Inbox bar "Resolve" (h/captures-view.tsx:696), the capture exit (lib/capture-links.tsx:81, key R), "Archive" (lib/one-or-many.ts:41), the Deciding keys (lib/shortcuts.ts:331-336).
- Lines: 0 (a rename or fold); many probes press Resolve.
- Owner's use: 101 captures resolved (48 in Oct, 51 in Nov, 2 in Dec) against 739 archived. You use it.
- Fixes so far: 12 commits, 3 read as fixes.
- Defence: Q3. Four answers on the Deciding sheet for "done with it but keep it".
- Verdict: Your pick: rename Resolve "Done with it" (keeps what you use), or fold into Archive.

#### 125. Display "Sections as: Islands / One list" (E5)
- Where: the Display popover (h/display.tsx:757), some lists only (display.tsx:630, captures-view.tsx:1390).
- Lines: 18 (the "One list" drawing not counted).
- Owner's use: you picked One list on Tasks' Today and All tasks; only Cards keeps Islands.
- Fixes so far: 4 commits, 0 read as fixes.
- Defence: Q3, frame rule. "Islands" means nothing before you try it.
- Verdict: Cut the switch only with One list fixed on Tasks and Islands elsewhere; otherwise keep it.

#### 126. "Show decks as" shelf or list (G7)
- Where: Decks tab (h/deck-shelf.tsx:202-208), "See every deck in the List" (:278-279).
- Lines: 9.
- Owner's use: you chose List (`haligtree:deck-look = list`).
- Fixes so far: 2 commits, 0 read as fixes.
- Defence: Q5, frame rule. Two drawings of one list.
- Verdict: Cut the switch; keep List (the second pass said keep the shelf, which would undo your choice).

#### 127. "Newest reaches back" (C22d)
- Where: SV:1242-1245, a 1 to 30 day slider for the ⇧⌘Y panel.
- Lines: 4.
- Owner's use: you moved it from 7 to 8 days.
- Fixes so far: 1 commit, 0 read as fixes.
- Defence: Q5. A slider nobody needs; the panel scrolls.
- Verdict: Cut, with 8 days fixed; weak, as you moved it.

## Your calls

The first five you asked for by name (docs/product/work-waiting-archive-6dec.md lines 564-588, and line 51 for the top). None has cost much in fixes (hand count: Painted 0 of 6 commits, Torn edges 0 of 2, Gallery wall 0 of 7, Pictures' palette 0 of 4, the top 1 of 15), so there is no cost case to overrule you either.

1. "Painted" on a picture (A12, Painted half). Keep it? For: your ask, item 236 (29 Nov): "a per-picture Painted choice ... save it as a copy and always keep the original", then "painted with the torn edge, go"; 7 notes have a painted picture, 6 saves on 29 Nov. Against: lib/painted.ts is 311 lines; decoration over your own picture, the family of looks you later called "tacky" and "ugly". "Where it tears" is cut separately (entry 44).
2. "Torn edges" on covers (C4). Keep it? For: your ask, item 242 (29 Nov): "can we make tear separate from what cover one picks"; you left it on. Against: you called torn edges "trashy" (site, 14 Dec); it is on by default, so every new person meets it first; about 20 lines.
3. ⌘K "Gallery wall" (D9g). Keep it? For: your ask, item 254 (29 Nov): "A gallery wall for pictures (owner 29 Nov, references: the oxblood and green walls)". Against: reachable only from ⌘K, use not measurable, about 250 lines; windows-walk:407-410 tests it. **Cut 17 Dec** (the owner, on the keep-or-cut list: "cut: - gallery wall"): gallery-wall.tsx and .css, both ⌘K rows, their menu icon and windows-walk's step are gone.
4. "Pictures' palette" per note (B6). Keep it? For: your ask, item 257 (29 Nov): "A note's palette (owner 29 Nov, references: gold, bronze, dusty pink and sage on one page)". Against: 0 notes use it; two of its four batch-mates (Subject and date, Book furniture) you already had removed; about 45 lines. The per-picture "Black and white" stays either way.
5. The top as a home for places (E3). Keep "Move to top"? For: your "go" on 5 Dec (archive line 51): "a row of icon tabs at the top". Against: your own later words in the code (h/place-homes.tsx:44-45): five tabs over the sidebar "feels unnatural ... this experiment may have failed, lets try just having them on the ribbon too"; `placeHomes` never set; 36 lines; 1 real fix (13ed39dda).
6. Feed against Home (F10). Should Home take the Feed as its lower half? For merging: Home 165 visits (9.2%) against the Feed's 47 (2.6%); the Feed has 0 likes, 0 reads, and 157 of 176 AI cards failed (89.2%); 191 commits, 44 read as fixes, the costliest thing the list touches. For keeping: you gave the Feed "Stretch" and "Surprise me" (archive line 376), and the "too many things" person is its audience.
7. Five ways to say "this first" in Tasks (I6). Keep all five? For trimming: priority on 53 of 422 tasks (12.6%), "important" on 47 (11.1%), top-three picks on 18 days (24 Nov to 12 Dec), the matrix 0 visits in the 10 days; 86 commits, 27 read as fixes; matrix-view.tsx 475 lines. For keeping: you had the matrix's cards fixed on 11 Dec. Entry 121 removes only the matrix's second page.
8. Goals as a seventh Tasks tab (WHOLES). For: your own "friction: goal vs multi-day task? what shall we do here?" (archive line 105); Projects is already a Tasks tab. Against: you wanted goals at the end of every digest ("wraps/digests end with asking if ill have a goal", archive line 392) and on Home; a goal is an aim, not a pile of tasks. Goals: 34 fixes, 2,511 lines.
9. "Other apps", the read-only MCP server (SV:1609, src/main/mcp-server.ts). Keep? Against: never on, 0 calls logged; 10 commits, 2 read as fixes. For: PRODUCT.md lists it as undecided, and AI is meant to sit outside the app, which this is.
10. The rewording card before "Keep as… Capture / Gem" (h/reword.tsx; ⌃⌘C, ⌃⌘I). A step before every keep: a chore (Q1) or the point (writing it in your own words)? Use and cost not measured. **Cut 17 Dec** (the owner: "Cut it"): “Keep as…” keeps at once; reword later on its own page.

## Dropped, and why

Dropped by the second pass (20):
- A1 "Make it a card": not dead code; it runs the right-click "Make a card" with Apple Intelligence.
- A7 Align rows in "/": you asked for them (29 Nov, "text align?").
- A8 The eleven table rows in "/": the only way to change a table from the keys.
- A13 Per-picture "Black and white": the plainer of two switches; kept.
- A16 Code block file name and JSON tree: you code in notes (50 notes hold 2,304 code blocks).
- B9 "Writing sound" in two places: a setting shown where it acts and in Settings; you set it to hearth.
- B20 Details' "Weather then" and "Caught on": opt-in, shown only with a value; weather is on 173 of 343 notes (50.4%).
- B21 "Hide until…": a different job from "Remind me". USE: 0 notes and 0 tasks hidden ever; worth a second look.
- J2 Easter eggs: hidden, never in the way.
- D14 Dock and tray "Show sticky notes": the Mac's own places for a desktop feature.
- E7 Collections: from your Apple Books reference, rebuilt 13 Dec.
- F4 "Mark it done": only shows on tasks; not beside "Resolve" for the same row.
- F12 The hint card's thumbs: they save a hint as a gem; not a rating.
- H2 #book fields: a paper book has no other home yet.
- I4 "Today by the hour" and "The day, hour by hour": never on one page.
- I5 Week "In black and white": you use it and reported it broken on 14 Dec.
- I9 "Waiting on…" and "Blocked by…": different jobs. USE: 0 tasks use either; worth a second look.
- I11 "Put on ice": you use it (4 goals on ice).
- I13 Focus break lines: one line, shown only on a break.
- I16 The mood line: you asked to see real Mac moods.

Dropped or settled in this pass (3):
- "Smooth scrolling" into "Motion" (C7b): you have Motion on and smooth scrolling off; folding would turn it back on for you. It cost 2 real fixes in 14 commits (eaf4f3fe7, fc8daaf6f), but the fold would not remove the scrolling code.
- Site blocking (C24, was your call): kept. 4 focus sessions (23 Nov to 2 Dec, 27 to 57 minutes each), 8 sites turned away (x.com 6, instagram.com 1, youtube.com 1), `blockSites` set to `["@social"]`.
- "Sites it kept you off" (I15, was your call): kept with site blocking.

Not on the list at all: Home's "Start here" card (withdrawn by the second pass: it is where the digest is handed over); the "Dictionary entry" look (quieter than the two looks removed, and it serves words; no case strong enough); the Map's 13 knobs and its replay (Obsidian parity); ⌘1 to ⌘8 "the first to the eighth" kind (a label rename, 0 lines, left as a note).
