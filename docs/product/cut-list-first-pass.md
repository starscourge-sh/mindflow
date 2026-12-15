# Haligtree: things to think about cutting (draft, 15 Dec)

Nothing here is removed until the owner says yes. Each line: what it is and where, what it does, who loses what, the
question it fails (the owner's eight, in playbook/reference/cut-the-fat.md), and the call. Paths are under
`src/renderer/src/` unless they start `src/main/`; `h/` means `components/haligtree/`; SV means `h/settings-view.tsx`.

Read for this: the whole inventory (docs/product/everything-it-does.md, 2,492 items, all four parts), the owner's
rulings in docs/product/work-waiting.md (items 15, 16, 30, 35, "Decided 7 Dec", the 14 Dec audit's OWNER rows and the
14 Dec evening list), and both guiding artifacts. Every candidate marked "checked" was opened at its file:line.

Already ruled, so not proposed: confetti on a goal ("keep it", 7 Dec); the small note window; stickers (the owner
praised setting one down, 14 Dec); groups (the owner's own Figma-style ⌘G); the digest and its notebook-page look (an
owner-led direction); "Subject and date" (removed 14 Dec); book furniture (removed 13 Dec); confetti on a break
(removed 10 Dec). Central to the commonplace book and so not cut for being big: Review and cards, links and backlinks,
quotes with sources and citations, search, the PDF and web readers, highlights, import and export, backups.

The questions, short: Q1 a chore that does not pay; Q2 something simpler already does it; Q3 two options you cannot
tell apart; Q4 decoration; Q5 a menu thicker than it needs; Q6 the app's kinds instead of the person's idea; Q7 not
obvious where to act; Q8 a wrong automatic guess.

## The 15 strongest, across the whole app

1. "Rate it" on a note's bar (h/rate-it.tsx:46, h/note-extras.tsx:882). Q1, Q2. Cut. The owner leaned this way (7 Dec 15a).
2. "Why I kept this" under a gem (h/kept-why.tsx:34). Q1, Q2. Cut. The owner's own example of fat (7 Dec).
3. Five ways to a quiet page: Focus mode ⇧⌘F (h/ui.tsx:3066), Quiet room ⇧⌘↵ (h/writing-room.tsx), hide every sidebar ⇧⌘B, the note's "Read" button (h/note-extras.tsx:885). Q2. Fold into ⇧⌘B and Quiet room; cut Focus mode and the note's "Read" (owner, 7 Dec 15a).
4. The fixed editor toolbar (h/haligtree-editor.tsx:2495-2526, drawn at :2756-2763). Dead: every host turns it off, but it is the default, so a new editor that forgets `toolbar` shows it (it happened once, read-through.tsx:877). Cut.
5. "Put the old folders back" / "Move the old folders into Writing" (SV:2071-2078). Undo of a one-time move; the owner's rule is no migrations in development. Q1. Cut.
6. Writing help's four rewording rows, "Shorter", "Friendlier", "Plainer", "In my words" (h/writing-help.tsx:38-42), plus the dead "Make it a card" row (:43, filtered out at :52). They rewrite the person's own words with AI; PRODUCT.md says AI "never writes the person's notes". Q5. Cut the four and the dead row; owner to say on "Fix it".
7. "Markdown copies" beside "Book as a folder" (SV:1625, SV:2784). Two switches that both keep Markdown files of your notes. Q2. Fold into "Book as a folder".
8. The sidebar's empty-space menu and the book menu are near copies (home.tsx:2499-2530 and 3655-3732). Q5. Fold: keep the book things in the book menu, the sidebar things in the space menu.
9. Journal's Week, Month, Year rows hung under it in the sidebar (h/places.tsx:105-109) beside each page's own Day, Week, Month, Year switch (h/periods-view.tsx:60). The "What the Pictures Check" page names this as its duplication case. Q2. Cut the sidebar rows.
10. Review's "Why is it so? Because…" field under every answer (h/review-view.tsx:1434-1437). A "why" chore on every card, beside the gem's "Behind the answer". Q1, Q2. Cut the field; keep "Behind the answer".
11. Writing tools' "Focus on: Sentence / Paragraph" (h/writer-tools.tsx:232-234) beside Settings' "Dim all but the current line" (SV:1112). Two switches, two stores, one effect. Q2, Q3. Fold into one.
12. Quick capture's two tab systems: "Side panel" (Inbox, Tasks, Review, Saved, Recent, SV:168) and "Glance tabs" (Write, Notes, Today, Calendar, Review, SV:933), plus "Quick capture tabs" (SV:986). Q2, Q5. Fold into one.
13. Four "to read" lists: Queue (G B), the Feed's Reading tab (h/feed-reading.tsx:62), the Link kind's "Status: To read" (components/capture-kinds/kind-fields.ts:56) and #book's "Want to read" (kind-fields.ts:80), beside the Books page's "Want to Read". Q2, Q6. Fold into Queue and Books.
14. Settings > Appearance > Layout: about 15 rows that only change the app's frame (SV:800-897; listed in group C). Q4, frame rule. Cut to one look each.
15. "Resolve" beside "Archive" (lib/capture-links.tsx:81, lib/one-or-many.ts:43). Both mean "kept, out of sight"; the Deciding keys offer R, A and O ("Leave it open") side by side. Q3. Fold into one, or rename so the difference reads.

## Counts

131 candidates in groups A to J (what counts: one numbered line the owner can rule on; the top 15 repeat lines from
the groups and are not counted again). By group: A editor 17, B a note's page 21, C Settings 25, D menus and keys 15,
E sidebar and lists 7, F Inbox, Home, Feed 12, G Review 9, H reading 5, I time 16, J onboarding 4.

By call: cut 61 (46.6%), fold 55 (42.0%), rename 12 (9.2%), the owner's direction call 3 (2.3%; C24, F10, I6).

By question (a line can fail more than one, so these add to more than 131): Q1 chore 12, Q2 something simpler does
it 49, Q3 cannot tell apart 23, Q4 decoration 26, Q5 menu too thick 41, Q6 the app's kinds 10, Q7 where to act 1,
Q8 wrong guess 2. Also: the frame rule ("a setting about the app's own frame rarely earns a setting") 8; dead code with
no question 2 (A1, A17); a one-time migration 1 (C1).

Already leaned toward by the owner: 5 (B1 "Rate it", B2 "Read", B3 "Why I kept this", A6 the column rows, C19 the
shorter-name banner).

## A. Inside the editor (slash, blocks, selection bar, grip menu)

1. "Make it a card" in Writing help (h/writing-help.tsx:43, filtered out at :52). Defined, never offered; "Make a card" is its one home. Nobody loses anything. Dead code. Call: cut.
2. Writing help's "Shorter", "Friendlier", "Plainer", "In my words" (h/writing-help.tsx:38-42, written in place at :260). The Mac's AI rewrites the person's own sentences, "In my words" even in their voice. The person who likes a quick rewrite loses it; the brand promise (AI never writes your notes) is kept. Q5 (eight rows behind ⌃⌘W). Call: cut the four; owner to say whether "Fix it" (slips only) stays.
3. Writing help in the readers: only "Ask me about this" and "Pull the quote" on a book's words (pdf/read-bar.tsx:290-300). A two-row submenu named "Writing help" on words you did not write; "Pull the quote" sits under "Keep as a gem" in the same menu. Q3, Q5. Call: fold "Pull the quote" into "Keep as a gem", "Ask me about this" into the menu itself; drop the submenu.
4. Selection bar "Card" = "Share as card" (h/selection-actions.tsx:77-84). Makes a quote picture to post. Everywhere else in the app "card" means a study card, so the word misleads. Q3. Call: rename to "Share as picture", then fold with item 5.
5. Picture-making from picked words, three ways: "Copy as picture" (h/selection-actions.tsx:191), "Card" (share as card, :77), and the note's "Share as picture…" (lib/share-card.tsx:877). Q2, Q5. Call: fold into one "Share as picture…" with "Copy" in it.
6. Slash "Two columns", "Three columns", "Cards in a row", "Text in two columns", "Text in three columns" (components/slash/slash-items.tsx:301, :330). Five rows for columns; the owner asked "what exactly is the difference here" (7 Dec 15e). Q3, Q5. Call: fold into one "Columns" row with plain, cards and flowing text as choices on the block. Owner leaned (15e).
7. Slash "Align left", "Align centre", "Align right", "Justify" (slash-items.tsx:200). Four slash rows for what the Aa menu does (h/sub-menu.tsx:168). Q2, Q5. Call: cut from slash.
8. Slash's eleven table rows (slash-items.tsx:569-579). The same eleven are on the table's row and column grips (components/table/table-menu.tsx:121-150). They show only inside a table, so the cost is small. Q2, Q5. Call: fold, keep the grips.
9. "Caption banner" (slash-items.tsx:415, extensions/banner.ts:17) beside the "Display" hand in Aa (h/sub-menu.tsx:171). Both set a line in a bold display hand. The owner asked for the banner (item 251). Q2, Q3. Call: fold into the "Display" hand.
10. Three names for one idea, a line shown live in another note: "Embed a note" (slash), "Copy and sync" (grip, block-menu.tsx:1099), "Show the line here" (link right-click, clicked.tsx:283). Q3. Call: rename all three to one word.
11. Three ways to take a stored file out of a note: "Remove from note", "Remove and move to the Bin", "Delete" (components/turn-into/block-menu.tsx:1156-1171). The owner's universal-gestures rule wants one word for where removed things go. Q3, Q5. Call: fold into "Remove from note" with Undo, the file left in Files.
12. Grip menu picture effects: "Painted", "Black and white", "Where it tears", "Cut out the subject", "Across the margin", "Caption as a label" (block-menu.tsx:934-994), also on the picture's own bar (components/image/image-menu.tsx:256-279). Decoration on top of the person's picture; "Where it tears" adds the torn edge the owner called "trashy" on the site (14 Dec). Q4, Q5. Call: cut "Painted" and "Where it tears"; keep "Cut out the subject" and the caption rows.
13. Per-picture "Black and white" (block-menu.tsx:975) beside the note's "Pictures' palette › Black and white" (h/page-looks.tsx:28-75). Two switches for the same look at two levels. Q2. Call: fold into the palette.
14. "N captures": each picked line its own capture (h/selection-actions.tsx:266-273), beside "Task" / "N tasks" and "Keep as… Capture". A rare dump-mode button that takes a place on every multi-line selection. Q5. Call: fold into "Keep as…".
15. Picked-word right-click "Make a question" (components/turn-into/clicked.tsx:456) beside "Make a card" (:441) and the gem's "Test me on this" (h/kept-panel.tsx:112). "Question" here means a review card's question, but the app also has open "Questions" (G H). Q3, Q6. Call: rename "Make a question" to say which kind, or fold into "Make a card".
16. Code block "Name this file" (components/code/code-block-node-view.ts:70) and the JSON "Tree" view (code-block-view.tsx:34). Developer extras for the second audience; nobody in the two main ones. Q4. Call: cut "Name this file"; keep the JSON tree only if the builders' audience matters.
17. Fixed toolbar (h/haligtree-editor.tsx:2495-2526, drawn when `toolbar` is left out, :2475 and :2756). Checked: all 40 editor hosts pass `fixed: false`, `toolbar={false}` or are previews, so it never shows, but it is the fallback (item 338 was this trap). Dead code. Call: cut, so leaving the prop out means no bar.

## B. A note's page (header, ⋯ menu, Details, foot, writing tools)

1. "Rate it" (h/rate-it.tsx:46, the bar at h/note-extras.tsx:882). Stars, 7 "Changed my life" to 1 "Did me harm", on gems and sourced notes; feeds "Everything rated" in ⌘K. Three other ratings exist (Link kind 1 to 5, #book, Books). The person who sorts quotes by how much they moved them loses that sort. Q1, Q2. Call: cut. Owner leaned (7 Dec 15a; "why the fuck do i have an option to rate my own notes", 12 Dec).
2. "Read" on the note's bar (h/note-extras.tsx:885) and the ⋯ "Read ›" submenu (:803-806). Read the note alone; ⌘L to edit. The owner: "if i want a quiet/zen read i can just collapse the sidebars". Q2. Call: cut the bar button; keep "Read it to me" in the ⋯ menu. Owner leaned (15a).
3. "Why I kept this" (h/kept-why.tsx:34). One line the Feed shows with a gem; a gem already has the writing under its title and "Thoughts on this note". Q1, Q2. Call: cut; the Feed shows the first line you wrote, or your newest thought. Owner leaned (item 16).
4. Focus mode ⇧⌘F (h/ui.tsx:3066, with its own painting behind, h/scenery.tsx:720 and the Scenery "Focus" row SV:1032). Hides the app's frame. Quiet room ⇧⌘↵ (h/writing-room.tsx) does the same for the page, and ⇧⌘B hides every sidebar. Q2. Call: cut Focus mode, its scenery row with it.
5. The ⋯ menu's "Look ›" rows that set the whole app, not this note: "Links and mentions in a band / on full paper" and "Contents always open / when pointed at" (h/note-extras.tsx:816-827). A setting about the frame, in a note's menu. Q5, frame rule. Call: cut from the note menu; pick one look (the owner called the two link looks "confusingly named", 15b).
6. "Pictures' palette" per note: "As taken", "Sepia", "Two inks", "Black and white" (h/page-looks.tsx:28-75). Q4. Call: cut "Two inks" and "Sepia"; keep "Black and white" if item A13 folds into it.
7. "Collect what I copy into this note" in the note's ⋯ (h/note-extras.tsx:929) and quick capture's ⋯. The same collector has ⌃⌥⌘C, the menu bar and ⌘K. Q5. Call: cut from both ⋯ menus.
8. Export "Save as JSON…" and "Save as HTML…" for one note (lib/export.ts:24-30), beside Markdown, PDF and Word. JSON of one note helps a developer only; HTML is what "Publish as a website…" makes. Q5. Call: cut the two rows.
9. Writing tools "Writing sound" (h/writer-tools.tsx:249) and Settings > Sound "While you write" (SV:1166). One setting, two doors; fine in place. Q2. Call: fold, keep the one in Writing tools.
10. Writing tools "Focus on: Whole page / Sentence / Paragraph" (h/writer-tools.tsx:232-235, its own store at :29) and Settings' "Dim all but the current line" (`dim-line` flag, SV:692, :1112). Two switches, two stores, one fade. Q2, Q3. Call: fold into one.
11. Three proofreaders: "Proofread" in the ⋯ menu (captures-view.tsx:885) and again in Writing tools (writer-tools.tsx:155), "Mark mistakes as I write" (:156), the Mac's "Spellcheck" (SV:1086) and the spelling pill (components/turn-into/spell-pill.tsx). Q2, Q5. Call: fold "Proofread" to one place (Writing tools); keep spellcheck.
12. "Set a word aim" (writer-tools.tsx:152) and Settings "Words to write today" (SV:1120). A per-page aim and a daily aim, close enough to blur. Q3. Call: rename so the daily one says "every day".
13. "Make study questions" (Hal AI, h/note-extras.tsx:927) beside "Make a card", "Make a question" and the gem's "A question this answers". Q2, Q5. Call: fold into "Make a card", which already asks the Mac for a question.
14. "Change kind…" with six kinds (Note, Task, Quote, Term, Link, Check back; components/capture-kinds/capture-kind-picker.tsx:41-47), on every row menu (lib/one-or-many.ts:53). The owner: "i see all of them as notes". Q6. Call: rename to plain choices ("A task", "Someone's words", "A word to look up"), and see B15, B16.
15. The "Check back" kind (kind-fields.ts:65-67). A date and a question that come back. Beside it: "Remind me" (items-view.tsx:1717), "Hide until…" (lib/tasks.ts:556) and the "@1y" letter to future you. Four ways to make a note come back later. Q2, Q6. Call: fold into "Remind me", with an optional question.
16. The Link kind's "Status" (To read, Reading now, Done) and "Rating" (kind-fields.ts:56-57). A second reading list and a third rating. Q2. Call: cut both fields; Queue holds "to read".
17. Thought bar "Add a thought…" under every page (h/thought-bar.tsx:20) and "Thoughts on this note" in Details (h/gloss-line.tsx:304), plus the writing room under the title. The same dated thoughts, two doors; a setting turns the bar off (SV:1292). Q2. Call: keep one door, the bar; fold the Details list under it.
18. Margin people panel "In the margin" and "Words to use" (h/marginalia.tsx:99-216), and the "Margin" look with its source block. The owner found the margin said it was for their notes and could not be typed in (13 Dec), and the author shows twice beside "said by" (item 16). Q2, Q7. Call: fold the source block into "said by"; keep "In the margin".
19. "How I got here" (h/came-by.tsx:77) and "Linked from" lineage (h/lineage.tsx:128) on the same page. Both say which notes led here. Q2. Call: fold into one.
20. Details' capture facts: weather then, device, time spent writing, came from app (captures-view.tsx:1229-1240). Kept facts, quiet; the weather row needs the weather fetched for every capture. Q4. Call: cut "weather then" and "caught on (device)".
21. "Hide until…" on notes (lib/tasks.ts:556, in every row menu, section 0 line 14) beside "Remind me" and "Archive". For a note, "Hide until" and "Remind me" end the same way: it shows again on a day. Q3. Call: fold "Hide until" into "Remind me" for notes; keep it for tasks.

## C. Settings

1. "Put the old folders back" / "Move the old folders into Writing" (SV:2071-2078). Undoes a one-time move of folders. The owner's rule: no migrations in development. Q1. Call: cut.
2. "Markdown copies" (SV:1625) beside "Book as a folder" (SV:2784). Both write your notes out as Markdown files; the second keeps the whole book. Q2. Call: fold into "Book as a folder".
3. Layout rows about the frame (SV:800-897): "Dim when you leave", "Highlights Soft/Rich", "Tag look", "Rule under the title", "Pictures on film", "Icons", "Folders", "Contents style", "Coloured icons", "Postcards" and "Postcard border", "Tilt pictures in notes", "Link pictures", "Margin marks", "Progress bars", "Session bubble", "Bubble sits", "Steps aside for the pointer", "Shapes on decks". Each draws the frame another way. Q4, frame rule. Call: cut, keeping the one look the owner likes for each.
4. "Covers" and "Torn edges" (SV:892-893). Tiles torn round the edge "as if pulled from an old book"; the owner called torn edges "trashy" (14 Dec, site) and cut the crumpled paper as "tacky". Q4. Call: cut "Torn edges".
5. "Turn the dial" (SV:752). The same themes as the tiles above it, on a dial. Q2. Call: cut from Settings; keep the dial on the welcome.
6. "Preview on hover" switch on Theme (SV:748-750). How the picker itself behaves. Q5, frame rule. Call: cut; one way (click to wear, hover to preview without keeping).
7. "Dark frame", "How dark", "Grain", "Tabs fade into the bar" (SV:754-767). Four rows on the strip round the page. Q4, frame rule. Call: fold into "Dark frame" on or off.
8. Sound: "Gleam on the bubble" and "Smoke in the bubble" (SV:1199, :1203). Visual effects on the focus bubble, filed under Sound. Q4. Call: cut.
9. Sound: "Session sound" with 12 choices (Braam, Tense loop, Heartbeat…) and "Clock under cinematic sounds" (SV:1181-1191). Q4, Q5. Call: cut to three clocks; cut the cinematic row.
10. "Sound pack", 10 packs (SV:1210, lib/sound.ts:488). Q5. Call: cut to three.
11. Scenery > Celebrations "What plays for each": 13 moments, each choosing the app's drawing, a file or Giphy, with Giphy search words, a Giphy key and favourites (SV:2380-2726; src/main/giphy.ts:23). Confetti stays (owner, 7 Dec). Giphy's pictures are mostly clips the app may not ship (selling rule). Q1, Q4, Q5. Call: cut the per-moment chooser and Giphy; keep "Celebrate milestones" on or off.
12. Scenery "Journal", "Recaps", "Focus", "When there is nothing to do", "Match the hour" (SV:1029-1040). Where paintings show, five switches. Q5. Call: fold into "Scenery" on or off.
13. Window placement: "Dim quick capture" (SV:920) beside "Auto-close quick capture" (SV:917). Two answers to "I clicked away". Q3. Call: fold into one choice: close, dim, or stay.
14. "Side panel in quick capture" (SV:168), "Glance tabs" (SV:933) and "Quick capture tabs" (SV:986). Two tab systems in one small window, both holding Review and a today list. Q2, Q5. Call: fold into one row of tabs.
15. Sidebar "Sidebar side" and "Sidebar style" (SV:952-954), also in the space menu and the book menu (home.tsx:2510, :3695, :3712). A frame setting with three doors. Q5. Call: keep in Settings only.
16. "Page tabs: Plain / Boxed" (SV:945) and "Sidebar style: Inset / Island" (SV:954). Q4, frame rule. Call: cut, pick one each.
17. Keeping it quiet: "Hide from recordings" with four per-window switches (SV:1379-1384) and ⌘K lines for it. Q5. Call: fold into one switch.
18. Two Settings rows named "Style": Appearance's "Soft / Brutal / Paper" and Citations' APA style (SV:770, SV:1138). And "Paper" means five things: a style, a theme, a page pattern ("Paper: plain, dots or grid", SV:828), Review's "Finish" (Satin or Paper) and a PDF page colour. Q3. Call: rename Appearance's to "Drawing style" and Review's finish (see G6).
19. "Name long notes for me" (SV:1078, h/long-names.tsx:112) and its banner "A shorter name… Use this name" between title and writing (h/note-offers.tsx:510-518). The owner called a banner like this "noise after the first time" (item 16). Q8, Q1. Call: cut. Owner leaned.
20. "Time as dots" (SV:1258), "Show the time gone in the Journal" (SV:1478) and Home's "Time gone" (h/home-view.tsx:1048): the time left in the day, week, month and year as bars, also in the menu bar and the day page (h/day-moments.tsx:30). Helps nobody read, write, find or remember. Q4. Call: cut, or keep only the menu bar's.
21. What comes back: "Morning sort", "Daily tidy", "Deciding day", "Close the day", "Habits and goals together", "Back after a while", "Welcome back" (SV:1273-1328). Seven routines for one pile; see F8. Q2, Q5. Call: fold into two (a morning look and an evening close).
22. "Evening at sunset" and "Sunset in" (h/sun-setting.tsx:19) beside "Day ends at" (SV:1311) and "Close the day" time (SV:1273). Three clocks for "evening". Q3. Call: fold into "Close the day".
23. Your book "Reader card": title, start day, milestone stamps, "Randomize" (SV:1565, h/reader-card.tsx:108), also in ⌘K. A badge about yourself. Q4. Call: cut.
24. Tasks: "Focus timer and site blocking" with "Block the big three", "Sites to block", "Only allow some sites", "Work hours", "Browser access" (SV:1469-3003). PRODUCT.md: "a book for what you are learning, not a workspace for what you are doing." Q4. Call: owner's call on direction; if trimmed, cut site blocking and keep the timer.
25. "Your photo" bio field (SV:3093) and "Avatars" (SV:903). A bio for a single-person book. Q1. Call: cut the bio; keep the photo.

## D. Menus, keys and windows (menu bar, tray, Dock, ⌘K, quick capture)

1. File > "New note", "New page" and "New note in a small window", plus ⌘N "New capture" (src/main/app-menu.ts:74-76). Note, page and capture are three app kinds for "write something new". Q6. Call: fold into "New note" and "New note in a small window".
2. Quick capture "Create more" ⌥C (App.tsx:769-795) beside ⌥⌘↵ "Send, and keep quick capture open" (lib/shortcuts.ts:131). Two ways to do one thing. Q2. Call: fold, keep ⌥⌘↵.
3. Quick capture ⋯ toggles that repeat Settings: "Hide buttons", "Vim keys", "Close when you click away", "Show in screen recordings", "Show private titles" (App.tsx:2701-2717). Q5. Call: cut from the ⋯ menu; keep "Keep on top", "Auto-size" and "Word count".
4. Menu bar icon menu: "Import ›", "Book: ›", "Time gone ›", "Goals" and "Marked days" (src/main/index.ts:5843-5900). A tray menu of 17 rows. Q5. Call: cut Import and Time gone; keep counts, recording, collecting and stickies.
5. Keys from anywhere for stickies: ⌃⌥⌘N show, ⌃⌥⌘T tidy, ⌃⌥⌘H fold into pills (src/main/index.ts:7928-7945). Three system-wide keys taken for one feature. Q5. Call: fold tidy and fold into the show key's menu.
6. G U and G + both go to Tasks, Upcoming (lib/shortcuts.ts:80, :86). Q2. Call: cut G +.
7. ⌘L and ⌥⌘4 both make a checklist (lib/shortcuts.ts:176-177); ⌃F and ⌘F both find (:149-150, and ⌃F is Vim's page down). Q2. Call: cut ⌘L and ⌃F as extra names; keep ⌥⌘4 and ⌘F.
8. "Throw quick capture to an edge": ⌃⌥← → ↑ ↓ and ⌃⌘C to the middle (lib/shortcuts.ts:107-121). Five keys to place a window. Q5. Call: cut; dragging and "Where quick capture appears" remain.
9. ⌘K "Gallery wall" and "Gallery wall of this folder" (home.tsx:2841-2842, h/gallery-wall.tsx). Pictures hung on a painted wall; reachable only from ⌘K. Q4, one-row rule. Call: cut.
10. ⌘K "Open the “What” note" ⌥⌘W (lib/what-note.ts). A page titled "What", pinned; Favorites already pins any page. Q2, Q6. Call: cut.
11. ⌘K "Open my playbook" (home.tsx:2727, lib/playbook.ts) and the Season page's playbook (h/season.tsx:122-172). A special note "How I work". Q2, Q6. Call: cut; any page can be a favorite.
12. ⌘K "Everything rated" (home.tsx:2716). Goes with "Rate it". Q5. Call: cut with B1.
13. ⌘K "Your reader card" and "Try a celebration" (home.tsx:2731, :2850). One-row doors to decoration. Q4, Q5. Call: cut with C23 and C11.
14. Dock menu "Show sticky notes" and the tray's sticky lines, beside ⌃⌥⌘N and ⌘K (IDX:5677). Q5. Call: keep the Dock and the key, cut the ⌘K pair.
15. The sound toggle in the tab row (home.tsx:3866, `SoundToggle`), beside Settings and ⌘K "Turn sounds on/off". A frame button on every page. Q5. Call: cut.

## E. Sidebar, tabs and lists

1. The sidebar's empty-space menu (home.tsx:2499-2530, 20 lines) and the book menu (home.tsx:3655-3732, 13 lines) carry the same rows: New book, Rename, Customize sidebar, Sidebar side, style, Import ›, Tidy stickies, Keyboard shortcuts, Show the welcome again, sandbox, Settings. Q5. Call: fold; book things in the book menu, sidebar things in the space menu, each once.
2. Journal's "Week", "Month", "Year" sidebar sub-rows (h/places.tsx:105-109) beside every period page's own Day, Week, Month, Year switch (h/periods-view.tsx:60), plus G K and G M. Q2. Call: cut the sub-rows.
3. Three ways to show places: sidebar rows, the ribbon (home.tsx:2534) and top tabs (home.tsx:2553, h/place-homes.tsx:76), with "Move to ribbon / sidebar / top" on every place row. Q2, Q5. Call: fold into rows and one other; the owner's item 35 already questions two sidebars.
4. "Start a list ›" on Gems' row, with eight ready-made lists (Scents, Searches I would not admit to…, home.tsx:458-460) and ⌘K "Start a list: name". Seed content behind a menu row. Q4, Q5. Call: cut the ready-made eight; "New page" does it.
5. Display "Sections as: Islands / One list" (h/display.tsx:757). How a list is drawn, beside "View as" with four views. Q5, frame rule. Call: cut, pick one.
6. "Pair two at random" on Gems (h/items-view.tsx:853). Two gems side by side to find a link. Fits the "too many things" person, but it is a toolbar button for a rare game; ⌥⌘J "A random note" exists. Q2. Call: fold into ⌥⌘J's walk.
7. Containers with different names: folders, Gems groups, Books "collections" (h/reading/all-tab.tsx:75), Review "study sets" (deck-shelf.tsx:171), projects. A collection and a folder are the same idea to a person. Q6. Call: fold Books' collections and study sets into folders or tags.

## F. Inbox, Home, Feed, Queue, search and recent

1. Inbox "Graph" (h/captures-view.tsx:671-676, h/inbox-graph.tsx) beside the Map (G X). A second map, of captures only. Q2. Call: fold into the Map as a filter.
2. "Resolve" beside "Archive" (lib/capture-links.tsx:81, lib/one-or-many.ts:43) and the Deciding keys' "Leave it open" (lib/shortcuts.ts:335). Three ways to say "done with it, keep it". Q3. Call: fold Resolve into Archive, or rename one.
3. Inbox exits "Save as a gem", "Move to Writing", "Start an open question" (lib/capture-links.tsx:76-86). The person must learn capture, gem and page to sort a note. Q6. Call: rename to plain outcomes ("Keep it to see again", "Write it out"); the owner's "i see all of them as notes".
4. "Mark it done" beside "Resolve" on the Inbox bar (h/captures-view.tsx:687, :696). One is for a task, one for a note, side by side with the same tick. Q3. Call: rename "Resolve" (with F2).
5. Feed "Less of this" in the reaction row and the × "Show less like this" that opens a menu holding the same "Less of this" (h/feed-view.tsx:197, :826). Q2. Call: keep the ×; cut the reaction.
6. Feed's "Reading" tab: your pages as a reading list with Unread, Saved, History (h/feed-reading.tsx:22-62), beside Queue and Books. Q2. Call: fold into Queue.
7. Feed "Share to Twitter" and "Save as image…" (h/feed-view.tsx:725-726), the digest's "Copy page", "Save page…", "Share…", and the note's "Share as picture…". Q5. Call: fold into one "Share as picture…".
8. Ways to go through the pile: "Tidy recent captures", "Decide what to keep", "Sort out the Inbox", "Brain dump to tasks" (h/sort-out.tsx:33-433), "Morning sort", "Daily tidy", "Read through" in sort mode (h/read-through.tsx:1117), Gems' "Go through them one at a time" (h/kept-groups.tsx:969), "N to sort" (h/items-view.tsx:884) and "Let go" monthly (h/let-go.tsx). Ten rituals; a newcomer cannot tell them apart. Q2, Q3. Call: fold into two: a quick sort and a weekly decide.
9. Recent surfaces: the Recent page (h/recent-view.tsx), the sidebar's Recent group, "All history" ⌥⌘Y (h/recent-panel.tsx:207), Back's hold menu, and Details' "Recent" island (h/recent-island.tsx:56). Four lists of "opened lately". Q2. Call: fold "All history" into the Recent page; cut the Details island.
10. Feed vs Home: Home's "Coming back", "Picked for today", hint card and "A note from you" (h/home-view.tsx:578-1199); the Feed's "the day's own things". Both are "what comes back today". Q2. Call: owner's call; fold one into the other's tab (unsure).
11. Feed's "Liked" tab chart "likes each week" and "What you keep liking" (h/feed-liked.tsx:151-298). A chart about your likes. Q4. Call: cut the chart; keep the list.
12. Hint card's up/down "show it more / less" (components/hint-card.tsx:372, ⌃⇧↑ ⌃⇧↓) and the Feed's "Like" / "Less of this", and "Comes back: Now and then / Often" in Details. Three dials for one rate. Q2. Call: fold into the note's "Comes back".

## G. Review and study

1. "Why is it so? Because…" under the answer on every card without one (h/review-view.tsx:1427-1437). A chore at every review; the gem already has "Behind the answer" (items-view.tsx:1527). Q1, Q2. Call: cut the field.
2. "How much did you remember" self-score after a session (h/recall-score.tsx:17, shown at review-view.tsx:1291). Your grades already say this. Q1, Q2. Call: cut.
3. Tag "Manage" tab: typed answer "Usual / Exact", "New cards a day", "How much to remember" (h/tags-view.tsx:330-361) and the same three in "Deck settings…" (h/deck-shelf.tsx:747-829). Decks are tags, so it is one setting in two places. Q2. Call: fold into Deck settings.
4. "Practise" means three things: Review's "Practise" rounds (h/review-view.tsx:1084), "Practising a tag" (lib/shortcuts.ts:287), and Practices, a timed routine (h/practices-view.tsx:13-16, h/practise-it.tsx). Q3. Call: rename Practices ("Study time") or Review's rounds ("Extra rounds").
5. "Study this" on a gem makes a task "Study …" on a day (h/kept-panel.tsx:113), beside "Test me on this" which makes a card, and "Study it as a card" on a term. Q3. Call: rename to "Plan to study it".
6. Review "Finish: Satin / Paper" in Settings (SV:1395) and again on Review's toolbar (h/review-toolbar.tsx:24). The material cards are drawn in. Q4, frame rule. Call: cut; pick one.
7. "Show decks as" shelf or list (h/deck-shelf.tsx:203). Frame. Q5. Call: cut, pick one.
8. "Save as a study set…" (h/deck-shelf.tsx:171) beside a tag's "Exam date…" (h/tags-view.tsx:16). Both are "what I study for an exam". Q2. Call: fold into the tag's exam date.
9. "Learn the app deck": cards about Haligtree put into your Review (h/study.tsx:461). App help mixed into your own study. Q6. Call: cut; the tour and Powers page teach the app.

## H. Reading (Books, PDF, EPUB, web)

1. PDF "Laser pointer" (pdf/pdf-reader.tsx:1337, toolbar button :1405, pdf/laser.tsx, key L). For presenting, in a reader you use alone. Q4, Q5. Call: cut, or keep only in the View menu.
2. #book tag fields: "Author", "Status: Want to read, Reading, Finished, Dropped", "Finished", "Rating", "Takeaway" (kind-fields.ts:79-83). A second book list beside the Books page's "Want to Read" and "Finished" shelves and Sources' works. Q2, Q6. Call: fold into Books, so a book without a file sits on the same shelf (unsure: a paper book has no other home today).
3. Books "Reading stats" (h/reading-stats.tsx:36-58), Review's "Study stats", focus stats, the Stats page's three tabs, "More stats" and "Writing stats" (h/stats-view.tsx, h/more-stats.tsx, h/writing-stats.tsx). Seven places for figures. Q2. Call: fold into the Stats page with one tab per area.
4. PDF View menu "Thumbnails: Only this page in colour" and "Page strip in Details" (pdf/pdf-reader.tsx:1276-1303). How the strip is drawn. Q5, frame rule. Call: cut, pick one.
5. Book card's "Reader card" badge on the shelf (h/reader-card.tsx:108). Q4. Call: cut with C23.

## I. Time: Journal pages, Tasks, Goals, Focus, Calendar

1. Week page fields: "Summary", "People", "Theme", "Projects", "Wins", "What failed", "What I learned", "Next time", "Intentions for next week" (h/periods-view.tsx:485-503), plus Close the week's "What went well" (writes Summary) and "The one thing for next week" (writes next week's Theme) (h/close-week.tsx:182-231), plus the digest's "Your one thing for next week?" (h/wrap-story.tsx:620). "Wins" and "What went well" ask one question into two fields; three places ask for next week's one thing. Q1, Q2. Call: fold to one "went well" and one "next week", kept in one place.
2. Year page "The year in forty questions" (h/periods-view.tsx:699). Forty fields. Q1. Call: cut to the four "Looking back" questions above it.
3. Month page "Focus", "Season of life", "Intentions for next month" (periods-view.tsx:610-615) and Season close "What mattered most this season" (h/season.tsx:129). Q1, Q2. Call: fold.
4. Day page "Today by the hour" timeline (h/day-timeline.tsx:49) and the day log's "The day, hour by hour" (h/day-log.tsx:24). Q2. Call: fold into one.
5. Week page "In black and white" (periods-view.tsx:298). The week drawn in black and white. Q4. Call: cut.
6. Task prioritising, five ways: priority 1 to 4, "One big thing" / "Do this first today" (h/tasks-view.tsx:244), "Top tasks" (SV:1270), "1-3-5" grouping (:2340) and the Eisenhower matrix (h/matrix-view.tsx, G Q). PRODUCT.md sets the app against planners. Q2. Call: owner's call; fold to priority and one "first today".
7. "Fresh start: every open task into Maybe" (h/tasks-view.tsx:2375) beside Settings' "Start fresh…" which archives almost everything (h/start-fresh.tsx:75). Same words, different results. Q3. Call: rename the task one ("Move every open task to Maybe").
8. Stuck-task answers "Let it go" and "Drop it" (h/tasks-view.tsx:786, :808): both move the task to the Bin, in two different asks. Q3. Call: rename both to "Move to the Bin".
9. "Waiting on…" (a person) and "Blocked by…" (a task or words) on a task's page (h/tasks-view.tsx:870, :3715). With words allowed, "blocked by Sam" and "waiting on Sam" are the same. Q3. Call: fold into "Blocked by", a person allowed.
10. Task page "What surprised you?" while a session runs (h/tasks-view.tsx:3573) and the session's end screen "How did it go?" (h/focus-pill.tsx). Two recaps for one session. Q1, Q2. Call: cut the task-page field.
11. Goal endings: "Made it", "Missed", "Give it up", "Put on ice", "Make it someday" (h/goals-view.tsx:582-590). "Put on ice" and "Make it someday" both park a goal with no countdown. Q3. Call: fold "Put on ice" into "Someday".
12. Goals on screen, five doors: "On screen" per goal, "On your desk" (SV:1225), "Goals on Home" with "How many" and chosen rows (SV:1247-1252), Home's goals island menu (7 rows), ⌘K's goal lines (home.tsx:2653-2682) and the tray's Goals. Q5. Call: fold into the goal's own "On screen" and one Home switch.
13. Focus pill rotating break lines ("Stretch a little", "Unclench your jaw"…, h/focus-pill.tsx:298). Small and kind, but text that changes while you rest. Q4. Call: cut to one line (unsure: harmless).
14. Focus "Snap what you are holding" and "Add a screenshot" in the session log (h/focus-pill.tsx:1256-1317). A camera in a timer. Q4. Call: cut "Snap what you are holding".
15. Focus stats "Sites it kept you off" (h/focus-stats.tsx:394) and the digest's "Sites kept off" receipt. Goes with site blocking (C24). Q4. Call: cut with it.
16. Hal AI's mood line on Milestones (h/milestones.tsx:370) and a day's mood read from the Journal (h/mood.tsx:7). The app guessing your mood. Q8. Call: cut the milestones line; owner's call on the day mood.

## J. Onboarding and help

1. Tour (h/tour.tsx:21-25, five stops), "Getting started" shelf (h/getting-started.tsx:30-121), the Powers page's "N of N tried" (h/powers-view.tsx:150) and page hints (h/page-hint.tsx). Two checklists and a tour teach the same first steps. Q2. Call: fold the tour into Getting started; keep Powers as the reference.
2. Easter eggs: "42", "Follow the white rabbit", "Indecisive. Respect.", Konami cuneiform, Ink line on an empty Review (welcome-eggs.ts, ink-line.tsx). Hidden, cost nothing to a reader. Q4. Call: cut only if the code weight matters (unsure).
3. Sandbox "Freshen" (h/sandbox.tsx:312) beside "Reset the sandbox". Q3. Call: fold into "Reset the sandbox".
4. "Show the welcome again" in the app menu, sidebar menu, book menu, Settings and ⌘K (app-menu.ts:56, home.tsx:2526, :3726, SV:2355, home.tsx:2728). Five doors to a two-minute film. Q5. Call: keep Settings > Help and the app menu.

## Not sure (worth the owner's look, not ranked)

- "Other apps", the read-only MCP server (SV:1609, src/main/mcp-server.ts). PRODUCT.md lists "MCP for outside AI" as undecided, yet it is built and in Settings. Keep or cut is the owner's call.
- Giphy in Celebrations (C11): whether Giphy's pictures can ship in a sold app is not settled here; the selling rule says no fair-use images.
- Feed vs Home (F10) and the Eisenhower matrix and site blocking (I6, C24): large, and they are direction calls, not fat.
- #book fields (H2): a paper book has no other home if they go.
- Map's 13 look and layout knobs (h/map-panel.tsx:57-104) and "Replay how the map grew" (h/map-view.tsx:190): Obsidian has the same knobs, so they may be parity, not fat.
- ⌘1 to ⌘8 "the first to the eighth" kind (lib/shortcuts.ts:138) while quick capture has six kinds (capture-kind-picker.tsx:41-47): a stale label, not a cut.
