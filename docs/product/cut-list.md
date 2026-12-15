# Haligtree: what to cut, each one defended (second pass, 15 Dec)

Nothing here is removed until the owner says yes. The owner asked on 7 Dec to "dig for these features and options that
can be removed as fat list them out for me when the time comes and defend the cut", and on 15 Dec to "dig deeper".
The first pass (131 candidates, without evidence) is kept beside this file as cut-list-first-pass.md.

This pass opened the code for every candidate and wrote, for each: every place a person meets it, the lines of code
that go with it, the tests that name it, what the person loses and what already does the job, and the case for the
cut, naming which of the owner's eight questions it fails (playbook/reference/cut-the-fat.md).

## The count

- First pass: 131 candidates.
  - Still a cut, fold or rename after reading the code: 107 (81.7%).
  - Dropped, because the code or the owner's own asks showed they earn their place: 20 (15.3%).
  - Left to the owner, a direction call: 4 (3.1%).
- New candidates the first pass missed: 23 (2 in the editor and notes, 18 in Settings and menus, 3 in lists and time).
- So the list the owner rules on now: 107 + 23 = 130 cuts, folds or renames, plus the 4 calls.
- Code the cuts and folds would remove: about 10,300 lines (editor and notes about 4,450; Settings and menus about
  3,450; lists, study, reading and time 2,406, every one of those counted exactly). With site blocking (the owner's
  call): about 11,500.

## The biggest, by lines

- The fixed editor toolbar: about 3,030 lines. 8 folders in components/tiptap-ui/ (2,990 lines, checked) are used only
  by it, and every editor turns it off, so no one ever sees it. The 5 folders beside them serve the selection bar and stay.
- "Reader card": 539. "Sort out the Inbox" and "Let go": 244. Painted pictures and "Where it tears": about 385.
  Inbox "Graph": 231. Feed's "Reading" tab: 229. "Snap what you are holding": 219. "Page previews": 300.

## What the first pass got wrong (dropped or corrected)

- "Make it a card" in Writing help is not dead: the right-click "Make a card" runs on it with Apple Intelligence.
- The eleven table rows in "/" are the only way to change a table from the keys.
- "Sidebar style" in the sidebar's menu, "Progress bars", the cinematic session sounds, "Put on ice", "In black and
  white" and collections are things the owner asked for or uses, so they stay.
- "Mark it done" never sits beside "Resolve"; "Today by the hour" and "The day, hour by hour" never show on one page;
  the hint card's arrows save a hint as a gem, they are not a rating.

## Part A: inside the editor, a note's page, onboarding and help


Read only. Paths are under `src/renderer/src/` unless they start `src/main/`, `qa/` or `test/`; `h/` = `components/haligtree/`.
"Standing" means a probe in qa/standing.txt; "unit" means test/. Line counts are from `wc -l` or the ranges opened; where a
count is "about", the range was read but not counted line by line.

Four corrections to the first list come first, because they change verdicts:
- A1 "Make it a card" is not dead code. Its `HELPS` row (h/writing-help.tsx:43) and its prompt (src/main/write.ts:183-190)
  are the engine behind the right-click "Make a card" on a Mac with Apple Intelligence (components/turn-into/clicked.tsx:447
  calls `helpWith("card", …)`). Only its menu row is hidden. Dropped.
- A8 the eleven table rows in `/` are the only way to change a table from the keys (the comment at
  components/slash/slash-items.tsx:560-563 says so). Folding them away breaks the power user on keys. Dropped.
- A11 is two rows, not three: "Delete" never shows beside the two stored-file rows (`!stored`,
  components/turn-into/block-menu.tsx:1166).
- B20 the weather is kept only when its setting is on (src/main/captures.ts:65), and shows only when there is a value
  (h/captures-view.tsx:1233). Dropped.

## A. Inside the editor

### Writing help's four rewording rows: "Shorter", "Friendlier", "Plainer", "In my words"  (A2)
- Where: the selection bar's "Writing help" (⌃⌘W) on picked words, under its "Reword" island (h/writing-help.tsx:342); the
  right-click "Writing help ›" on picked words (components/turn-into/clicked.tsx:458). Mac with Apple Intelligence only.
- Cost to keep: about 30 lines: h/writing-help.tsx:39-42; src/main/write.ts:58-61 (the four prompts), :66-77 (`ownWriting`,
  read only for "In my words"), :197-214 (the second ask and the "could not make it shorter" refusals). Tests: none in the
  standing set or unit tests.
- Lost if cut / what does it instead: a quick machine rewrite of your own sentence. Nothing in the app replaces it, by
  design. "Fix it" (spelling and slips, your words kept) stays.
- Defence (Q5, and the product's own promise): PRODUCT.md says AI "never writes the person's notes", and these four rows
  do exactly that, "In my words" even imitating the person's voice from their other notes. They make the menu eight rows
  for a job the app says it does not do.
- Verdict: Cut the four. Keep "Fix it".

### Writing help in the PDF and web readers  (A3)
- Where: right-click on picked words in a reader, "Writing help ›" with two rows, "Ask me about this" and "Pull the quote"
  (components/pdf/read-bar.tsx:289-310). The same menu already has "Keep as a gem" (read-bar.tsx:232, :359) and "Make a
  card" (:242).
- Cost to keep: about 22 lines in read-bar.tsx:289-310. Tests: none.
- Lost if cut / what does it instead: the Mac picking the best line for you. "Keep as a gem" on the words you picked does
  the keeping; picking the line yourself is the reading.
- Defence (Q3, Q5): a submenu named for writing, on words you did not write, holding two rows. "Pull the quote" and "Keep
  as a gem" end in the same gem.
- Verdict: Fold. Drop the submenu; "Ask me about this" becomes a plain row in the menu; "Pull the quote" goes.

### Selection bar "Card" (share as a quote card)  (A4, A5)
- Where: the selection bar on picked words (h/selection-actions.tsx:76-85); hideable in the bar's own settings as "Card"
  (h/bar-choice.tsx:39). The note's ⋯ › Share › "Share as picture…" makes the same card (lib/share-card.tsx:876-881, used
  by capture-list.tsx:32 and items-view.tsx:109). "Copy as picture" is a different job (the whole block's shape, only on
  code, tables and lined-up numbers, h/selection-actions.tsx:163-198) and stays.
- Cost to keep: about 12 lines (selection-actions.tsx:76-85, bar-choice.tsx:39, lib/bar-hidden.ts:18). Tests: none.
- Lost if cut / what does it instead: one click from picked words to a card. "Share as picture…" in the note's ⋯ makes
  the card of the whole quote.
- Defence (Q3, Q5): everywhere else "card" means a study card in Review; a bar button called "Card" that makes a picture
  to post misleads, and it sits on every selection.
- Verdict: Cut the bar button; keep "Share as picture…" in the ⋯ menu.

### Slash: five rows for columns  (A6)
- Where: `/` › Layout: "Text in two columns", "Text in three columns" (components/slash/slash-items.tsx:301-310), "Two
  columns", "Three columns", "Cards in a row" (:328-344). The row's grip already turns cards on and off
  (components/turn-into/block-menu.tsx:875-882).
- Cost to keep: about 15 lines of rows plus 5 preview entries (components/slash/slash-peek.tsx:82-83, :103-104). Tests:
  qa/slash-every.mjs, qa/together-actions.mjs (standing); test/slash-rank.test.ts (unit). Each would need its row names
  changed.
- Lost if cut / what does it instead: nothing; the blocks stay. One "Columns" row, then 2 or 3 and "Cards" on the grip.
- Defence (Q3, Q5): the owner asked "what exactly is the difference here" (7 Dec, 15e). Two of the five ("Text in … columns")
  are a different block (one flow of words) with nearly the same name.
- Verdict: Fold into "Columns" (side by side) and "Newsletter columns" (one flow). Owner leaned (15e).

### Slash: "Align left / centre / right", "Justify"  (A7)
- Where: `/` › Layout on a paragraph or heading (slash-items.tsx:198-207); the same four are in the bar's Aa menu
  (h/sub-menu.tsx:168).
- Cost to keep: 10 lines, plus 4 preview entries. Tests: slash-every walks every row.
- Lost if cut: finding "align" by typing.
- Defence: the code says the owner asked for these by name on 29 Nov ("text align?", slash-items.tsx:198). Rows show only
  where they work, and only when searched for.
- Verdict: Keep (dropped). The owner asked for them.

### "Caption banner"  (A9)
- Where: `/` › Layout (slash-items.tsx:417-426), drawn by page-looks.css:226-233: the hand font, bold, 1.6 times as big,
  centred. The Aa "Display" hand is a different font (Instrument Serif, extensions/hand.ts:11), not centred.
- Cost to keep: 46 lines in extensions/banner.ts (it also carries the sticker look), 8 lines of CSS. Tests: week-walk.
- Lost if cut: the journal-page heading the owner asked for (item 251, commit 617acaf7f's batch).
- Defence (Q3): it is not a copy of "Display"; the trouble is the name. "Caption" already means the line under a picture
  (extensions/caption.ts), so "Caption banner" reads as a picture thing.
- Verdict: Rename to "Banner line". Not cut.

### Three names for one live line  (A10)
- Where: "Embed a note" (`/`, extensions/note-embed.ts:20), "Copy and sync" (grip, block-menu.tsx:1096-1099), "Show the line
  here" (right-click on a link, clicked.tsx:283); the result says "Synced from" (components/note-link/note-embed-view.tsx:200).
- Cost to keep: nothing in lines; the cost is three words to learn. Tests: editor-walk, together-actions.
- Defence (Q3): one thing, four words for it.
- Verdict: Rename all to "Synced" words: "Sync a note here", "Copy as synced", "Sync this line here".

### Stored picture: "Remove from note" and "Remove and move to the Bin"  (A11)
- Where: the grip menu's red foot on a stored picture or file (block-menu.tsx:1151-1165).
- Cost to keep: 7 lines. Tests: none.
- Lost if cut: binning the file in one step. Files › "Unused pictures and files" (Settings, SV:1615) finds and bins it later.
- Defence (Q3): two red rows that differ only in where the file ends up. The 12 Dec rebuild kept both on purpose, so this is
  weak.
- Verdict: Fold into "Remove from note" with Undo; the file stays in Files. Owner's call, low value.

### Picture effects: "Painted" and "Where it tears"  (A12)
- Where: grip menu (block-menu.tsx:960-994) and the picture's own bar (components/image/image-menu.tsx:250-262).
- Cost to keep: about 385 lines: lib/painted.ts (311, used only by image-menu.tsx:373), image-menu.tsx:250-262 and
  :362-385, block-menu.tsx:960-994, the `painted`/`paintedOn`/`tear` attributes (haligtree-editor.tsx:1608). Tests: none
  drive them.
- Lost if cut: a painted copy of a photo with a torn edge. Nothing else does it.
- Defence (Q4): decoration laid over the person's own picture; the torn edge is the look the owner called "trashy" on the
  site (14 Dec), and its batch-mates "book furniture" and "Subject and date" were removed for the same reason.
- Verdict: Cut both. Keep "Cut out the subject", "Black and white", the caption rows.

### Per-picture "Black and white" beside the note's "Pictures' palette"  (A13, folded into B6)
- See "Pictures' palette" under B. One switch on one picture is the plainer of the two; keep it, cut the per-note palette.
- Verdict: Keep the picture's own switch.

### "N captures" on a multi-line selection  (A14)
- Where: the selection bar, in the "Look up" slot when more than one line is picked (h/selection-actions.tsx:241-275; it
  shares the hide switch with "Look up", lib/bar-hidden.ts:15). "Task" / "N tasks" sits beside it (:295).
- Cost to keep: about 15 lines plus lib/line-captures.ts. Tests: none.
- Lost if cut / what does it instead: splitting a dump into one capture per line in one press. "Keep as… › Capture" keeps
  it as one.
- Defence (Q5): a rare dump-mode button on every multi-line selection, wearing another button's place.
- Verdict: Fold into "Keep as…" as "Each line a capture".

### Right-click "Make a question" beside "Make a card"  (A15)
- Where: right-click on picked words (clicked.tsx:440-456). "Make a card" writes `words ::` or asks the Mac for a question
  (:441-452); "Make a question" drafts one question to keep or drop beside the note (h/note-questions.tsx:101-111). Both end
  as a Review card. The app also has open "Questions" (G H), a different thing.
- Cost to keep: about 13 lines. Tests: none.
- Lost if cut: a draft to look at before keeping. "Make a card" on a Mac with Apple Intelligence already shows its
  question to keep with ↵.
- Defence (Q3, Q6): two rows that end in the same card, and the word "question" means another kind elsewhere.
- Verdict: Fold into "Make a card".

### Code block "Name this file" and the JSON "Tree" view  (A16)
- Where: components/code/code-block-node-view.ts:60-121, json-tree.tsx (359 lines).
- Defence: the owner writes code in notes (Vim on; the 12 Dec code-comment and line-wrap asks), so these serve them.
  Neither shows unless pointed at.
- Verdict: Keep (dropped).

### The fixed editor toolbar  (A17)
- Where: nowhere today. It is drawn whenever a host leaves out `toolbar` (h/haligtree-editor.tsx:2756-2763, contents
  :2495-2527). Every host that is not a preview passes it (checked: the 20 hosts without the prop are all `kind="preview"`
  or pass `notePowers`).
- Cost to keep: about 3,030 lines: the 40 lines above plus eight template folders used only by it,
  components/tiptap-ui/heading-dropdown-menu (260), list-dropdown-menu (346), blockquote-button (397), code-block-button
  (407), text-align-dropdown-menu (244), heading-button (474), list-button (479), text-align-button (383). Grep finds no
  import of any of them outside the toolbar and each other. Tests: none.
- Lost if cut: nothing visible. It is a trap: a new editor that forgets the prop shows a stock toolbar (item 338).
- Defence: dead code that can come back to life by mistake, and the biggest single weight in this share.
- Verdict: Cut, so a missing prop means no bar.

## B. A note's page

### "Rate it"  (B1)
- Where: the note bar's gauge on gems and sourced notes (h/note-extras.tsx:884, h/rate-it.tsx); ⌘K "Everything rated"
  (home.tsx:2720) and its page (h/rated-view.tsx, home.tsx:669-670, :1193-1196).
- Cost to keep: about 171 lines: rate-it.tsx 66, rated-view.tsx 57, src/main/ratings.ts 38, home.tsx about 8, plus the
  week-walk chapter (qa/week-walk.mjs:233-250, standing). The `ratings` table holds the person's data: leave it, drop the UI.
- Lost if cut / what does it instead: a 1 to 7 sort of what moved you. Three other ratings exist: the Link kind's 1 to 5
  (components/capture-kinds/kind-fields.ts:58), #book's (:82) and the Books page.
- Defence (Q1, Q2): the owner: "why the fuck do i have an option to rate my own notes" (12 Dec) and "dont think these
  features as adding meaningful" (7 Dec 15a). A fourth rating scale on every gem.
- Verdict: Cut. Owner leaned.

### "Read" on the note bar  (B2)
- Where: note-extras.tsx:885-887 (bar), :803 (⋯ › Read › "Read"); the same read-through opens from the kept panel with ⇧⌘R
  (h/kept-panel.tsx:125).
- Cost to keep: about 5 lines; read-through.tsx (1,152) stays for ⇧⌘R. Tests: none on the bar button.
- Lost if cut: one click into reading mode from any note.
- Defence (Q2): "if i want a quiet/zen read i can just collapse the sidebars" (7 Dec). ⇧⌘B and the Quiet room do it.
- Verdict: Cut the bar button; keep "Read it to me" and ⇧⌘R.

### "Why I kept this"  (B3)
- Where: under a gem's page (h/items-view.tsx:1370, h/kept-why.tsx); shown in the Feed (h/feed-view.tsx:854).
- Cost to keep: about 66 lines: kept-why.tsx 48, the `kept-why` handler (src/main/periods.ts:185), lib/haligtree.ts:721-722,
  src/main/feed.ts:61, feed-view.tsx:854. Tests: none.
- Lost if cut / what does it instead: a one-line reason. The writing under the title ("What you make of it") and "Thoughts
  on this note" hold the same; the Feed can show the first line written under the title.
- Defence (Q1, Q2): the owner's own example of fat: "what does 'why i kept this' actually add besides 'another thing ill
  have to do'" (7 Dec). Keep existing lines as the note's first thought.
- Verdict: Cut.

### Focus mode ⇧⌘F  (B4)
- Where: both windows (lib/shortcuts.ts:69; App.tsx:615 quick capture, home.tsx:1339 main); its painting
  (h/scenery.tsx:733-746) and Settings › Scenery › "Focus" (h/settings-view.tsx:1033).
- Cost to keep: about 60 lines: h/ui.tsx:3071-3101, assets/main.css:2036-2045, scenery.tsx:733-746, a Settings row, a
  shortcut row. Tests: none.
- Lost if cut / what does it instead: hiding the frame in quick capture. In the main window ⇧⌘B hides every sidebar and
  the Quiet room ⇧⌘↵ gives the page alone.
- Defence (Q2): the third and fourth way to a quiet page; the owner collapses sidebars for that.
- Verdict: Cut, with its Scenery row.

### The ⋯ "Look ›" foot pair: "Links and mentions in a band" / "on full paper"  (B5)
- Where: note-extras.tsx:813-816 and ⌘K (lib/notes.ts:347-348); it sets the whole app (`noteFoot`, lib/haligtree.ts:1114).
- Cost to keep: about 8 lines plus the `[data-foot-look=full]` styles. Tests: none found.
- Lost if cut: paper running to the foot of short notes.
- Defence (frame rule, Q3): the owner called the pair "confusingly named" (15b); renamed 10 Dec, it is still a setting about
  the frame, in one note's menu. The contents rows next to it ("Contents always open / when pointed at") were placed there
  at the owner's word (9 Dec, note-extras.tsx:817-818), so they stay.
- Verdict: Cut the foot pair; keep "in a band".

### "Pictures' palette" per note: "As taken", "Sepia", "Two inks", "Black and white"  (B6, with A13)
- Where: ⋯ › Look › "Pictures' palette" (h/page-looks.tsx:24-31, :70-76; CSS h/page-looks.css:145-158).
- Cost to keep: about 45 lines plus the two-inks SVG filter. Tests: together-looks walks the Look menu.
- Lost if cut: every picture in one note toned alike. The per-picture "Black and white" stays.
- Defence (Q4): one of the five "commonplace-book page looks" built in one go (commit 617acaf7f: 248, 249, 255, 256, 257).
  The owner already threw out two of the five as "tacky" (Subject and date) and "ugly" (Book furniture).
- Verdict: Cut.

### "Collect what I copy into this note" in ⋯  (B7)
- Where: note-extras.tsx:928-931, and quick capture's ⋯; also ⌃⌥⌘C, the menu bar and ⌘K.
- Cost to keep: 4 lines here. Tests: box-shot-copy (standing) uses the key, not this row.
- Lost if cut: starting collection aimed at this note from its menu. ⌃⌥⌘C collects into the note in front.
- Defence (Q5): a rare row in an already thick ⋯ menu, with three other doors.
- Verdict: Cut from both ⋯ menus.

### Export "Save as JSON…" and "Save as HTML…"  (B8)
- Where: ⋯ › Share › Export (lib/export.ts:28-29, :104-108).
- Cost to keep: about 6 lines. Tests: none for one note.
- Lost if cut: a developer's dump of one note; "Publish as a website…" makes HTML.
- Defence (Q5): five formats for one note; the person needs Markdown, PDF and Word.
- Verdict: Cut the two rows.

### "Writing sound" in Writing tools and Settings › Sound "While you write"  (B9)
- Where: h/writer-tools.tsx:248 (`WritingSound`), h/settings-view.tsx:1167.
- Cost to keep: 1 to 5 lines. Defence (Q2): one switch, two doors; both are where you would look. Weak.
- Verdict: Keep (dropped). A setting shown where it acts and in Settings is the app's own pattern.

### "Focus on: Sentence / Paragraph" beside Settings' "Dim all but the current line"  (B10)
- Where: the Quiet room's Tools (writer-tools.tsx:229-235, its own store `writing-focus` :25-40) and Settings
  (settings-view.tsx:693, :1113-1116, `dim-line`).
- Cost to keep: about 25 lines and a second stored flag. Tests: none.
- Lost if cut: dimming by sentence. Paragraph dimming stays in one place.
- Defence (Q2, Q3): two switches, two stores, one fade; a person cannot tell why turning one on leaves the other off.
- Verdict: Fold into one "Dim all but…" with Line / Sentence / Paragraph, one store.

### "Proofread" in ⋯ and in Writing tools  (B11)
- Where: h/captures-view.tsx:883 (⋯ › Edit), writer-tools.tsx:155 and :240 (Tools). "Mark mistakes as I write" beside it;
  Settings' three spellcheck switches (settings-view.tsx:1087-1093).
- Cost to keep: 1 line. Defence (Q5): two doors on one page. Weak but free.
- Verdict: Fold to Writing tools.

### "Set a word aim" vs Settings' "Words to write today"  (B12)
- Where: writer-tools.tsx:152; settings-view.tsx:1121.
- Defence (Q3): a page aim and a daily aim with near names.
- Verdict: Rename the Settings one "Words to write each day".

### "Make study questions" beside "Make a card"  (B13)
- Where: ⋯ › Edit (note-extras.tsx:926-927), ⌘K (lib/notes.ts:381-382), and offered unasked on a long note
  ("Make study questions from this?", h/note-offers.tsx:574).
- Cost to keep: about 6 lines of doors; the drafts list (h/note-questions.tsx, 228) is shared with A15.
- Lost if cut: three to five drafts at once from a whole note.
- Defence (Q2): this is "Make a card" for a whole note; it is the bulk version, not a second idea. The unasked offer is the
  real fat.
- Verdict: Rename to "Make cards from this note"; cut the unasked offer.

### "Change kind…" and its six kinds  (B14)
- Where: every row menu (lib/one-or-many.ts) and Details (captures-view.tsx:1177); kinds at
  components/capture-kinds/capture-kind-picker.tsx:41-47.
- Defence (Q6): "i see all of them as notes". The words are the app's: Quote, Term, Check back.
- Verdict: Rename the choices to plain jobs: "A task", "Someone's words", "A word to look up", "A link", "Ask me again on a
  day", with "Note" first.

### The "Check back" kind  (B15)
- Where: kind picker (capture-kind-picker.tsx:46), its fields (kind-fields.ts:63-68), its page part (h/kind-back.tsx, 117).
  Beside it: "Remind me" (h/items-view.tsx:1717), "Hide until…" (lib/tasks.ts:556), `@1y` letters.
- Cost to keep: about 170 lines: kind-back.tsx 117 and 71 mentions in 16 files (feed, captures, insight-checks, import,
  properties). Tests: keep-walk, search-kinds (standing); insight-checks, properties (unit).
- Lost if cut: a question that comes back on a day with a place for the answer. Existing check-backs are the person's data
  and must be carried into "Remind me" with their question.
- Defence (Q2, Q6): a fourth way to make a note come back later, taught as a kind.
- Verdict: Fold into "Remind me", with an optional question.

### The Link kind's "Status" and "Rating"  (B16)
- Where: kind-fields.ts:56-58; filtered in the Inbox (captures-view.tsx:1322-1364).
- Cost to keep: about 15 lines. Tests: none.
- Lost if cut: a reading status on a saved link. Queue holds "to read" (G B).
- Defence (Q2): a second reading list and a third rating scale.
- Verdict: Cut both fields; leave saved values in place.

### Thought bar and "Thoughts on this note"  (B17)
- Where: the bar under every page (h/thought-bar.tsx, 257; Settings "A thought for later", settings-view.tsx:1293) and the
  Details list (h/gloss-line.tsx:304).
- Defence (Q2): one set of dated thoughts behind two doors. The bar writes; Details lists. The list's job can be the bar's
  clock (it already shows earlier ones, thought-bar.tsx:20-190).
- Verdict: Fold the Details list into the bar's history. About 40 lines.

### The "Margin" look's source block  (B18)
- Where: ⋯ › Look › "Margin" (page-looks.tsx:68), the source shown at note-extras.tsx:863, beside "said by".
- Defence (Q2, Q7): the author said twice (owner, 7 Dec); the margin "said it was for their notes" and could not be clicked
  into (12 Dec item 10). Margin notes themselves (⌥⌘M) work and stay. The "In the margin" people panel is a different thing
  (Writing pages only, h/items-view.tsx:1447-1453) and stays.
- Verdict: Fold the source into "said by"; the Margin look keeps margin notes only. About 30 lines.

### "How I got here" and "Linked from"  (B19, reworked)
- Where: "How I got here" is the trail of notes you clicked through this time (h/came-by.tsx:11-16); "Linked from" is an
  island in Details listing notes that link here (h/lineage.tsx:127-131), the same list the foot shows as "N linked
  mentions" (h/mentions.tsx:180).
- Cost to keep: 5 lines plus the `linked` read in src/main/haligtree.ts:2288.
- Defence (Q2): the first list was wrong to pair these two: the trail is navigation, not a duplicate. The real duplicate is
  "Linked from" against the foot's linked mentions, one page apart.
- Verdict: Keep "How I got here" and "Family"; cut "Linked from" from Details.

### Details' "Weather then" and "Caught on"  (B20)
- Verdict: Keep (dropped). Opt-in, shown only when there is a value (captures-view.tsx:1232-1233); quiet facts, no chore.

### "Hide until…" on notes  (B21)
- Where: every note's row menu (lib/tasks.ts:556-563).
- Defence: "Hide until" takes a note out of the Inbox until a day (an Inbox triage step); "Remind me" sends a notice and
  leaves it where it is. Readable apart.
- Verdict: Keep (dropped).

### NEW: "Scrapbook look"
- Where: ⋯ › Look › "Scrapbook look" / "Plain look" (h/scrapbook.tsx, h/note-extras.tsx:699, :722, :854).
- Cost to keep: about 90 lines: scrapbook.tsx 42, assets/main.css:2547-2585, menu-icon-rules.ts:85, :135, the `_scrapbook`
  key in property-strip.tsx:42 and lib/property-sorts.ts:13, the lean read in haligtree-editor.tsx:1701 (shared with
  stickers). Tests: together-looks (qa/together-looks.mjs:245, :362).
- Lost if cut: a note's pictures shown askew with tape on a warmer page. Stickers stay for that kind of play.
- Defence (Q4): tape and tilted prints over the person's own pictures, the same family as the crumpled paper ("tacky",
  cut), Book furniture ("ugly", cut) and Subject and date ("tacky looking clutter", cut).
- Verdict: Cut.

## J. Onboarding and help

### Tour, beside Getting started  (J1)
- Where: the tour, five stops (h/tour.tsx:21-25), from Settings › Help "Show me around" (settings-view.tsx:1581), Home's
  page hint (h/page-hint.tsx:208) and Getting started's own step "Take the tour of where things are"
  (h/getting-started.tsx:42, :96). The tour's last stop is Getting started (tour.tsx:25).
- Cost to keep: about 160 lines: tour.tsx 152, the `data-tour` marks (home.tsx:2972, :3140, getting-started.tsx:112) and
  `data-touring` checks (page-hint.tsx:106, :113, :228). Tests: settings-walk (standing).
- Lost if cut: five pointers at the sidebar's Inbox, Review, ⌘K. Getting started's steps do each of those things for real.
- Defence (Q2): two first-run guides that send you to each other; the checklist teaches by doing, the tour by pointing.
- Verdict: Cut the tour and its step; keep Getting started, page hints and Powers.

### Easter eggs  (J2)
- Where: h/welcome-eggs.ts (40), h/ink-line.tsx (190, shown from review-view.tsx:689).
- Defence: hidden, never in anyone's way, part of "alive". No question fails.
- Verdict: Keep (dropped).

### Sandbox "Freshen"  (J3)
- Where: the label on a notice when the example book's dates are over a week old (h/sandbox.tsx:312); it runs
  `resetSandbox`, the same as "Reset the sandbox".
- Cost: one word. Defence (Q3): one action, two names.
- Verdict: Rename to "Reset the sandbox".

### "Show the welcome again", five doors  (J4)
- Where: app menu (src/main/app-menu.ts:56), sidebar space menu (home.tsx:2530), book menu (home.tsx:3749, with a peek in
  h/menu-peeks.tsx:138), ⌘K (home.tsx:2734), Settings › Help (settings-view.tsx:2356). ⌘K also has "Show the welcome in the
  sandbox" (home.tsx:2736, lib/onboarding.ts:85), made to compare welcomes.
- Cost to keep: about 4 lines for the two menu rows, about 12 for the sandbox row.
- Defence (Q5): a once-a-year action in two everyday menus.
- Verdict: Cut from the sidebar and book menus, and the sandbox row from ⌘K; keep the app menu, Settings and ⌘K.

### NEW: Settings › Help "What pages are for"
- Where: settings-view.tsx:2367-2370, a switch and "Show them again".
- Cost to keep: about 5 lines. Tests: none.
- Lost if cut: turning off one-time lines before they show. Each shows once and is gone.
- Defence (frame rule): a setting nobody needs, for hints that already go away by themselves.
- Verdict: Cut the switch; keep "Show them again".

## Counts

What counts: one heading above the owner can rule on. Existing: 42 in this share (A 17, B 21, J 4).
- Existing kept as a cut, fold or rename: 33 of 42 (78.6%): cut 17 (A2, A4, A5, A12, A17, B1 to B8, B16, B19 reworked,
  J1, J4), fold 10 (A3, A6, A11, A14, A15, B10, B11, B15, B17, B18), rename 6 (A9, A10, B12, B13, B14, J3). A4 and A5 are
  one cut in the text above.
- Existing dropped (keep): 9 of 42 (21.4%): A1 (not dead code), A7 (owner asked for it), A8 (the only keyboard way), A13
  (the plainer of two switches; the palette goes instead), A16 (the owner codes in notes), B9, B20 (opt-in), B21 (different
  jobs), J2.
- New found: 2 (Scrapbook look; "What pages are for"). Also found inside existing items: the unasked "Make study
  questions" offer (B13) and "Show the welcome in the sandbox" (J4).

Lines the share's cuts and folds would remove: about 4,450. Most of it, about 3,030 (68%), is the dead fixed toolbar (A17);
then Painted and torn edges about 385, Rate it about 171, Check back about 170, the tour about 160, Scrapbook look about
90, Why I kept this about 66, Focus mode about 60, the rest under 50 each.

## Not sure (owner's look)
- "Dictionary entry" look for a word (page-looks.tsx:69): the third of the five commonplace looks still in; quieter than
  the two removed, and it serves the Term kind. No case strong enough to list.
- The rewording card before "Keep as… Capture / Gem" (h/reword.tsx; ⌃⌘C, ⌃⌘I): a step before every keep, which may be a
  chore (Q1) or the point (writing it in your own words). The owner's call.


## Part B: Settings, menus, keys and windows


Read whole: src/renderer/src/components/haligtree/settings-view.tsx (3,373 lines, every row), the menu builders
(src/main/app-menu.ts, the Dock and menu bar menus and the keys from anywhere in src/main/index.ts), quick capture's
⋯ menu (src/renderer/src/App.tsx:2695-2730), ⌘K's list (src/renderer/src/home.tsx:2700-2870) and lib/shortcuts.ts.
Paths: SV = src/renderer/src/components/haligtree/settings-view.tsx, h/ = src/renderer/src/components/haligtree/,
IDX = src/main/index.ts. "Standing probes" = the 53 in qa/standing.txt; "unit tests" = test/*.ts. Line counts are
the lines that would go; "about" where a feature's reads are spread through other files.

Two findings change the first list: the owner asked for "Sidebar style" in the sidebar's menu (home.tsx:2516, "the
owner, 9 Dec ... 'add'"), so C15's style half and C16's style half are dropped; and the owner uses the lightsaber
progress bars (work-waiting.md:567, 7 Dec), so "Progress bars" leaves C3.

---

## Settings > Appearance > Colours

### "Turn the dial"  (existing C5)
- Where: SV:753, a row set in under "Theme"; the welcome uses the same dial (h/theme-dial.tsx). ⌘K "Change theme…", "Next theme" and every "Theme: name" already step through themes (lib/theme.ts:398-416).
- Cost to keep: SV:753 and ThemeDialRow SV:1893-1918 (27 lines) in Settings; h/theme-dial.tsx 321 lines stays for the welcome. Tests: none in standing probes or unit tests.
- Lost if cut / what does it instead: nothing; the tiles one row up (SV:749) pick the same 14 themes, and ⌘K walks them.
- Defence (Q2): the same choice drawn twice, one under the other, on one screen. The dial earns its place in the welcome, where it is the moment; in Settings it is a second picker for the tiles above it.
- Verdict: Cut from Settings (27 lines); keep it in the welcome.

### "Preview on hover" switch on Theme  (existing C6)
- Where: SV:749-752, the switch beside "Theme"; settings.themePreview read in 2 files.
- Cost to keep: 4 lines in SV, the two-way logic in ThemeTiles (settings-show.tsx:100-159, about 10 lines of it). Tests: none.
- Lost if cut / what does it instead: the person loses the choice of how the picker behaves; one fixed way (point to try, click to keep, leave to put back) does both jobs.
- Defence (Q5, frame rule): a setting about how a setting behaves. Nobody looks for it, and its note changes its own words depending on it (SV:749), which is a sign it is a knob on the frame.
- Verdict: Cut (about 15 lines); keep hover-to-try.

### "Dark frame", "How dark", "Grain", "Tabs fade into the bar"  (existing C7)
- Where: SV:755-770. darkFrame read in 5 files, frameGrain 6, frameDepth 4, tabsFade 3. "How dark" and "Grain" grey out under "Dark frame" with a "Turn on Dark frame" link (SV:764, :768).
- Cost to keep: 16 lines in SV; DarkFrame context and Win samples in settings-show.tsx:972-1040; the CSS for depth and grain. Tests: none.
- Lost if cut / what does it instead: the depth slider and grain go; one dark frame, at its 75 default, with grain on, stays as "Dark frame" on or off.
- Defence (Q4, frame rule): four rows for the strip round the page. "Tabs fade into the bar" is not even about the frame but sits between its rows, so the island reads mixed.
- Verdict: Fold into "Dark frame" on or off; cut "How dark", "Grain", "Tabs fade into the bar" (about 30 lines in Settings, more in CSS).

### "Smooth scrolling"  (NEW)
- Where: SV:758-760, between "Dark frame" and "Tabs fade". "Motion" (SV:803-806) is the switch for everything that eases.
- Cost to keep: 3 lines in SV; settings.smoothScroll read by useSmooth (h/ui.tsx). Tests: none.
- Lost if cut / what does it instead: someone who wants instant scrolling turns "Motion" off, which already makes "everything appear at once" (SV:803).
- Defence (Q2): the app's own rule is that every move glides; a second switch for scroll alone beside "Motion" is the same choice twice.
- Verdict: Fold into "Motion" (3 lines plus one read).

## Settings > Appearance > Layout

### The frame rows  (existing C3, trimmed)
- Where: SV:821-906, 17 rows: "Dim when you leave" :822, "Highlights" :825, "Tag look" :827, "Rule under the title" :831, "Pictures on film" :835, "Icons" :840, "Folders" :842, "Contents style" :844, "Coloured icons" :846, "Postcards" :854 and "Postcard border" :858, "Tilt pictures in notes" :860, "Link pictures" :864, "Margin marks" :866, "Session bubble" :873, "Bubble sits" :881, "Steps aside for the pointer" :885, "Shapes on decks" :898. The welcome's "Yours" step offers some again (h/welcome-yours.tsx:74-94).
- Cost to keep: about 85 lines of rows in SV; their samples and choice lists in settings-show.tsx (highlights :488-506, tag look :507-530, paper :531, folders :422-436, contents :437-462, icons :463-487, postcards :395-410, bubble :262-322, pill sits :1097-1111, step aside :1112-1126): about 300 lines; then each look's second drawing where it is used (postcards read in 7 files, tagLook 4, menuIcons 4, iconColour 4, folderLook 3, tocStyle 4, linkPictures 3, deckShapes 3, tiltPictures 3, filmPictures 3, paperRule 3). Tests: none in standing probes or unit tests for any of these keys.
- Lost if cut / what does it instead: each loses its other look; the app keeps the one the owner sees today (the defaults). "Contents style" has an owner history (item 105, work-waiting.md:106) but the owner asked for the rail, not a choice.
- Defence (Q4, frame rule): 17 rows that redraw the frame another way, none helping anyone read, write, find or remember. Every second look doubles the screens to check: a change to tags has to be checked Solid and Dot, in every theme and every style.
- Verdict: Cut to one look each (about 385 lines in Settings plus the second drawings). Dropped from this item: "Progress bars" (the owner uses the lightsaber bars, work-waiting.md:567), "Paper" plain/dots/grid (a writing surface, Obsidian and GoodNotes parity), "Pictures in notes" size, "Pictures in lists", "New" button.

### "Covers" and "Torn edges"  (existing C4)
- Where: SV:893-897; torn edges are on by default (coverTorn !== false, h/grain.tsx:148) and offered again in the welcome (h/welcome-yours.tsx:94, h/welcome.tsx:1894).
- Cost to keep: 5 lines in SV, the torn mask in h/grain.tsx, the welcome's row. Tests: none.
- Lost if cut / what does it instead: square tiles; "Covers" itself stays (a note with no picture needs some face).
- Defence (Q4): the owner called torn edges "trashy" (14 Dec, site) and cut the crumpled paper as "tacky". It is on by default, so every new person meets it first.
- Verdict: Cut "Torn edges" (about 20 lines across three files); keep "Covers".

### "Your photo" bio field and "Avatars"  (existing C25)
- Where: SV:902-906; the bio field inside YourProfile SV:3091-3123.
- Cost to keep: about 15 lines of the bio field; settings.bio. Tests: none for this field ("bio" in test/ and in anki-apkg.mjs, sandbox-works.mjs is the word inside "biology" and the like).
- Lost if cut / what does it instead: a line of text about yourself shown on your own card in People; you are the only reader of this book.
- Defence (Q1): a profile for a book with one person in it is a form to fill that pays nothing back.
- Verdict: Cut the bio (about 15 lines); keep the photo and "Avatars" (the Feed's faces need one look; two is fine and cheap).

### "Blurring" does two jobs and switches off two other rows  (NEW)
- Where: SV:807-810 "Blurring" ("Private notes stay blurred ... New words fade in from a blur"). "Dim when you leave" is disabled while it is off (SV:823), and "Dim quick capture" is disabled unless both it and "Dim when you leave" are on (SV:923), though its greyed line names only Blurring (SV:921).
- Cost to keep: the coupling is 2 lines; the confusion is the cost. Tests: none.
- Lost if cut / what does it instead: nothing is lost by renaming and un-coupling.
- Defence (Q3, Q7): one switch called "Blurring" hides private titles and also fades new words in, and quietly greys out two dimming rows. A person turning off the word fade loses their privacy blur and their dim, and the dim's own row blames the wrong switch.
- Verdict: Rename to "Blur private notes", move the word fade under "Motion", and let the dims stand alone (see C13).

## Settings > Appearance > Window placement (quick capture)

### "Dim quick capture" beside "Auto-close quick capture"  (existing C13)
- Where: SV:918-924; "Close when you click away" again in quick capture's ⋯ (App.tsx:2712).
- Cost to keep: 7 lines in SV, BoxDimPreview in h/capture-previews.tsx (part of its 183 lines). boxDim read in 3 files, boxAutoHide 5. Tests: none.
- Lost if cut / what does it instead: one choice, "When you click away: close, dim, or stay", covers all three.
- Defence (Q3): two answers to one question on adjacent rows. Worse, "Dim quick capture" shows ticked by default yet does nothing until "Dim when you leave" (off to start) and "Blurring" are on (SV:923), so most people see an on switch that is dead.
- Verdict: Fold into one three-way choice (net about 10 lines fewer).

### "Keep quick capture centred"  (NEW)
- Where: SV:914-917. It only acts when the side panel opens, and the side panel is off to start (SV:167, `useStoredFlag('boxPanel', false ...)`).
- Cost to keep: 4 lines in SV, CentredPreview in h/capture-previews.tsx, boxCentred in 2 files. Tests: none.
- Lost if cut / what does it instead: the box always grows both ways, as it does today by default.
- Defence (Q5, frame rule): a setting for a case most people never reach, about which way a window grows.
- Verdict: Cut (about 25 lines with its preview).

### Two tab systems in quick capture  (existing C14)
- Where: "Side panel in quick capture" SV:166-174 (Inbox, Tasks, Review, Saved, Recent, ⌃1 to ⌃5, shortcuts.ts:111-115); "Glance tabs" SV:934-937 (Write, Notes, Today, Calendar, Review, ⌃⌥1 to ⌃⌥3 and ⇧⌘[ ], shortcuts.ts:116-120); "Quick capture tabs" SV:987 picks and orders the side panel's.
- Cost to keep: 17 lines in SV; SidePanelPreview and GlancePreview in h/capture-previews.tsx; two sets of keys (10 rows on the ? sheet); the glance tabs only work with "One line to start" on (SV:934, :936), the side panel only with it off (SV:169). Tests: none name either.
- Lost if cut / what does it instead: one row of tabs, which can be on the one line or beside the box.
- Defence (Q2, Q5): two ways to see Review and a today list inside one small window, each with its own keys, each switched off by the other's setting. A person cannot predict which one they will get.
- Verdict: Fold into one tab row with one key set (about 60 lines of Settings and preview, more in App.tsx).

## Settings > Appearance > Sidebar and tabs

### "Sidebar side" in three places  (existing C15, narrowed)
- Where: Settings SV:953-954; the space menu home.tsx:2514-2515; the book menu home.tsx:3695-3710; the welcome h/welcome-yours.tsx.
- Cost to keep: about 20 lines in home.tsx for the two menu copies. Tests: none.
- Lost if cut / what does it instead: Settings and the welcome keep it.
- Defence (Q5): a choice made once, offered in two right-click menus every day. Dropped from this item: "Sidebar style", which the owner asked to have in the menu (home.tsx:2516, 9 Dec, "add").
- Verdict: Cut "Sidebar side" from the two menus (about 20 lines); leave "Sidebar style" where the owner put it.

### "Page tabs: Plain / Boxed"  (existing C16, narrowed)
- Where: SV:946-948, TabLookSample SV:3291-3305; tabLook read in 3 files.
- Cost to keep: 18 lines plus the second drawing of every page's tabs. Tests: none.
- Lost if cut / what does it instead: one tab look.
- Defence (Q4, frame rule): how a tab is drawn is the app's job, not the person's. "Sidebar style" is dropped (owner's ask, above).
- Verdict: Cut "Page tabs" (about 30 lines).

### "Page previews" hover cards  (NEW)
- Where: SV:961-964; every sidebar place and Tags wears it (home.tsx:3136-3173, :3268-3273). h/page-peeks.tsx:13-16 says what it shows: "a small picture of the page with made-up rows from lib/examples.ts, and one line on what the page is for".
- Cost to keep: h/page-peeks.tsx 300 lines; 4 lines in SV; the wrappers in home.tsx. Tests: none in standing probes or unit tests.
- Lost if cut / what does it instead: a hover card. The page itself is one click away; "What pages are for" (SV:2368) already says what a page is for, once, the first time you reach it.
- Defence (Q4, and "a label that explains the page"): a card of made-up rows that pops up over the sidebar every time the pointer rests on a place. The owner already asked to "remove all instances" of a hover tip that repeats a folder's name; this is the same thing, bigger.
- Verdict: Cut (about 310 lines).

### "Writing's groups in the sidebar" and "Gems' groups in the sidebar"  (NEW)
- Where: SV:965-981, one row each.
- Cost to keep: 17 lines in SV; sidebarFolders read in 3 files. Tests: none.
- Lost if cut / what does it instead: one switch, "Groups in the sidebar", does both lists.
- Defence (Q5): two rows for the same choice about two lists; nobody wants groups shown for one list and hidden for the other often enough to need a row each.
- Verdict: Fold into one switch (about 10 lines fewer).

## Settings > Appearance > Text

### "Notes only" font switch  (NEW)
- Where: SV:998-1000, under "Text font" (SV:990), whose note says the font is for "notes, lists and menus"; "Notes only" says "the app's own words stay in Fraunces", while "Text font"'s more says the Mac's own font is the start.
- Cost to keep: 3 lines; fontNotesOnly read in 3 files. Tests: none.
- Lost if cut / what does it instead: the app's words follow the picked font, or (the simpler fix) the picked font is always for notes only.
- Defence (Q3): two rows that together decide one thing, and their notes disagree about which font the app's words use.
- Verdict: Fold into "Text font" with one fixed rule (3 lines plus the CSS branch).

## Settings > Scenery

### "What plays for each" and Giphy  (existing C11)
- Where: SV:1019-1026; CelebrationPicks SV:2416-2576, FileThumb and FileKind :2577-2599, GiphySearch :2600-2678, GiphySettings :2697-2714, GiphyFavourites :2716-2772; ⌘K "Try a celebration" (home.tsx:2737).
- Cost to keep: about 360 lines in SV; src/main/giphy.ts 276 lines; src/main/moment-source.ts 23. Settings: celebrationPicks, celebrationSources, giphyPins, giphyWords, giphyKey, giphyStars. Tests: test/moment-source.test.ts (one unit test, goes with it). No standing probe.
- Lost if cut / what does it instead: choosing a different picture per moment. "Celebrate milestones" on or off, with the app's drawing and confetti, stays (owner: confetti "keep it", 7 Dec).
- Defence (Q1, Q4, Q5, selling rule): 13 rows of choices for something meant to be rare. Giphy's default search is "ed edd n eddy celebrate" (giphy.ts:39), clips of a cartoon the app may not ship, and a sold build has no key: the built-in one comes from a git-ignored .env.local (giphy.ts:28-35, commit 953f93a6b), so for a buyer the Giphy rows do nothing until they paste their own key.
- Verdict: Cut the per-moment chooser, the Giphy rows and main/giphy.ts (about 660 lines); keep "Celebrate milestones" and "Celebrations folder".

### Scenery's eight rows  (existing C12, widened)
- Where: "Where they show": "When there is nothing to do", "Journal", "Recaps", "Focus" (SV:1028-1039); "How they look": "Match the hour" (:1041), "Dimness" (:2296-2311), "Film grain" (:1045); plus "Another picture" (:1010).
- Cost to keep: about 45 lines in SV; sceneryRest, sceneryToday, sceneryRecap, sceneryFocus each read in 3 files. Tests: qa/settings-walk.mjs:305-320 checks "Focus" under Where they show (a probe step to change).
- Lost if cut / what does it instead: per-place control. "Scenery" on or off and "Folders" stay; "Show another" stays.
- Defence (Q5): seven switches and a slider for where and how paintings show, each greyed until "Scenery" is on. The owner removed the home banner and the glass glare; the same taste says one switch.
- Verdict: Fold into "Scenery" on or off plus its folders (about 40 lines); update the settings-walk step.

## Settings > Sound

### "Gleam on the bubble" and "Smoke in the bubble"  (existing C8)
- Where: SV:1200-1207, under Sound though they are pictures; read in h/focus-pill.tsx:660, :1438, :1521.
- Cost to keep: 8 lines in SV; MiniBubble's gleam and smoke (settings-show.tsx:262-310, about 20 lines of it); Wisps and the gleam timer in focus-pill.tsx (about 40 lines). Defaults on (src/main/haligtree.ts:332, :334). Tests: none.
- Lost if cut / what does it instead: the bubble without a moving shine; its filling circle still shows time passing.
- Defence (Q4): decoration, filed in the wrong section, on by default.
- Verdict: Cut both (about 70 lines).

### "Session sound" and "Clock under cinematic sounds"  (existing C9, reworded)
- Where: SV:1182-1198, SessionSounds SV:3262-3290; lib/sound.ts:1046-1063 lists 14 sounds, not 12: 7 clocks and 7 cinematic ("Ominous" and "Deep drone" were missed).
- Cost to keep: about 50 lines in SV and sound.ts; 9 sound files in src/renderer/src/assets/sounds, 1.32 MB. Tests: qa/focus-wave.mjs:64 checks ticking is on (stays either way).
- Lost if cut / what does it instead: the tense sounds. The comment at sound.ts:1047-1048 says the cinematic ones are "the ones the user chose (17 Nov)", so this is the owner's own pick.
- Defence (Q5): 14 choices for a ticking clock is a menu thicker than it needs; but cutting the owner's chosen sounds needs their yes.
- Verdict: Cut to three clocks, and cut "Clock under cinematic sounds"; the cinematic set is the owner's call (they chose it).

### "Sound pack"  (existing C10)
- Where: SV:1209-1215, h/sound-packs.tsx 139 lines, lib/sound.ts:487-505 (10 packs).
- Cost to keep: about 160 lines. soundPack read in 5 files. Tests: none.
- Lost if cut / what does it instead: seven of ten characters (Retro, Arcade, Industrial and the like).
- Defence (Q5): ten sound characters is a store, not a setting; "Calm" is the one written to sound like a Mac (sound.ts:497).
- Verdict: Cut to three (about 100 lines).

### Sound switch in the tab row  (existing D15, moved here)
- Where: home.tsx:3866 `<SoundToggle>`; h/ui.tsx:3440-3578. Sounds also in Settings (SV:1149), ⌘K "Turn sounds on/off" and quick capture's ⋯ ('sounds', App.tsx:2699).
- Cost to keep: 139 lines (it holds a press-and-slide volume control). Tests: none.
- Lost if cut / what does it instead: a one-click mute on screen; ⌘K and Settings remain.
- Defence (Q5): a button for the app's own frame on every page, the fourth door to one switch.
- Verdict: Cut (about 140 lines).

## Settings > What comes back to you

### "Name long notes for me" and its banner  (existing C19)
- Where: SV:1079 (LongNamesSetting, h/long-names.tsx:112-140); the banner "A shorter name: …? Use this name" in h/note-offers.tsx:340-350 and :514-535.
- Cost to keep: about 70 lines across the two files (RecordingNames in long-names.tsx stays, Review uses it). nameLong read in 3 files. Tests: none.
- Lost if cut / what does it instead: Hal AI's suggested short name; the person renames by clicking the title.
- Defence (Q8, Q1): an automatic guess shown as a banner between title and writing, the kind the owner called "noise after the first time" (item 16). The owner leaned to cutting it.
- Verdict: Cut (about 70 lines).

### "Time as dots", "Show the time gone in the Journal" and the menu bar's "Time gone"  (existing C20)
- Where: SV:1259-1262 and :1480-1483; h/time-gone.tsx 36 lines used by h/home-view.tsx:6 and h/day-moments.tsx:2; menu bar submenu IDX:5803-5812, drawn by drawTempus and tempusBar IDX:5549-5649.
- Cost to keep: about 160 lines (100 in main for the menu bar pictures). Tests: test/goal-days.test.ts names "time gone" for goals (goals keep their own line; not this).
- Lost if cut / what does it instead: a percent of the day, week, month and year gone. Each goal keeps its own days left.
- Defence (Q4): it helps nobody read, write, find or remember, and shows in three places with two settings.
- Verdict: Cut all three (about 160 lines); or, if the owner likes the menu bar's, keep that one and cut the setting "Time as dots".

### Seven routines for one pile  (existing C21)
- Where: "Morning sort" SV:1306, "Daily tidy" :1320, "Deciding day" :1329, "Close the day" :1274, "Habits and goals together" :1325, "Back after a while" :1316, "Welcome back" :1285.
- Cost to keep: about 70 lines of rows; each routine's own page or prompt elsewhere (weeklyReview read in 6 files, backLine 7). Tests: qa/keep-walk.mjs uses Deciding (stays if folded into the evening close).
- Lost if cut / what does it instead: separate triggers. A morning look and an evening close cover sorting, tidying and deciding.
- Defence (Q2, Q5): seven names for "look at what piled up", each with its own time. Nobody can say from the names how "Morning sort", "Daily tidy" and "Deciding day" differ.
- Verdict: Fold into two (a morning look, an evening close); "Back after a while" and "Welcome back" stay as they say what happened, not ask for work.

### "Evening at sunset" beside "Close the day"'s time and "Day ends at"  (existing C22, corrected)
- Where: h/sun-setting.tsx:19-73 (its own row with a "Sunset in" island); it only sets "Close the day"'s time to 'sunset' (sun-setting.tsx:70), the same value the time field at SV:1275 edits. "Day ends at" (SV:1312) is a different value (dayEnd, hours left for tasks).
- Cost to keep: 73 lines in sun-setting.tsx, lib/sun.ts 41 (eveningAt also used by "For tomorrow"). Tests: test/sun.test.ts (stays: the sunset choice stays).
- Lost if cut / what does it instead: nothing: "At sunset" becomes a choice in "Close the day"'s own time field.
- Defence (Q3): two rows that set one value, and a third clock nearby with a near-same name.
- Verdict: Fold "Evening at sunset" into "Close the day" (about 60 lines); see the next item for "Day ends at".

### "A working day" beside "Day ends at"  (NEW)
- Where: SV:1312-1314 "Day ends at" ("Today counts the hours left until then"); SV:2898-2913 "A working day" ("About how many hours a day holds"), both in "Every day".
- Cost to keep: about 20 lines; workHours and dayEnd. Tests: none.
- Lost if cut / what does it instead: one "A day holds" number; the hours left come from it.
- Defence (Q3): two rows that each say how much a day holds, by an end time and by a number of hours, next to a third clock ("Close the day"). A person cannot tell which one Today's "hours left" uses.
- Verdict: Fold into one (about 15 lines).

### "Inbox shows", "Put away captures I haven't sorted after", "Put away everything before"  (NEW)
- Where: SV:3015-3035, :3037-3061, :3063-3089; and "A clean slate" "Start fresh…" (SV:1575-1577, h/start-fresh.tsx) which archives almost everything.
- Cost to keep: about 75 lines in SV. Tests: qa/start-fresh.mjs covers Start fresh (stays).
- Lost if cut / what does it instead: "Put away everything before" is a one-time sweep living among settings; "Start fresh" is the same act for everything. "Inbox shows" (hide after N days) and "Put away after N days" are two timers on one pile.
- Defence (Q2, Q3): three rows and a fourth page that all mean "get old captures out of my way", two by days and two by a date.
- Verdict: Fold "Put away everything before" into "Start fresh" (a date on it), and "Inbox shows" into "Put away … after" (about 40 lines).

### "Newest reaches back"  (NEW)
- Where: SV:1242-1245, a 1 to 30 day slider for the ⇧⌘Y panel.
- Cost to keep: 4 lines; recentDays in 3 files. Tests: none.
- Lost if cut / what does it instead: the panel lists a fixed week, as it does by default.
- Defence (Q5): a setting nobody would change; the panel scrolls.
- Verdict: Cut (4 lines plus reads).

### "What the Week page shows"  (NEW)
- Where: SV:1497-1503, four switches that the row says are "The same switches as the Week page's ⋯ menu".
- Cost to keep: 7 lines. Tests: qa/week-walk.mjs works the Week page's own menu (stays).
- Lost if cut / what does it instead: the Week page's ⋯ does the same, where you see the effect.
- Defence (Q2): the row's own note says it is a copy.
- Verdict: Cut from Settings (7 lines).

### "Hide from recordings" with four switches  (existing C17)
- Where: SV:1380-1393; ⌘K "Hide from recordings" (home.tsx:2778); quick capture ⋯ "Show in screen recordings" (App.tsx:2714).
- Cost to keep: 14 lines in SV; inRecordings per window, read in 6 files. Tests: none.
- Lost if cut / what does it instead: hiding one kind of window and not another.
- Defence (Q5): five rows for "keep Haligtree out of my screen share"; ⌘K already does all at once.
- Verdict: Fold into one switch (about 12 lines fewer).

### "Sticky note material": paper or glass  (NEW)
- Where: SV:1376-1378, stickyChoices settings-show.tsx:867-906.
- Cost to keep: about 40 lines in Settings; the glass drawing of stickies and goal cards. Tests: none.
- Lost if cut / what does it instead: the see-through glass look; paper stays.
- Defence (Q4, frame rule): the owner removed "the glass glare", and the look rules keep layered surfaces solid (no backdrop blur). Glass stickies over a busy desktop are harder to read.
- Verdict: Cut glass, keep paper (about 40 lines plus the glass branch).

## Settings > Writing

### "Spellcheck in the Journal" and "Spellcheck in Writing"  (NEW)
- Where: SV:1092-1097, two rows under "Spellcheck".
- Cost to keep: 6 lines; spellJournal and spellWriting in 3 files each. Tests: none.
- Lost if cut / what does it instead: spellcheck off in one place and on in the other; the right-click on a word still says "Ignore".
- Defence (Q5): three switches for one checker.
- Verdict: Fold into "Spellcheck" (6 lines plus reads).

### "Files in the / menu"  (NEW)
- Where: SV:1084-1086, off by default; its own note says "type /files to see them there all the same".
- Cost to keep: 3 lines; slashFiles read in 5 files. Tests: none.
- Lost if cut / what does it instead: /files, as the row says.
- Defence (Q2): the row tells you the setting is not needed.
- Verdict: Cut (3 lines plus reads).

### "Where your notes come from"  (NEW)
- Where: SV:1552-1555 and FromStat SV:211-240.
- Cost to keep: about 35 lines; captureApps; a count query in main. Tests: none.
- Lost if cut / what does it instead: a tally of which apps and pages your notes came from. Each note already keeps its app and page on its chip (the row's own more, SV:1552).
- Defence (Q4): a statistic nobody acts on, behind a switch.
- Verdict: Cut (about 35 lines plus the query).

## Settings > Tasks

### "Focus timer and site blocking"  (existing C24)
- Where: SV:1470-1477, SiteBlockGroup SV:2946-3013, "Breaks and sleep" SV:1511-1521, the bubble rows in Layout and Sound.
- Cost to keep: h/site-block-field.tsx 400 lines, src/main/site-block.ts 712, about 70 in SV. Tests: test/site-allow-only.test.ts, test/site-hosts.test.ts; probes focus-overrun, focus-wave, settings-walk:206-231.
- Lost if cut / what does it instead: blocking sites during a session; the timer stays.
- Defence (Q4): PRODUCT.md says "a book for what you are learning, not a workspace for what you are doing". It is off by default, so it costs a new person nothing; it is a direction call.
- Verdict: Owner's call; if trimmed, cut site blocking (about 1,180 lines and two unit tests).

### Two keys taken from the whole Mac while the focus timer is off  (NEW)
- Where: IDX:7870-7872 take ⌃⌥⌘= and ⌃⌥⌘S for every app on the Mac; askFocus (IDX:1029-1032) then does nothing "The focus timer turned off". The timer is off by default (SV:714, focusTools === true).
- Cost to keep: 2 lines; the cost is two chords no other app can use.
- Lost if cut / what does it instead: nothing while the timer is off.
- Defence (Q5): keys taken from every app for a feature most people never turn on.
- Verdict: Fold: take them only while the timer is on (a small change, no lines removed).

## Settings > Your book

### "Reader card"  (existing C23, narrowed)
- Where: SV:1566-1570 with StampLedger (h/reader-card.tsx:105-230); ⌘K "Your reader card" (home.tsx:2856). The same card is drawn in the welcome (h/welcome.tsx:2015) and in the digest (h/wrap-story.tsx:2638), and the shelf uses ShelfCover (h/books.tsx:7).
- Cost to keep: about 130 lines (the ledger and the Settings row; the card itself stays for the welcome and digest). Tests: qa/settings-walk.mjs:82-85 checks "Thirty days of Journal" on the ledger (a step to remove).
- Lost if cut / what does it instead: the stamps ledger. The card lives on in the welcome and the digest, both owner-led.
- Defence (Q4): a badge about yourself at the top of Settings, the first thing ⌘, shows. Settings should open on something you came to change.
- Verdict: Cut the Settings row, its ledger and the ⌘K line (about 135 lines); keep the card in the welcome and digest.

## Settings > Import and backups

### "Put the old folders back" / "Move the old folders into Writing"  (existing C1)
- Where: SV:2073-2081 under "Daily backup"; the one-time notice's Undo (h/folder-picker.tsx:79).
- Cost to keep: SV:2028, :2073-2081 (10 lines); lib/folders.ts:172-185 (14); src/main/folders.ts:321-345 unmoveFolders and :443-455 the two handlers (38); the folder_move table. Tests: qa/folders.mjs:565 checks the button shows only after a move (a step to remove).
- Lost if cut / what does it instead: undoing a move made weeks ago. A backup from before the move is kept (the notice says so, folder-picker.tsx:79).
- Defence (Q1, no migrations in development): a lasting button to undo a one-time move, in the backups island, where nobody looks for folders.
- Verdict: Cut (about 65 lines and one probe step).

### "Markdown copies" beside "Book as a folder"  (existing C2)
- Where: SV:1627-1629 ("Markdown copies", on by default, src/main/haligtree.ts:744) under Backups; "Book as a folder" SV:2774-2811 under Import and export, off by default. BookFolder's own comment says it "took the place of 'Keep a Markdown copy'" (SV:2771).
- Cost to keep: src/main/backup.ts:156-205 (about 50 lines) and 32 calls to writeMarkdown or checkMarkdown elsewhere in src/main. Tests: none name either.
- Lost if cut / what does it instead: a .md per capture inside the backup folder. "Book as a folder" writes every note, linked, kept up to date, where the person chooses.
- Defence (Q2, Q3): two switches in two islands that both keep your notes as Markdown files, one on and one off by default; the code already says one replaced the other.
- Verdict: Fold into "Book as a folder" (about 55 lines plus 32 call sites).

### Three rows to free up space  (NEW)
- Where: "Saved pages' pictures" SV:3306-3333, "Make pictures smaller" SV:3335-3373, "Unused pictures and files" SV:1617-1619.
- Cost to keep: about 70 lines; each its own sheet. Tests: qa/settings-walk.mjs:384 opens "Find them" (stays in the folded row).
- Lost if cut / what does it instead: nothing; one "Free up space" row can list all three with their sizes.
- Defence (Q5): three rows for one wish, "my book is too big", each with its own words for pictures.
- Verdict: Fold into one row (about 30 lines fewer).

---

## Menus, keys and windows

### File > "New note", "New page", "New note in a small window", and ⌘N "New capture"  (existing D1)
- Where: src/main/app-menu.ts:73-76; the Dock IDX:5669-5673; ⌘N (lib/shortcuts.ts:136). File > "New note" and the Dock's "New note" make a fresh quick capture box (IDX:5670 "A fresh box, as ⌘N in it makes one"), the same as "Quick capture" one row above; "New page" makes a Writing page (home.tsx:2081).
- Cost to keep: 2 menu rows. Tests: qa/first-week.mjs and qa/folders.mjs use "New page" (would be renamed "New note").
- Lost if cut / what does it instead: nothing: "Quick capture" stays; "New note" makes the page.
- Defence (Q6): note, page and capture are the app's kinds; "i see all of them as notes". Today "New note" does not even make a note page, it opens the box.
- Verdict: Fold into "Quick capture", "New note" (the page) and "New note in a small window"; rename in two probes.

### "Create more" switch and ⌥C beside ⌥⌘↵  (existing D2)
- Where: the switch on every quick capture (App.tsx:3119-3127), ⌥C (App.tsx:1782-1795, shortcuts.ts:133), ⌘K line (App.tsx:2582); ⌥⌘↵ "Send, and keep quick capture open for the next" (shortcuts.ts:127).
- Cost to keep: about 30 lines. Tests: none in standing probes.
- Lost if cut / what does it instead: a mode that keeps the box open; ⌥⌘↵ does it per send.
- Defence (Q2): a switch in plain sight on the smallest window, for what one key already does.
- Verdict: Fold into ⌥⌘↵ (about 30 lines).

### Quick capture ⋯ rows that repeat Settings  (existing D3)
- Where: App.tsx:2701-2715: "Hide buttons", "Vim keys", "Close when you click away", "Show in screen recordings", "Show private titles" (plus 'sounds' and 'theme' at :2699-2700).
- Cost to keep: 7 rows. Tests: none.
- Lost if cut / what does it instead: each is in Settings and ⌘K.
- Defence (Q5): a menu in a small window with Settings copied into it.
- Verdict: Cut those rows; keep "Word count", the small window's three and "Window" (about 7 lines).

### Quick capture ⋯ "Raw data" ⌘E  (NEW)
- Where: App.tsx:2717, "The note as JSON, for the technical".
- Cost to keep: the row and the JSON view in App.tsx. Tests: none.
- Lost if cut / what does it instead: seeing a note's stored JSON; "Copy as Markdown" ⇧⌘C and the note's Export give readable copies.
- Defence (Q4, Q5): a developer tool in the person's menu.
- Verdict: Cut.

### Menu bar icon: "Import ›" and "Time gone ›"  (existing D4)
- Where: IDX:5803-5812 ("Time gone") and :5827-5835 ("Import"); also File > Import (app-menu.ts:78-84), Settings and ⌘K.
- Cost to keep: about 20 lines here (Time gone's 100 lines go with C20). Tests: the tray menu is read by probes only through trayMenu (none name these rows).
- Lost if cut / what does it instead: File > Import and Settings > Import.
- Defence (Q5): the tray menu reaches 17 rows; import is a once-a-year act.
- Verdict: Cut both (about 20 lines).

### Keys from anywhere for stickies: ⌃⌥⌘N, ⌃⌥⌘T, ⌃⌥⌘H  (existing D5)
- Where: IDX:7866-7869; the menu bar's "Sticky notes" submenu has show, tidy and the fold lines (IDX:5843-5856).
- Cost to keep: 2 global chords. Tests: test/sticky-menu-icons.test.ts names the fold line (stays in the menu).
- Lost if cut / what does it instead: tidy and fold by key; both stay in the menu bar's Sticky notes menu.
- Defence (Q5): three keys taken from every app on the Mac for one feature.
- Verdict: Keep ⌃⌥⌘N; cut ⌃⌥⌘T and ⌃⌥⌘H as global keys (2 lines and two ? sheet rows).

### G U and G + both open Tasks, Upcoming  (existing D6)
- Where: lib/shortcuts.ts:80 and :86.
- Cost to keep: 1 row and its handler. Tests: none.
- Lost if cut / what does it instead: G U.
- Defence (Q2): two keys, one page.
- Verdict: Cut G +.

### ⌘L and ⌥⌘4 both make a checklist; ⌃F and ⌘F both find  (existing D7)
- Where: lib/shortcuts.ts:176-177 and :149-150. ⌘L also means "Unlock to edit" in Reading (:300), and ⌃F is Vim's page down.
- Cost to keep: 2 rows. Tests: none.
- Lost if cut / what does it instead: ⌥⌘4 and ⌘F.
- Defence (Q2, Q3): spare names for one act, each clashing with another meaning of the same key.
- Verdict: Cut ⌘L (checklist) and ⌃F (find).

### Throwing quick capture to an edge: ⌃⌥← → ↑ ↓, ⌃⌘C, and the ⌘ two-finger flick  (existing D8)
- Where: lib/shortcuts.ts:107-110 and :121; App.tsx:1663-1738; IDX:4071. The flick cost quick capture its two-finger swipe back and forward (App.tsx:1527). ⌃⌘C also means "Selected words: a capture" in a note (shortcuts.ts:143).
- Cost to keep: about 80 lines in App.tsx and the main handler (throwSpot stays; step-aside uses it, IDX:4173). Tests: none.
- Lost if cut / what does it instead: placing the box by key; dragging it and "Where quick capture appears" (SV:938) remain.
- Defence (Q5): five keys and a gesture to place a window, and the gesture already pushed out a more common one.
- Verdict: Cut (about 80 lines); swipe back and forward can come back.

### ⌘O does two things in the main window  (NEW)
- Where: lib/shortcuts.ts:133-134: the open note to its own window, or, with no note open, a search to open a page here. ⌘P (:41) "Open a note by name" and ⌘K (:40) do the second.
- Cost to keep: the second meaning's branch. Tests: none.
- Lost if cut / what does it instead: ⌘P.
- Defence (Q3, Q7): one key whose result depends on what is in front; the person cannot predict it.
- Verdict: Fold: ⌘O only moves a note to its own window; opening by name is ⌘P.

### ⌘K "Gallery wall" and "Gallery wall of this folder"  (existing D9)
- Where: home.tsx:2845-2848, only from ⌘K; h/gallery-wall.tsx 104 lines, gallery-wall.css 139.
- Cost to keep: about 250 lines. Tests: qa/windows-walk.mjs:407-410 (a step to remove).
- Lost if cut / what does it instead: pictures hung on a painted wall; Files (G ,) lists every picture.
- Defence (Q4, one-row rule): decoration reachable from one ⌘K line.
- Verdict: Cut (about 250 lines).

### ⌘K "Open the “What” note" ⌥⌘W  (existing D10)
- Where: home.tsx:2862, :1351-1360, :1941-1946; lib/what-note.ts 23; caretAsked in h/items-view.tsx:17.
- Cost to keep: about 45 lines and a key. Tests: none.
- Lost if cut / what does it instead: a special pinned page; any page can be pinned in Favorites.
- Defence (Q2, Q6): an app kind ("the What note") for what a favorite already is.
- Verdict: Cut (about 45 lines).

### ⌘K "Open my playbook" and the Season page's playbook  (existing D11)
- Where: home.tsx:2733; lib/playbook.ts 94; h/season.tsx:122-172.
- Cost to keep: about 145 lines. Tests: none (labels-whole.mjs's "playbook" is the repo folder, not this).
- Lost if cut / what does it instead: a made-for-you note "How I work"; any note can be a favorite.
- Defence (Q2, Q6): another special note kind.
- Verdict: Cut (about 145 lines).

### ⌘K "Everything rated"  (existing D12)
- Where: home.tsx:2720; h/rated-view.tsx 57; goes with "Rate it" (h/rate-it.tsx 66, B1).
- Cost to keep: about 125 with Rate it. Tests: qa/week-walk.mjs:233 rates a gem and finds it there (a step to remove).
- Lost if cut / what does it instead: goes with B1's cut.
- Defence (Q5): a page for a feature proposed for cutting.
- Verdict: Cut with B1.

### ⌘K "Your reader card" and "Try a celebration"  (existing D13)
- Where: home.tsx:2856, :2737.
- Cost to keep: 2 lines. Tests: none.
- Lost if cut / what does it instead: they go with C23 and C11; "Try a celebration" stays in Settings beside "Celebrate milestones".
- Defence (Q4, Q5): one-row doors to decoration.
- Verdict: Cut "Your reader card"; keep "Try a celebration" only in Settings.

### Dock and tray "Show sticky notes" beside the key and ⌘K  (existing D14)
- Where: IDX:5676 (Dock), :5846 (tray), ⌃⌥⌘N, ⌘K lines.
- Verdict: Keep, dropped from the list. ⌘K is where every action lives by design, and the Dock and menu bar are the Mac's own places for a desktop feature; none of them crowds a page.

---

## Counts

- Existing in share B: 40 (C 25, D 15). Written up here: 39; C18 (two rows named "Style") is unchanged from the first list and not re-argued.
- Existing kept as cut, fold or rename: 37 of the 39 (94.9%); six of them narrowed (C3 loses "Progress bars", "Paper" and three more; C9 leaves the cinematic sounds to the owner; C15 and C16 lose "Sidebar style", an owner ask; C22 corrected to one value set twice; C23 keeps the card in the welcome and digest).
- Existing dropped: 1 (D14, kept: ⌘K holds every action by design, and the Dock and menu bar are the Mac's places). Left to the owner: 1 (C24, direction call, as before).
- New found: 18 (marked NEW above): 13 in Settings, 5 in menus and keys.
- Lines of code the cuts and folds would remove, adding the per-item counts above: about 3,450, not counting the second drawings of the frame looks spread through other files. With site blocking (C24, the owner's call): about 4,630. Biggest: Celebrations and Giphy 660, the Layout frame rows about 385 in Settings, Page previews 310, Gallery wall 250, Time gone 160, Playbook 145, the tab-row sound switch 140, the reader card's ledger 135.
- Tests touched (steps to change or remove; none to add): qa/folders.mjs:565, qa/settings-walk.mjs:82-85 and :305-320, qa/windows-walk.mjs:407-410, qa/week-walk.mjs:233, "New page" renamed in qa/first-week.mjs and qa/folders.mjs; test/moment-source.test.ts deleted with Giphy; with site blocking, test/site-allow-only.test.ts and test/site-hosts.test.ts.


## Part C: sidebar, lists, Home, Feed, Review, reading and time


Paths: `home.tsx` = src/renderer/src/home.tsx (the main shell, not a file under h/); `h/` = src/renderer/src/components/haligtree/; `pdf/` = src/renderer/src/components/pdf/; `lib/` = src/renderer/src/lib/; SV = h/settings-view.tsx. "Tests" = a hit in the 53 standing probes (qa/standing.txt) or test/*.test.ts, by grep on the label or file name. "none" means no running test names it, so cutting it breaks no test. Line counts are whole files (wc -l) or the exact ranges named, every range opened; what was not counted is said so in its row.

## E. Sidebar, tabs and lists

### Sidebar empty-space menu and the book menu carry the same rows  (existing E1)
- Where: right-click the sidebar's empty space or the ribbon (`spaceMenu`, home.tsx:2502-2535; attached at home.tsx:2537, :3007, :3120); click the book button at the sidebar's foot (home.tsx:3660-3754). Both hold: New book…, colour, Rename…, Customize sidebar…, Sidebar Left/Right, Sidebar style Inset/Island, Import ›, Safe mode, Blurring, Tidy stickies, Keyboard shortcuts, Show the welcome again, the sandbox rows, Settings. That is 15 rows twice.
- Cost to keep: the space menu is 34 lines (home.tsx:2502-2535); the book menu 95 (home.tsx:3660-3754). Counted, the rows the space menu would give up: home.tsx:2505 (New book), :2507-2512 (colour, Rename), :2519-2534 (Import, Safe mode, Blurring, Tidy stickies, Keyboard shortcuts, welcome, sandbox, Settings) = 23 lines. Settings: none of their own; tests: none name the space menu (the folders probe checks only that a right-click gives a menu, work-waiting.md:655).
- Lost if cut / what does it instead: nothing is lost; every row stays in one of the two. The owner asked for a menu on the sidebar's empty space ("why the heck cant i right click on the side bar", work-waiting.md:655) and asked for "Sidebar style" in it (home.tsx:2516), so the space menu stays.
- Defence (Q5): a right-click is meant to be the short menu for the spot you clicked. Here it is a full copy of the book menu, 15 rows, so the "menus rarely need to be this thick" test fails twice. Keep the sidebar rows (New page, New folder, Customize, side, style) in the space menu and the book things (books, colour, Rename, Import, Safe mode, sandbox, welcome, Settings) in the book menu.
- Verdict: Fold. Removes 23 lines from the space menu. The "Mistakes Not to Repeat" page's rule "one thing, one source" (two menus for one spot call one function) backs this.

### Journal's "Week", "Month", "Year" rows under Journal in the sidebar  (existing E2)
- Where: sidebar, under Journal (`JOURNAL_SCALES`, h/places.tsx:103-108); also G K, G M; every period page has its own Day / Week / Month / Year switch (h/periods-view.tsx:60).
- Cost to keep: 30 lines: h/places.tsx:102-108 (7), home.tsx:1388 (1), :2290 (1), :2299 (1), :3059-3061 (3), :3078 (1), :3206-3221 (16, the rows themselves); tests: week-walk reaches the Week page, by which door was not checked.
- Lost if cut / what does it instead: one click to the Week page from the sidebar. The page switch at h/periods-view.tsx:60 and G K do it.
- Defence (Q2): the "What the Pictures Check" page names this as its duplication case. Three rows in the sidebar that open one page already reachable from its own tabs.
- Verdict: Cut.

### Three homes for places: sidebar rows, the ribbon, the top tabs  (existing E3)
- Where: ribbon in the "Notes first" look (home.tsx:2536), top tabs (`topTabs`, home.tsx:2554-2583); "Move to ribbon / sidebar / top" on every place and group heading (h/place-homes.tsx:106-112, used in home.tsx:3322-3336).
- Cost to keep: 36 lines for the top as a home: home.tsx:1680 (`topOpen`), :2554-2583 (`topTabs`, 30), h/place-homes.tsx:34-35 (`TOP_MOST`), :82-83 (`FULL`, `full`), :91 (the "top is full" refusal); the "top" branches inside shared lines are left; tests: none drive the top tabs (the "ribbon" hits in gestures, start-fresh and slash-every are the PDF bookmark ribbon).
- Lost if cut / what does it instead: places as icon tabs over the sidebar. The owner already judged this: h/place-homes.tsx:43-46 records that five tabs over the sidebar "were tried on 5 Dec and dropped" in their words, "this experiment may have failed, lets try just having them on the ribbon too". Only Writing keeps the top by default, and a single tab is never drawn as tabs (:46, :51). The ribbon is kept: the owner fixed its hide on 9 Dec (work-waiting.md:1356-1363), so they use it.
- Defence (Q2, Q5): the owner already called the top tabs a failed experiment, yet "Move to top" is still offered on every place's menu, with a "The top holds five" refusal. Cutting it takes one row off every place menu.
- Verdict: Cut the top as a home (keep Writing's own header). Removes 36 lines.

### "Start a list ›" with eight ready-made lists on Gems  (existing E4)
- Where: right-click Gems in the sidebar (list at home.tsx:458-460: Overheard, Random research, Interesting names, Scents…); ⌘K "Start a list: NAME" (home.tsx:2780); the page tip in lib/page-tips.ts:19 sends newcomers there.
- Cost to keep: 21 lines: home.tsx:455-472 (the eight lists and `startList`, 18), :2780-2781 (⌘K, 2), :3041 (the menu row, 1); plus the tip in lib/page-tips.ts:19; tests: none.
- Lost if cut / what does it instead: a page named "Scents" with an emoji. "New page" in the same menu makes one in one step.
- Defence (Q4, Q5): seed content behind a menu row; the person has to remember it is there to use it, and then types the same name they would have typed. Fix the tip in page-tips.ts:19 with it.
- Verdict: Cut.

### Display "Sections as: Islands / One list"  (existing E5)
- Where: the Display popover (h/display.tsx:757), offered only on some lists (display.tsx:630, captures-view.tsx:1390).
- Cost to keep: 18 lines: h/display.tsx:75-76, :628-633, :755-761; h/captures-view.tsx:1390-1391; h/card-browser.tsx:699 (the "One list" drawing inside each list is not counted); a setting per list; tests: none (the study-ai hit is an unrelated word).
- Lost if cut / what does it instead: the choice to draw grouped rows as one list. "View as" (four looks, display.tsx:765) already changes how the list is drawn.
- Defence (Q3, frame rule): the person cannot tell what "Islands" means before trying it, and it only changes the frame round the rows.
- Verdict: Cut; keep Islands (the app's own grouping rule, AGENTS.md "Island").

### "Pair two at random" on Gems  (existing E6)
- Where: Gems' toolbar only (h/items-view.tsx:853).
- Cost to keep: 17 lines: h/items-view.tsx:584 (its state), :853 (the button), :895-909 (the pair drawn over the list); tests: none.
- Lost if cut / what does it instead: two random gems side by side. ⌥⌘J "A random note" and the Feed's "Connect" insight card (h/feed-view.tsx:1029) do the same kind of chance meeting.
- Defence (Q2): a whole toolbar button for a rare game, on the page people use most for keeping. It fits the "too many things" person, so fold it, do not lose it.
- Verdict: Fold into the Feed's "Connect" card.

### Different names for one container: folders, groups, collections, study sets, projects  (existing E7)
- Where: Books' "New collection" (h/reading/all-tab.tsx:78), Review's "Save as a study set…" (h/deck-shelf.tsx:171).
- Cost to keep: n/a; tests: reading-everyday makes and fills a collection.
- Lost if cut / what does it instead: Books' collections came from the owner's own Apple Books reference ("My Collections", work-waiting.md:355) and were rebuilt to it on 13 Dec (work-waiting.md:265).
- Defence: collections are owner-led, so this one is dropped. Study sets are handled under G8 on their own.
- Verdict: Keep (dropped from the list): owner-led design.

## F. Inbox, Home, Feed, Queue, search and recent

### Inbox "Graph"  (existing F1)
- Where: the Inbox toolbar, "Graph" / "Back to the list" (h/captures-view.tsx:672-676), drawn at :760.
- Cost to keep: 231 lines: h/inbox-graph.tsx whole (225), h/captures-view.tsx:672-676 (5), the guard in App.tsx:1722 (1); tests: none (the keep-walk and together-actions hits are other uses of "graph").
- Lost if cut / what does it instead: captures as dots round their tags, this week or month. The Map (G X) draws notes and tags as dots already, with "Tags as dots" (h/map-panel.tsx:66).
- Defence (Q2): a second map that shows a slice of the first. One map with an "Inbox only" filter is the same thing in one place.
- Verdict: Fold into the Map as a filter. Removes 231 lines.

### "Resolve" beside "Archive" and "Leave it open"  (existing F2)
- Where: Inbox bar "Resolve" (h/captures-view.tsx:696), the capture exit (lib/capture-links.tsx:81, key R), "Archive" on every menu (lib/one-or-many.ts:41), and the Deciding keys R, A, O, C side by side (lib/shortcuts.ts:331-336).
- Cost to keep: 0 lines to save, a rename; tests: many probes press Resolve (start-fresh, together-actions, sandbox-works), so the rename touches them.
- Lost if cut / what does it instead: nothing; Resolve's own tip says what it is: "Done with it: out of the Inbox, still there with “Show dealt with too”". Archive's: "kept, out of sight, found again in Archived". Two ways to say "keep it, hide it".
- Defence (Q3): the Deciding sheet offers four answers for "done with it but keep it" (Resolve, Archive, Leave it open, Not this week). The person needs a sentence each to tell them apart, which is the owner's own test.
- Verdict: Fold Resolve into Archive (or rename Resolve "Done with it"). Owner to pick.

### Inbox exits named for the app's kinds  (existing F3)
- Where: lib/capture-links.tsx:76-86 ("Save as a gem", "Move to Writing", "Start an open question from this"), the same in the Deciding keys (lib/shortcuts.ts:329-333).
- Cost to keep: 0 lines, a rename; tests: none name "Save as a gem".
- Lost if cut / what does it instead: n/a.
- Defence (Q6): "i see all of them as notes". The exits ask the person to know gem, Writing and question to sort one note. Name the outcome: "Keep it to see again", "Write it out", "Keep wondering about it".
- Verdict: Rename.

### "Mark it done" beside "Resolve" on the Inbox bar  (existing F4)
- Where: h/captures-view.tsx:686-689.
- Cost to keep: n/a.
- Lost if cut / what does it instead: the code shows it only when a task is among the picked rows (`picks.some(... 'open')`, :686), with the tip "Every picked task, done". It ticks tasks; Resolve files notes. They do not show for the same row.
- Defence: it fails no question once read in the code. The real confusion is Resolve itself, already in F2.
- Verdict: Keep (dropped): the first pass misread it.

### Feed "Less of this" twice on one post  (existing F5)
- Where: the post's × "Show less like this" (h/feed-view.tsx:823) and the post's ⋯ menu row (h/feed-view.tsx:714); defined once at :198.
- Cost to keep: 1 line (feed-view.tsx:714); tests: test/feed-mattered.test.ts tests the fade itself, not which button.
- Lost if cut / what does it instead: the × does it.
- Defence (Q2, Q5): the first pass thought the reaction row held it; it does not. It is the ⋯ menu that repeats the ×.
- Verdict: Cut the ⋯ row only.

### Feed's "Reading" tab  (existing F6)
- Where: Feed tabs Notes / Reading / Liked (h/feed-view.tsx:248); the tab is h/feed-reading.tsx (All, Unread, Saved, History, sorts).
- Cost to keep: 229 lines (h/feed-reading.tsx whole); tests: none name it (the hits are other uses of "Reading").
- Lost if cut / what does it instead: your saved web pages as a list with Unread and History. Queue (G B) is the "to read next" list with a Read list (h/queue-view.tsx:388-406); Books has Want to Read.
- Defence (Q2): three "to read" lists in three places; the Feed is for things coming back, not a reading list.
- Verdict: Fold into Queue (Unread = the Queue, History = its Read list). Removes 229 lines (the tab's entry in feed-view.tsx:248 shrinks, not removed).

### Feed "Share to Twitter" and "Save as image…"  (existing F7)
- Where: a Feed post's ⋯ menu (h/feed-view.tsx:722-723); the digest's "Copy page" (h/wrap-story.tsx:1328), "Save page…", "Share…"; the note's "Share as picture…".
- Cost to keep: 17 lines: h/feed-view.tsx:722-723 (the two rows), :728-735 (`cardOf`, `saveImage`), :736-742 (`shareX`); plus the main-process `feed:save-image` and `feed:share-x` handlers (not counted); tests: feed.mjs uses them.
- Lost if cut / what does it instead: a post as a picture. The note's "Share as picture…" makes the same picture from the note itself.
- Defence (Q5): two rows to share one private note from a Feed menu; a commonplace book is private first. "Share to Twitter" also names an outside app in the UI.
- Verdict: Fold into one "Share as picture…". The digest's share stays (owner-led digest).

### Ten ways to go through the pile  (existing F8)
- Where: Inbox "Go through…" (Tidy recent captures, Decide what to keep, Read through; h/captures-view.tsx:669 `GoThrough`), "Sort out the Inbox" and "Brain dump" (Brain dump h/sort-out.tsx:24-329, Sort out the Inbox :330-487), Read through sort mode (h/read-through.tsx:1117), Gems' "N to sort" (h/kept-groups.tsx:969-979), "Let go" monthly (h/let-go.tsx).
- Cost to keep: "Sort out the Inbox" is h/sort-out.tsx:330-487 (`SORT_MINUTES`, `WAYS`, `guess`, `InboxSort`, 158 lines; the file's first 329 lines are Brain dump, which stays); "Let go" is h/let-go.tsx (86 lines, offered on the month page, periods-view.tsx:620); tests: keep-walk and line-tasks drive sort-out; the "let go" hits are other phrases.
- Lost if cut / what does it instead: each is a pass through notes. Deciding (one card at a time with keys) covers sort, tidy and decide.
- Defence (Q2, Q3): a newcomer meets ten names for "go through my notes" and cannot tell Tidy from Decide from Sort out. Keep one quick pass (Deciding) and Brain dump (it splits a pasted page into lines, which nothing else does); fold Sort out the Inbox (sort-out.tsx:330-487) and Let go into it.
- Verdict: Fold into two. Removes 244 lines (sort-out.tsx:330-487 and let-go.tsx).

### Four lists of "opened lately"  (existing F9)
- Where: the Recent page (h/recent-view.tsx, 89 lines), the sidebar's Recent group, the Recent panel and "All history" ⌥⌘Y (h/recent-panel.tsx, 248 lines), Back's hold menu, and the "Recent" island in Details (h/recent-island.tsx, 82 lines, used by captures-view, items-view, recent-view, recent-panel).
- Cost to keep: the Details island is h/recent-island.tsx (82 lines); "All history" is `HistoryPanel`, h/recent-panel.tsx:190-248 (59 lines); tests: week-walk opens the recent panel.
- Lost if cut / what does it instead: the island lists what you opened lately inside a note's Details. The sidebar's Recent group shows the same list one glance away.
- Defence (Q2): four lists, one idea. Cut the Details island, fold "All history" into the Recent page.
- Verdict: Fold. Removes 141 lines (the island and `HistoryPanel`).

### Feed vs Home  (existing F10)
- Where: Home's 11 shelves (h/home-view.tsx:578-1199) and the Feed (h/feed-view.tsx, 1,748 lines).
- Cost to keep: both large; tests: feed.mjs and walk-first.
- Defence (Q2): both answer "what comes back today". It is a direction call, not fat.
- Verdict: Owner's call (unchanged).

### Feed "Liked" tab's charts  (existing F11)
- Where: Liked tab side column, the weeks strip and "What you keep liking" (h/feed-liked.tsx:235-317).
- Cost to keep: 85 lines: `WeekStrip` h/feed-liked.tsx:235-281 (47), `LikedSideColumn` :282-317 (36), their two uses at :163 and :169; tests: test/liked-years.test.ts tests the list's years, not the chart.
- Lost if cut / what does it instead: a chart of your likes per week. The list of liked posts stays.
- Defence (Q4): a chart about pressing a heart. It helps nobody read, write, find or remember.
- Verdict: Cut the strip and the side column; keep the list.

### Three dials for how often a note comes back  (existing F12)
- Where: the hint card in quick capture: thumbs up "Worth keeping: save it as a gem" and thumbs down "Not this one: show it less often" (components/hint-card.tsx:211-212, keys ⌃⇧↑ ⌃⇧↓ at :190-193); the Feed's "Like" / "Less of this" (h/feed-view.tsx:195-198); "Comes back" in a note's Details.
- Cost to keep: n/a.
- Lost if cut / what does it instead: read in the code, the thumbs up is not a rate dial: it saves the hint as a gem (:211). The card lives in quick capture, where neither the Feed nor Details is on show, so the thumbs are the only way to answer a hint where it appears.
- Defence: each control answers the thing where the person meets it; none repeats another on the same screen.
- Verdict: Keep (dropped): the first pass misread it.

## G. Review and study

### "Why is it so? Because…" under every answer  (existing G1)
- Where: the Review card after a grade, on every card with no "why" yet (h/review-view.tsx:1425-1445).
- Cost to keep: 33 lines (h/review-view.tsx:1429-1461, the empty field; what it saves is "Behind the answer", shown at :1412-1422, which stays); tests: test/study.test.ts names "because" (check before cutting).
- Lost if cut / what does it instead: a line shown behind the answer next time. A gem's "Behind the answer" (h/items-view.tsx:1527) and a card's thought (; key, review-view.tsx:634) already hold a line of why.
- Defence (Q1, Q2): an empty field under every answer is the owner's own example of a chore ("another thing ill have to do"). It shows on every card, every day.
- Verdict: Cut the field; keep showing a "why" already written.

### "How much did you remember" self-score after a session  (existing G2)
- Where: the end of a review session (h/review-view.tsx:1291).
- Cost to keep: 82 lines (h/recall-score.tsx whole) plus 1 line; tests: none.
- Lost if cut / what does it instead: a score you give yourself. Your grades already say it, and Study stats shows "Remembering" (h/study-stats.tsx:28).
- Defence (Q1, Q2): asks the person to grade what they just graded.
- Verdict: Cut. Removes 83 lines.

### A tag's "Manage" tab repeats "Deck settings…"  (existing G3, with NEW state row)
- Where: a tag's page, Manage tab: "Learning / Maintaining / Paused" (h/tags-view.tsx:317-319), card order "Usual / Exact" (:337), "New cards a day for #TAG" (:344-350), "How much to remember" (:357-361); the same three in the deck menu's "Deck settings…" (h/deck-shelf.tsx:748, :801-814).
- Cost to keep: 47 lines in h/tags-view.tsx: the Learning / Maintaining / Paused chips :312-324 (13) and typed answer, new cards a day, how much to remember :331-364 (34); tests: none name the Manage tab.
- Lost if cut / what does it instead: nothing; a deck is a tag, and Deck settings holds the same knobs. "Paused" matches the deck's "Hold new cards".
- Defence (Q2, Q3): one setting in two places, and the person cannot tell whether the tag's or the deck's wins.
- Verdict: Fold into Deck settings; the Manage tab keeps a link to it.

### "Practise" means three things  (existing G4)
- Where: Review's "Practise" rounds (h/review-view.tsx:1085), Practices, a timed routine (h/practices-view.tsx, h/practise-it.tsx:13-17), "Practise it" on a routine.
- Cost to keep: 0 lines, a rename; tests: review-walk, study, week-walk, test/practices.test.ts use the word.
- Defence (Q3): one word, three features.
- Verdict: Rename Review's rounds "Extra rounds".

### "Study this" on a gem makes a task  (existing G5)
- Where: kept panel (h/kept-panel.tsx:113), asks "When will you study it?"; also the gem page (h/items-view.tsx:1787).
- Cost to keep: 0 lines; tests: none.
- Defence (Q3): beside "Test me on this" (which makes a card), "Study this" reads as the same. It makes a dated task.
- Verdict: Rename to "Plan to study it".

### Review "Finish: Satin / Paper", in Settings and on Review's bar  (existing G6)
- Where: SV:1398 and Review's toolbar (h/review-toolbar.tsx:24-60).
- Cost to keep: 47 lines: h/review-toolbar.tsx:23-66 (`Finish`, `FINISHES`, `wearFinish`, `FinishPick`, 44) and SV:1397-1399 (3); the CSS for the satin look is not counted; a setting (`reviewFinish`); tests: none (the "satin" hit is another test's word).
- Lost if cut / what does it instead: a second look for the card's surface.
- Defence (Q4, frame rule): a setting about the frame, offered twice, once right where you study.
- Verdict: Cut; keep one finish.

### "Show decks as" shelf or list  (existing G7)
- Where: Decks tab (h/deck-shelf.tsx:203), and "See every deck in the List" (:279).
- Cost to keep: 9 lines: h/deck-shelf.tsx:202-208 (the switch) and :278-279 ("See every deck in the List"); the list look's own drawing is not counted; tests: none.
- Defence (Q5, frame rule): two drawings of one list; the All cards tab is already the list.
- Verdict: Cut; keep the shelf.

### "Save as a study set…"  (existing G8)
- Where: a deck's menu (h/deck-shelf.tsx:171), its own menu (:489-498).
- Cost to keep: 32 lines: `StudySets`, h/deck-shelf.tsx:486-516 (31), and the menu row at :171 (1); `saveSet` not counted; tests: none.
- Lost if cut / what does it instead: a named set to study for an exam. A tag's "Exam date…" (h/tags-view.tsx:16-19) already marks what you study for a date.
- Defence (Q2, Q6): a third container beside decks and tags.
- Verdict: Fold into the tag's exam date.

### "Learn Haligtree in Review"  (existing G9)
- Where: the offer button (h/study.tsx:455-466), toast "N cards about Haligtree are in Review".
- Cost to keep: 106 lines: `LearnOffer`, h/study.tsx:442-467 (26); its import and use in h/getting-started.tsx:12, :150 and h/powers-view.tsx:21, :156 (4); src/main/learn-deck.ts whole (54); the `learn:add` and `learn:undo` handlers, src/main/haligtree.ts:4438-4459 (22); tests: none.
- Lost if cut / what does it instead: cards about the app mixed into your own study. The "What Haligtree can do" page and the tour teach the app.
- Defence (Q6): the app's help sitting in the person's own Review queue.
- Verdict: Cut.

## H. Reading

### PDF "Laser pointer"  (existing H1)
- Where: PDF tools menu (pdf/pdf-reader.tsx:1337), a toolbar button (:1405), key L.
- Cost to keep: 100 lines: pdf/laser.tsx whole (88) and 12 in pdf/pdf-reader.tsx (:11, :684-686, :1208, :1210, :1337, :1405-1407, :1540, :1686); tests: none.
- Lost if cut / what does it instead: a red dot for presenting. The reader is for one person.
- Defence (Q4, Q5): a presenting tool in a private reader, with its own toolbar button.
- Verdict: Cut. Removes 100 lines.

### #book tag's fields  (existing H2)
- Where: components/capture-kinds/kind-fields.ts:79-83.
- Defence: a paper book has no other home; the Books page only holds files.
- Verdict: Keep (dropped) until Books can hold a book without a file.

### Seven places for figures  (existing H3)
- Where: Books "Reading stats" (h/reading-stats.tsx, 77), Study stats, focus stats (h/focus-stats.tsx, 554), Stats' three tabs, "More stats" (h/more-stats.tsx, 166), "Writing stats" (h/writing-stats.tsx, 64).
- Cost to keep: a move, not a cut: h/reading-stats.tsx 77, h/more-stats.tsx 166, h/writing-stats.tsx 64 lines would become tabs of the Stats page. Lines removed: 0 (counted in the total as 0); tests: none name them.
- Defence (Q2): figures scattered across seven places; one Stats page with a tab per area.
- Verdict: Fold. 0 lines removed (moved).

### PDF View menu: "Only this page in colour" and "Page strip in Details"  (existing H4)
- Where: pdf/pdf-reader.tsx:1276-1303; pdf/pdf.css:1321; pdf/pdf-rail.tsx:38.
- Cost to keep: 24 lines: pdf/pdf-reader.tsx:250-251 (two states), :1293-1304 (the two menu groups); pdf/pdf-rail.tsx:38-39; pdf/pdf.css:1320-1327 (the grey rule); the two small hooks behind the states are not counted; tests: reading-everyday touches the strip.
- Defence (Q5, frame rule): how a strip of thumbnails is drawn.
- Verdict: Cut both; keep the plain strip.

### "Reader card"  (existing H5)
- Where: Settings "Reader card" (SV:1567); a badge on the shelf.
- Cost to keep: 539 lines: h/reader-card.tsx whole (538) and its Settings row (SV:1567); a setting; tests: settings-walk names it.
- Lost if cut / what does it instead: a drawn card with your reading milestones. Reading stats has the counts.
- Defence (Q4): decoration with a 538-line drawing, shown as a badge.
- Verdict: Cut (with the settings-walk step).

## I. Time

### Week page asks the same thing in several places  (existing I1)
- Where: Week page "Summary" ("How did the week go, in a sentence or two?"), "Theme" (h/periods-view.tsx:485-488) and "Wins" ("What went well, big or small"), "What failed", "What I learned", "Next time", "Intentions for next week" (:499-503); Close the week's "What went well", saved into the week's Summary (h/close-week.tsx:118, :182-195), and "The one thing for next week", saved as next week's Theme (:118, :228-231); the digest's "Your one thing for next week?", sent to Tasks.
- Cost to keep: 2 lines to fold (periods-view.tsx:499 "Wins" and :503 "Intentions for next week"); the digest reads `wins` (h/wrap-story.tsx:236, :331) and would read Summary alone; tests: week-walk.
- Lost if cut / what does it instead: "Wins" is answered by Summary, which Close the week already fills from its "What went well" (close-week.tsx:195 says "Kept as the week's summary, on its page"). "Intentions for next week" is answered by next week's Theme, which Close the week fills from "The one thing for next week". Nothing a person writes loses its place.
- Defence (Q2, Q3): the question "what went well" is asked twice, and its answer lands in the field named "Summary" while the field that says "What went well" is "Wins". Next week's plan has three homes. The person cannot tell which one counts.
- Verdict: Fold "Wins" into Summary and "Intentions for next week" into next week's Theme. Removes 2 lines.

### "The year in forty questions"  (existing I2)
- Where: the Year page, under the year's marked days (h/periods-view.tsx:673-674), drawn by `YearQuestions` (:688-713) from `YEAR_QUESTIONS` (:680-686): four tabs of ten, "Looking back", "What you thought", "How the days went", "What comes next".
- Cost to keep: 36 lines (periods-view.tsx:673-674 and :680-713); forty saved fields per year; tests: none (the goal-days hit is "Forty days", another thing). Nothing else reads the answers: `YEAR_QUESTIONS` is used only in periods-view.tsx.
- Lost if cut / what does it instead: forty prompts to look back on a year. The year's digest (opened on Home from 20 December, everything-it-does.md, Digest) already looks back over the year from what was kept, and the year page's marked days (:672) hold its moments.
- Defence (Q1): forty empty fields is the largest single chore in the app. Correction to the first pass: the four "Looking back" titles are not four questions above the forty; they are the forty's own four tabs. So "cut to the four" does not exist.
- Verdict: Cut, or keep only the first tab's ten ("Looking back"). Removes 36 lines if cut.

### Month page "Focus" and "Intentions for next month"; "Season" used twice  (existing I3, with NEW name clash)
- Where: Month page "Focus" ("Looking ahead: where to put your energy this month"), "Season of life" ("Looking back"), "Intentions for next month" (h/periods-view.tsx:610-615), with a filled-in example of the first two (:591-604). "Season of life" is also the month's headline (:588-590). Habits have their own "seasons" with "What mattered most this season" (h/season.tsx:129).
- Cost to keep: 2 lines to fold (:610-611, "Focus"); tests: none.
- Lost if cut / what does it instead: "Focus" (what to put energy into this month) is the answer last month's "Intentions for next month" already wrote, and the comment at :614 says intentions "show at the top of next month's page". "Season of life" stays: it names the month.
- Defence (Q2, Q3): two fields for this month's plan, one written last month and one this month. And "season" means a month's story on the Month page and a run of habits in Habits; a person meeting both cannot tell they differ.
- Verdict: Fold "Focus" into "Intentions for next month" (2 lines); rename the habits' season ("Habit round") or the month's ("The month's story").

### "Today by the hour" and "The day, hour by hour"  (existing I4)
- Where: `DayTimeline`, at the top of today's Journal page only (h/day-timeline.tsx:14-17); `DayLog`, shown on a day page only when the day is not today (h/day-view.tsx:210, `day !== today`).
- Cost to keep: n/a.
- Lost if cut / what does it instead: they never show on the same page. Today shows events and focus sessions ahead and now; a past day shows what was captured, resolved, studied, done and planned (h/day-log.tsx:22-28).
- Defence: no question fails once the code is read: one is for today, one for days gone.
- Verdict: Keep (dropped): the first pass misread it.

### Week page "In black and white"  (existing I5)
- Where: the Week page's "More for this week" ⋯ (h/periods-view.tsx:299); greys the week's pictures (h/week-atlas.tsx:50, h/haligtree-editor.scss:336-339).
- Cost to keep: 4 lines; tests: together-looks.
- Lost if cut / what does it instead: the week's pictures in grey.
- Defence: the owner used it and reported it broken on 14 Dec ("a painted Mona Lisa said “In black and white” and stayed in colour", haligtree-editor.scss:334-335), and did not ask to remove it.
- Verdict: Keep (dropped): the owner uses it.

### Five ways to prioritise a task  (existing I6)
- Where: priority 1 to 4 (task menu swatches, h/tasks-view.tsx:1009); "One big thing" / "Do this first today" (:240-245, :985); "1-3-5" grouping (:1449-1457); "Top tasks" slots (:2175, Settings › Top tasks); the Eisenhower matrix (h/matrix-view.tsx, 475 lines, G Q).
- Cost to keep: not counted (owner's call); tests: tasks-tabs-walk, week-walk and settings-walk name the matrix.
- Lost if cut / what does it instead: each is a way to say "this first". Priority alone, with "Do this first today", does the job for most people.
- Defence (Q2): five planner tools in a commonplace book. The owner fixed the matrix's cards on 11 Dec (work-waiting.md:1442-1450), so they use the matrix; this stays a direction call.
- Verdict: Owner's call (unchanged).

### "Fresh start: every open task into Maybe"  (existing I7)
- Where: Tasks' ⋯ "More" menu (h/tasks-view.tsx:2370).
- Cost to keep: 0 lines, a rename; tests: start-fresh, tasks-tabs-walk.
- Lost if cut / what does it instead: nothing is lost; only the words change. Settings' "Start fresh…" (h/start-fresh.tsx:75) is a different thing: it puts almost everything away.
- Defence (Q3): two "fresh start"s with different results. The owner asked "so when i say 'start over' the move to 'maybe'?" (work-waiting.md:291).
- Verdict: Rename to "Move every open task to Maybe".

### "Let it go" and "Drop it"  (existing I8)
- Where: the stuck-task asks (h/tasks-view.tsx:785 and :808); both buttons call `closeTask(task.id, onClose)` with the same tip "Moves it to the Bin, with Undo".
- Cost to keep: 0 lines, a rename; tests: none.
- Lost if cut / what does it instead: nothing; both already do the same thing.
- Defence (Q3): two names for one action, and neither says the Bin, which every other menu calls "Move to the Bin" (lib/to-bin.ts:131).
- Verdict: Rename both "Move to the Bin".

### "Waiting on…" and "Blocked by…"  (existing I9)
- Where: a task's page, "Waiting on…" (h/tasks-view.tsx:3348) and "Blocked by…" (:3715); the Today panel's "Waiting" list (h/today-panel.tsx:51).
- Cost to keep: n/a.
- Lost if cut / what does it instead: "Waiting on" feeds its own Waiting list, with a day to chase the person (today-panel.tsx:51); "Blocked by" points at another task. Folding would lose the chase list.
- Defence: two different jobs, each with its own outcome.
- Verdict: Keep (dropped).

### "What surprised you?"  (existing I10)
- Where: a task's page while a focus session runs: a box "What surprised you?" with "End, and keep the recap" (h/tasks-view.tsx:3564-3573).
- Cost to keep: 9 lines (tasks-view.tsx:3564-3570 the box, :3573 the end-and-keep row, and the `recap` state); tests: none.
- Lost if cut / what does it instead: a recap written mid-session, kept as a gem. The session's own end screen asks "How did it go?" and "Where do you pick up next time?" (h/focus-pill.tsx, `EndScreen`, work-waiting.md:801), and the task log keeps "How did it go?" (h/task-log.tsx:68).
- Defence (Q1, Q2): a second recap box for the same session, shown while you are meant to be working, with a question that differs from the end screen's for no reason.
- Verdict: Cut. Removes 9 lines.

### Goal endings "Put on ice" and "Make it someday"  (existing I11)
- Where: a goal's menu and page (h/goals-view.tsx:585-590), tabs "Someday" and "On ice" (:213).
- Cost to keep: n/a.
- Lost if cut / what does it instead: read in the code, they differ: on ice keeps the goal's day and moves it out by the days it waited when taken off (`thaw`, :273-279), and its road stops on the day it went on ice (:1300-1306); "Make it someday" takes the day away.
- Defence: the owner uses "on ice" ("i have deleted and put on ice the 'learn spanish' multiple times", quoted on the "Mistakes Not to Repeat" page).
- Verdict: Keep (dropped).

### Goals on screen: six doors  (existing I12, with "Stick all goals")
- Where: per goal "On screen: Always / Now and then / Off" (h/goals-view.tsx:1066-1070); Settings "On your desk" (SV:1226-1227); Settings "Goals on Home" and its "How many" (SV:1248-1256); Home's goals island menu; ⌘K's goal lines (home.tsx:2653-2682); the Goals page's "Stick all goals" button (h/goals-view.tsx:811, :816).
- Cost to keep: 9 lines to cut: SV:1226-1227 ("On your desk"), SV:1252-1256 ("How many"), goals-view.tsx:811 and :816 ("Stick all goals"); tests: settings-walk and week-walk name "Goals on Home".
- Lost if cut / what does it instead: a book-wide level for how much goal cards come out, a count for Home's strip, and one press to stick every goal. Each goal's own "On screen" says it per goal; "Goals on Home" stays as the one switch.
- Defence (Q5): six places to set one thing. The "Mistakes Not to Repeat" page records two owner complaints about exactly this: "a goal's menu offered “stick all goals” ... “they why GIVE ME THE OPTION???”" and "“Take it down” did nothing because an “Always” setting put the card back" (an action and a setting fighting).
- Verdict: Fold into the goal's own "On screen" and one Home switch. Removes 9 lines.

### Focus break lines  (existing I13)
- Where: h/focus-pill.tsx:298.
- Cost to keep: 1 line.
- Lost if cut / what does it instead: a kind line on a break.
- Defence: harmless, shown only on a break, when nothing else is being read.
- Verdict: Keep (dropped).

### "Snap what you are holding"  (existing I14)
- Where: the focus pill's log, a camera button beside "Screenshot" (h/focus-pill.tsx:1300-1302), opening `Selfie` (:1322).
- Cost to keep: 219 lines: h/selfie.tsx whole (201, used only here) and 18 in focus-pill.tsx (:16, :489-490, :506, :638, :927, :936-943, :1300-1302, :1322); plus the camera permission in src/main/index.ts:6660 (not counted); tests: none.
- Lost if cut / what does it instead: a webcam photo in a session's log. "Screenshot" beside it (:1303) and dropping a file into the log ("Drop it into the log", focus-pill.tsx:1279) put a picture in the log.
- Defence (Q4): a camera in a timer, asking for camera permission for a feature few would look for.
- Verdict: Cut. Removes 219 lines.

### "Sites it kept you off"  (existing I15)
- Where: focus stats (h/focus-stats.tsx:394), the digest's "Sites kept off" (h/wrap-story.tsx:426).
- Cost to keep: not counted; it stands or falls with site blocking (C24, another share).
- Lost if cut / what does it instead: a count of sites sent away during sessions.
- Defence (Q4): a figure about a feature under review.
- Verdict: Follows C24.

### Hal AI's mood line, a day's mood  (existing I16)
- Where: h/milestones.tsx:370; h/mood.tsx.
- Cost to keep: n/a.
- Lost if cut / what does it instead: the milestones line only names the day's mood and who read it ("as your Mac" or "Hal AI"); it is not a second guess.
- Defence: the owner asked to see real Mac moods (work-waiting.md:1105-1110).
- Verdict: Keep (dropped): owner-led.

## New (found in this pass)

### Home's "Start here" card  (NEW, withdrawn)
- Where: h/home-brief.tsx (`HomeBrief`, used at h/home-view.tsx:1019).
- Read whole: it is not four rows. It is Home's top card: a greeting, the day's one thing to do, picked most pressing first (:24), the digest's ticket when a digest is out (:69-76), and the Inbox and Feed lines under it (:109-113). It is where the digest is handed over.
- Verdict: Withdrawn. My first report wrongly said its four rows repeat the sidebar.

### Feed: "Changed my mind" beside "Say it again"  (NEW)
- Where: a Feed post's ⋯ "Changed my mind" (h/feed-view.tsx:196, :712) and the post's own "Say it again" button (:928). Both open the same composer (`Restack`, :967, :1597); "Changed my mind" only starts it with "I used to think this. Now: " (:203) and marks the old note.
- Cost to keep: 6 lines (:196, :202-203, :686-687, :712); the `mind` flag in `Restack` (:1597, :1606) would go too; tests: feed.mjs.
- Lost if cut / what does it instead: the opening words. "Say it again" opens the same box, where the person can write "I used to think" themselves.
- Defence (Q2, Q3): two names for one box. The Feed's own help line (:964) explains "Add a thought" and "Say it again" but not "Changed my mind", which shows it is the odd one out.
- Verdict: Fold into "Say it again". Removes 6 lines.

### Queue rows: two right-click menus  (NEW)
- Where: the Queue page's row menu (h/queue-view.tsx:85-97, 11 rows with Move up / Move down, Open in new window, Go to #tag, Copy the link) and Home's small queue, `QueuePanel` (:424), with its own shorter menu (:448-458, 6 rows, and "Mark as read" not on the page's).
- Cost to keep: 11 lines (:448-458) that would become one call to the page's builder; tests: none.
- Lost if cut / what does it instead: nothing; the page's menu holds every row.
- Defence (Q3, Q5): the same row shows two different menus in two places. The "What the Pictures Check" page (kind 17, "One object, one look": "the same right-click menu with the same words") and the "Mistakes Not to Repeat" page ("one thing, one source") both name this exact fault.
- Verdict: Fold into one menu. Removes 10 lines net (11 out, one call in).

## Not sure

- "Other apps", the read-only MCP server (SV:1609, src/main/mcp-server.ts): PRODUCT.md lists it as undecided. Owner's call.
- Giphy in Celebrations: the selling rule says no fair-use images, so Cut unless its licence allows a sold app. Not opened in this pass (another share's Settings).
- Feed vs Home (F10), the matrix (I6), site blocking (C24, I15): owner's calls.
- #book fields (H2): kept until Books holds a book without a file.
- The Map's 13 knobs (h/map-panel.tsx:57-104) and "Replay how the map grew" (h/map-view.tsx:190): Keep, as Obsidian has the same; parity, not fat.
- ⌘1 to ⌘8 "the first to the eighth" kind (lib/shortcuts.ts:138) against six kinds in quick capture: Rename the label (0 lines).

## Counts

- Existing in this share: 49 (E 7, F 12, G 9, H 5, I 16).
- Still cut, fold or rename: 36 of 49 (73.5%). Dropped after reading the code: 10 (20.4%: E7, F4, F12, H2, I4, I5, I9, I11, I13, I16). Left to the owner: 3 (6.1%: F10, I6, I15).
- New: 3 (Feed's "Changed my mind", Queue's two menus, "Season" used twice), plus 2 widened (G3 gains the tag's Learning / Maintaining / Paused, I12 gains "Stick all goals"). "Start here" was withdrawn.
- Lines the cuts and folds would remove, every one counted from the file:line ranges above: 2,406. By group: E 145 (E1 23, E2 30, E3 36, E4 21, E5 18, E6 17); F 948 (F1 231, F5 1, F6 229, F7 17, F8 244, F9 141, F11 85); G 357 (G1 33, G2 83, G3 47, G6 47, G7 9, G8 32, G9 106); H 663 (H1 100, H3 0, H4 24, H5 539); I 277 (I1 2, I2 36, I3 2, I10 9, I12 9, I14 219); new 16 (6 and 10). Check: 145 + 948 + 357 + 663 + 277 + 16 = 2,406.
- The biggest: "Reader card" 539, "Sort out the Inbox" and "Let go" 244, Inbox "Graph" 231, Feed's "Reading" tab 229, "Snap what you are holding" 219.
- Not counted: code in the main process behind F7 and F8, the "One list" drawing behind E5, the list look behind G7, the CSS behind G6, the two hooks behind H4.
