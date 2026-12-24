# Everything Haligtree can do, read from the code (15 Dec)

On 17 Dec the lines the 15 Dec cuts and renames had left stale were read again from the code: the Inbox's ways out, the capture kinds, the Month page's fields, Close the day at sunset, Hide from recordings, the Matrix (no longer a page), Close the season, and the rows that were cut (Page tabs, Postcards, the playbook, Check back). Counts below are as of 15 Dec.

## Review (15 Dec, second agent, working from the code outward)

The list grew from 2,314 to **2,492 items**: 178 added (up 7.7%) and 23 corrected. Every added line ends “(added in review)” and every changed line “(corrected in review)”, so `grep -c` finds them. A copy from before the review is beside this file: `everything-it-does.before-review.md`.

By part (added, then corrected):

- A, editor and note: 527 → 575, up 9.1%. 48 added, 4 corrected. Slash commands 2 added; Block types 14; Markdown 1; Editor keys and Vim 15; Selection bar and grip menu 1 added, 4 corrected; Right-click inside a note 4; Options on a note 11.
- B, Settings, menus, ⌘K, Mac: 764 → 792, up 3.7%. 28 added, 13 corrected. Settings page 2 added; Colours 1; As you write 1; Review 2; Import and backups 5; Citations, voice, capture 3 corrected; Scenery 1 corrected; Keeping it quiet 1 corrected; Window placement 1 corrected; Your book 4 corrected; Help 2 corrected; Dock menu 1 added, 1 corrected; Mac system hooks 4 added; Onboarding 2; ⌘K main window 9; Quick capture ⌘K 1.
- C1, lists, menus, other views: 598 → 636, up 6.4%. 38 added, 3 corrected. Shared menu lines 2; Sidebar right-click 1; Tabs 2; List toolbars 3; Drag and drop 8; Inbox 1 added, 1 corrected; Feed 2; Queue 2; Recent, Archive, Bin 2; Board 1; Matrix 2; Map 1; Projects 2 added, 1 corrected; Files 7; Tags 1; Sources 1; Hal AI 1 corrected.
- C2, study, reading, time: 425 → 489, up 15.1%. 64 added, 3 corrected. Gems 3; Books shelf 6; PDF reader 3; Calendar 14 added, 1 corrected; Day pages 1; Tasks 14 added, 2 corrected; Goals 3; Milestones 1; Digest 4; Meetings 6; Focus 9.

Corrections worth knowing: several Settings rows were filed under the wrong section (“Book as a folder”, “Open Markdown files here”, “Saved pages' pictures”, “Make pictures smaller” sit in Import and backups; “Each day's mood” in Calendar; “Stickies with AeroSpace” in Keeping it quiet), and three were counted twice (“Unused pictures”, the “Other apps” read log, the Hal AI switch). “Writing help” has 7 rows, not 8: “Make it a card” is defined but not offered (`h/writing-help.tsx:52`). Tasks has no “Your order” group outside the Matrix. The grip menu's “Link it” is “Turn into link”, and “Download” is “Save a copy”. Calendar has no Year view of its own: Day, Week, Month, and a few days on a narrow window.

The ten most important misses:

1. The Details panel of a gem or page: “Comes back”, “A question this answers”, “Blank the selected words” with “Ask together” / “Ask apart”, “Behind the answer”, “Grow it”, “This turned out wrong…”. This is how a gem gets into Review. (`h/items-view.tsx:1455-1557`)
2. The task menu's “Move to…” and “Share” rows: “Turn back into a note”, “Move to a folder…”, a project's sections, “Add to Reminders” / “Take out of Reminders”. (`h/tasks-view.tsx:1036, 1054`; `lib/tasks.ts:683, 690`; `lib/reminders.ts:67`)
3. Reminders: an event's “At its time” to “1 day” or custom minutes, and a task's “Remind me before”. (`h/calendar-events.tsx:997, 1189, 1341`)
4. How a goal ends, from its row menu: “Made it” / “Cross it off”, “Missed”, “Give it up”, “Make it someday”, “Show on Home”, “Make it private”; and the goal page's “Show its sessions on the Calendar”. (`h/goals-view.tsx:599-630`)
5. The Bin's “Empty the Bin…” and “Restore all N”, the only way to clear it in one go. (`h/bin-view.tsx:216-217`)
6. Themes from ⌘K (“Change theme…”, “Next theme”, “Theme: name”, the Brutal, Paper and Soft styles) and the open note's own ⌘K lines (Archive, Bin, Version history, Publish, Full width, Read it to me) and focus lines (“Start focus…”, “Go again”, “Abandon session”). (`lib/theme.ts:398`, `lib/notes.ts:337`, `lib/abandon.ts:39`)
7. Backups inside Settings: a browser of each daily copy (“Open”, “Bring back” one note, “Restore as a new book”), “Deleted books” (“Bring back”, “Hold to delete”), “Back up now”, “Choose another folder…”. (`h/settings-view.tsx:1918-2067`)
8. What dropping a row on a sidebar place does (Bin, Favorites, a project, Tasks, Writing, a Gems group), and dropping a task on a task to make a subtask. (`h/split-drop.tsx:917-980`, `h/carry.tsx:550`)
9. Pastes and drops that offer a next step: pasted card lines or a dropped .csv/.tsv become cards, a pasted DOI offers “Make it a citation”, a typed list of three or more offers “Make N tasks”, a link to a missing note brings it in from the Obsidian vault. (`extensions/line-cards.ts:384-410`, `extensions/citation.tsx:322`, `extensions/linked-tasks.ts:70`, `extensions/note-link.ts:335-428`)
10. The Digest: 19 of its 31 page kinds were unlisted, including “What comes next”, which makes a task or goal for next week or month. (`h/wrap-story.tsx:415-425, 620-655`)

Also found, smaller: Vim does more than its header says (⌃[ as Esc, ⌃{ ⌃} by block, Tab in tables, mouse selections as visual, the Mac clipboard shared with y and p) and has no registers, marks, macros or `:` commands (`extensions/vim-mode.ts:1692-1760, 2472-2527, 2781-2860`); capture from a terminal with `--capture` and a PDF opened from Finder going straight to the reader (`src/main/index.ts:4677, 4694`); words inside kept pictures read by the Mac for search (`src/main/picture-words.ts`). Not added, outside the four parts' sections: renaming a note rewrites every link to it (`src/main/link-rename.ts`); weeks and months are numbered like magazine issues (`src/main/issues.ts`, `h/issue.tsx`); a focus session past its time keeps counting the extra minutes (`src/main/overrun.ts`). About 210 actions give a notice with Undo; they are one line under C1's shared menu lines, not one each. Not settled: whether the fixed editor toolbar is dead code.

**2,492 items** (2,314 before review) across 4 parts and 105 sections. Each item names its label as the person sees it (in curly quotes), every way in, and its source file:line. Paths are under `src/renderer/src/` unless they start `src/main/`, `native/` or `lib/`; `h/` means `components/haligtree/`.

What counts as one item: one bullet or numbered line. A line that names a set (all 9 colours, all 11 drawing tools, a menu's several rows, about 120 ⌘K actions over 35 lines) counts once, so the real number of separate options is higher. Some things are counted twice on purpose because they are reached from two surfaces: the shortcut sheet (313 keys, part B) repeats keys that parts A and C also give beside their feature; Journal Week/Month/Year pages appear in C1 section 27 and C2 "Day, Week, Month, Year pages"; several books appear in B "Books", C1 "Book menu" and C2 "Data books". The cut review should read those as one feature with several ways in.

| Part | What it covers | Items | Share |
| --- | --- | --- | --- |
| A | Inside the editor and on a note | 575 | 23.1% |
| B | Settings, menu bar, Dock, windows, Mac hooks, imports, exports, books, onboarding, ⌘K, keys | 792 | 31.8% |
| C1 | Sidebar, tabs, note lists and their right-click menus, Home, Inbox, Feed, Queue, Search, Board, Map, Projects, Files, Tags, Sources, Stats, Questions, Hal AI | 636 | 25.5% |
| C2 | Review and cards, Gems, Books, PDF, EPUB, web reader, Calendar, Days, Tasks, Goals, Digests, Meetings, Focus | 489 | 19.6% |
| Total | | 2,492 | 100% |

Per section counts are in each section heading. In short:

- A (575): Slash commands 59; Block types and editor behaviours 89; Markdown shortcuts and typing triggers 32; Editor keys and Vim 85; Selection bar, block grip menu, colours, turn-into 70; Right-click menus inside a note and per-block controls 115; Options on a note (header, ⋯ menu, Details, properties, foot) 125.
- B (792): Settings 248 over 22 sections (page 7, Colours 11, icon and Dock 2, Layout 31, you 2, Selection bar 2, Window placement 10, Sidebar and tabs 13, Text 6, Scenery 15, As you write 20, Citations/voice/capture 11, Sound 13, What comes back 34, Keeping it quiet 8, Review 13, Tasks 13, Calendar 6, Your book 9, Help 9, Import and backups 12, Keys 1); App menu bar 34; Dock menu 6; Menu bar icon menu 17; Keys from anywhere 10; Mac system hooks 21; Windows 15; Imports 17; Exports 12; Backups 5; Books 8; Sandbox 6; Onboarding 13; ⌘K main window 44 lines (about 120 actions); Quick capture ⌘K and ⋯ 8; Shortcut sheet 313; Quick capture words 15.
- C1 (636): Shared menu lines 16; Sidebar places 27; Sidebar buttons 14; Sidebar right-click menus 64 (12 menus); Book menu 13; Customize sidebar 5; Tabs and splits 24; Note row right-click menus 59 (6 menus); List toolbars, selection bar, Display 28; Drag and drop 17; Folder page 11; Inbox 27; Home 17; Feed 20; Queue 18; Search and find 14; Recent, Archive, Bin 21; Board 25; Matrix 7; Map 21; Projects 16; Files 26; Tags 23; Sources 22; Stats 15; What Haligtree can do 6; Questions 17; Week/Month/Year, Habits, Practices 25; Offers and similar notes 13; Hal AI 17; Other 8.
- C2 (489): Review study screen 37; Review tabs and toolbar 9; Learn and practise 4; Decks 17; All cards 20; Cards from a picture 11; Study stats 7; Practices and routines 8; Rate it 2; Gems and kept panel 21; Read through 10; Sources and people 16; Books shelf 20; PDF reader 29; EPUB reader 8; Web article reader 12; Media/Files 12; Feed Reading tab 2; Data books 6; Calendar 41; Day/Week/Month/Year pages 27; Close the day/week 10; Tasks 60; Goals 17; Milestones 7; Habits and seasons 4; Digest/Wrapped 20; Meetings and recording 23; Focus sessions 29.

The review read the owner's two artifacts (“Mistakes Not to Repeat”, “What the Pictures Check”) first; their “one object, one look” and “read the code before saying what exists” lessons shaped it.


## Part A: everything inside the note editor and on a note

Paths are under `src/renderer/src/` unless they start with `main/`. Counts are bullets in each section. Total: 575 (527 before review).

### 1. Slash commands (`/`) (59)

Typed `/` anywhere in a note opens the list, grouped: Text, Lists, Layout, Sources and maths, Tables and charts, Pictures and media, Voice, Other notes, Table (components/slash/slash-items.tsx:595). The hint on each row is its markdown shortcut.

- “Text”: slash. Plain paragraph; also turns a toggle's title back. (components/slash/slash-items.tsx:110)
- “Heading 1”: slash, markdown `# `, ⌥⌘1. (slash-items.tsx:130)
- “Heading 2”: slash, `## `, ⌥⌘2. (slash-items.tsx:139)
- “Heading 3”: slash, `### `, ⌥⌘3. (slash-items.tsx:148)
- “Bulleted list”: slash, `- `, ⌥⌘5. (slash-items.tsx:157)
- “Numbered list”: slash, `1. `, ⌥⌘6. (slash-items.tsx:166)
- “Checklist”: slash, `[] `, ⌥⌘4 or ⌘L. (slash-items.tsx:175)
- “Quote”: slash, `> `. (slash-items.tsx:184)
- “Align left”: slash. (slash-items.tsx:200)
- “Align centre”: slash. (slash-items.tsx:200)
- “Align right”: slash. (slash-items.tsx:200)
- “Justify”: slash. (slash-items.tsx:200)
- “Code”: slash, ```` ``` ````. Code block. (slash-items.tsx:209)
- “Math”: slash, ⌥⌘0. Math block. (slash-items.tsx:219)
- “Inline math”: slash, `$…$`, ⌥⌘9. (slash-items.tsx:248)
- “Footnote”: slash, `[^1]`. (slash-items.tsx:256)
- “Cite a source”: slash. Citation chip (DOI, ISBN, book, article); references gather at the foot. (slash-items.tsx:272, extensions/citation.tsx:263)
- “Divider”: slash, `---`. (slash-items.tsx:280)
- “Toggle”: slash, ⌥⌘7. Collapsible section. (slash-items.tsx:288)
- “Text in two columns”: slash. Newsletter flow. (slash-items.tsx:301)
- “Text in three columns”: slash. (slash-items.tsx:301)
- “Callout”: slash, `> [!type] `. (slash-items.tsx:312)
- “Two columns”: slash. Blocks side by side. (slash-items.tsx:330)
- “Three columns”: slash. (slash-items.tsx:330)
- “Cards in a row”: slash. Three columns, each a soft card. (slash-items.tsx:330)
- “Table of contents”: slash, `[TOC]`. (slash-items.tsx:346)
- “Table”: slash, ⌥⌘T. (slash-items.tsx:356)
- “Diagram”: slash. Mermaid diagram drawn from text (flowchart, sequence, mindmap, timeline). (slash-items.tsx:368)
- “Image”: slash. Empty picture place to fill. (slash-items.tsx:386)
- “Sticker”: slash. Picture stuck over the page. (slash-items.tsx:396)
- “Margin note”: slash, ⌥⌘M. (slash-items.tsx:406)
- “Caption banner”: slash. A line in a bold display hand. (slash-items.tsx:419)
- “From your iPhone…”: slash. Photo, scan or sketch from an iPhone (Continuity). Mac only. (slash-items.tsx:430)
- “File”: slash. Attach any file. (slash-items.tsx:439)
- “Voice note”: slash. Record yourself, transcribed. (slash-items.tsx:447)
- “Call or lecture”: slash. Record you and the Mac's sound; who said what. (slash-items.tsx:455)
- “Dictate”: slash. Type by talking. (slash-items.tsx:463)
- “PDF”: slash. A PDF's pages in the note. (slash-items.tsx:471)
- “Drawing”: slash. Hand sketch canvas. (slash-items.tsx:479)
- “Graph”: slash. Plot y = f(x) with sliders. (slash-items.tsx:491)
- “Link to a note”: slash, `[[name]]`, `@`. (slash-items.tsx:503)
- “Embed a note”: slash. Another note's words, live (transclusion). (slash-items.tsx:511)
- “Move to…”: slash, ⇧⌘P. Moves the line or picked blocks to another note. (slash-items.tsx:523)
- “Bookmark”: slash (asks for an address). Link card. (slash-items.tsx:539)
- “YouTube”: slash (asks for an address). Video player. (slash-items.tsx:550)
- “Insert row above”: slash, only inside a table. (slash-items.tsx:569)
- “Insert row below”: slash, table only. (slash-items.tsx:570)
- “Insert column left”: slash, table only. (slash-items.tsx:571)
- “Insert column right”: slash, table only. (slash-items.tsx:572)
- “Delete row”: slash, table only. (slash-items.tsx:573)
- “Delete column”: slash, table only. (slash-items.tsx:574)
- “Header row”: slash, table only. (slash-items.tsx:575)
- “Header column”: slash, table only. (slash-items.tsx:576)
- “Merge or split cells”: slash, table only, with cells picked. (slash-items.tsx:577)
- “Fit to width”: slash, table only. (slash-items.tsx:578)
- “Delete table”: slash, table only. (slash-items.tsx:579)
- “From Files, in no note yet” group: slash, `/files` or `/media` (or always, with a Settings switch). Each loose file in Files that no note uses, by name, put in as its block. (slash-items.tsx:88-102)
- Preview card beside the `/` list: for the row under the pointer or the keys, a small drawn picture of the block with made-up content and one line on what it does. (components/slash/slash-peek.tsx:1-60) (added in review)
- Rows that show only where they work: “Quote” and “Callout” only where one can be made, “Align …” only on a paragraph or heading, “Sticker” only in editors that hold stickers, “Margin note” only on a note's page with a line to hang it on, “From your iPhone…” only on a Mac, “Move to…” only where a note can take the move, “Bookmark” only where links can be read, “Two/Three columns” and “Table”, “Table of contents”, “Diagram”, “Graph” never inside a table. (slash-items.tsx:191, 205, 319, 336-373, 401, 411, 435, 496, 528, 546) (added in review)

### 2. Block types and editor behaviours (TipTap extensions) (89)

Blocks you can have in a note:
- Paragraph, Heading 1 to 3, bulleted, numbered and checklist (task) lists, quote, divider, code block: TipTap StarterKit plus own node views. (components/haligtree/haligtree-editor.tsx:1475, components/tiptap-node/)
- Table (resizable, header row/column, merge cells). (haligtree-editor.tsx:1759)
- Toggle (Details) that persists open/closed. (haligtree-editor.tsx:1860, extensions/toggle-heading.ts:88)
- Picture, with S/M/L width, align, caption, looks. (components/tiptap-node/image-node, components/image/)
- Empty picture place (“Choose a picture”, Add or Link). (extensions/image-placeholder.ts:23, components/image/image-placeholder-view.tsx:15)
- YouTube video player. (slash-items.tsx:550)
- Callout: tinted box with icon, title, fold. (extensions/callout.ts:39, components/callout/callout-view.tsx:78-101)
- Bookmark (link card): thumbnail, title, site; “Open in the reader”, “Copy URL”. (extensions/bookmark.ts:34, components/bookmark/bookmark-view.tsx:20-33)
- Attachment (file card, opens on click; PDF pages shown in note with View: fit width/height, one or two pages, white/paper/dark pages; S/M/L width; align; Open; Save; transcript under audio). (extensions/attachment.ts:35, components/attachment/attachment-view.tsx:39-494)
- Recording (Meeting) block: recording, lines said, speakers, moments, action items (“Make it a task”, “Not an action”), “Fix this line”. (extensions/meeting.ts:27, components/haligtree/meeting-page.tsx:394-505)
- Drawing (Excalidraw-style canvas kept in the note). (extensions/excalidraw.ts:33)
- Graph (Desmos-like plot). (extensions/graph.ts:26)
- Math block and inline math (LaTeX). (extensions/math.ts, haligtree-editor.tsx:1895-1896)
- Mermaid diagram, drawn from a code block, with full screen. (components/code/code-block-view.tsx:164-182)
- Columns (2, 3, cards in a row; drag the gap to resize). (extensions/columns.ts:11)
- Text columns (newsletter flow). (extensions/text-columns.ts:19)
- Table of contents block. (extensions/contents-block.ts:116)
- Note link (inline chip, can land on a heading or a line). (extensions/note-link.ts:531)
- Note embed (live, editable copy of another note or one line; “Synced from”). (extensions/note-embed.ts:24, components/note-link/note-embed-view.tsx:200)
- Footnotes (raised number, notes gathered at the foot). (extensions/footnotes.ts:161)
- Citation chip, references list at the foot (References / Works Cited / Bibliography by Settings style). (extensions/citation.tsx:263)
- Caption banner look on a line, sticker look on a picture. (extensions/banner.ts:17)
- Caption under a picture/video (italic line under it becomes caption). (extensions/caption.ts:161)
- Margin note on a block. (extensions/margin-notes.ts:214)
- Stickers over the page (move, resize, turn; menu below). (extensions/stickers.tsx:801)
- Joined-from rule (marks where two notes were joined). (extensions/joined-from.ts:19)
- Obsidian comment `%%…%%` in faint ink. (extensions/obsidian-comment.ts:8)
- Obsidian embeds `![[…]]` read in. (extensions/obsidian-embeds.ts:286)
- Card link block (Obsidian cardlink) read as a bookmark. (extensions/card-link.ts:44)

Marks and text looks:
- Bold, italic, underline, strikethrough, inline code, superscript, subscript. (components/tiptap-ui/mark-dropdown-menu/use-mark-dropdown-menu.ts:32)
- Highlight in nine colours. (components/tiptap-ui/color-highlight-button/use-color-highlight.ts:23-77)
- Full-line highlight (a whole line one colour). (extensions/full-line-highlight.ts:62)
- Hands: Print, Hand, Script, Display (cursive words). (extensions/hand.ts:28, components/haligtree/sub-menu.tsx:171)
- Block text colour and background colour, nine colours. (extensions/block-color.ts:5-60)
- Text align left/centre/right/justify. (sub-menu.tsx:168)
- Kept mark: words made into a gem, capture or task stay washed with a small mark that opens it. (extensions/kept.ts:198)
- Typography: smart quotes, dashes, arrows as you type. (haligtree-editor.tsx:1746)

Behaviours as you write:
- Calc: a line ending in `=` shows its answer, Tab or → writes it; `lunch = 25` names a number. (extensions/calc.ts:343)
- Date words: dates and times lit, resting on one says the day. (extensions/date-words.ts:49)
- Linked tasks: a checklist line that is also a task, ticked together. (extensions/linked-tasks.ts:40)
- Task marks: a task's priority colour on its box. (extensions/task-marks.ts:74)
- Line cards: a small card mark on lines Review asks you, opens the card. (extensions/line-cards.ts:314)
- Synced lines: a line shown live elsewhere wears a panel naming where. (extensions/synced-lines.ts:37)
- Block ids: a line gets a lasting name when something links to it. (extensions/block-ids.ts:54)
- Heading fold: fold under any heading (⌥⌘[). (extensions/heading-fold.ts:216)
- Line numbers in the margin (Settings switch). (extensions/line-numbers.ts:639)
- Typewriter scrolling (Settings switch). (extensions/typewriter.ts:32)
- Dim every line but the caret's (focus). (extensions/dim-lines.ts:10)
- Current list item marked. (extensions/current-item.ts:19)
- Tags off name: a #tag typed into the title moves to the tags line. (extensions/tags-off-name.ts:47)
- Tags twice: a last line of only #tags drawn once, in Properties. (extensions/tags-twice.ts:64)
- Property lines: the property strip placed under the title. (extensions/property-lines.ts:57)
- Body hint: “What you make of it, in your own words” under a gem's quote. (extensions/body-hint.ts:73)
- Type pause: typing pauses the note's video and stamps `[4:05]`; ⌥K/⌥J/⌥L. (extensions/type-pause.ts:58)
- Spelling pill: suggested spelling beside the caret, ⌥↵ takes it. (components/turn-into/spell-pill.tsx)
- Word meaning under a single word as you pause (DefineGhost; Tab keeps it). (components/haligtree/word-define.tsx:166)
- Offer slot: words an offer is about lit while it is pointed at. (extensions/offer-slot.ts:38)
- Long document: only drawn blocks worked out, for huge notes. (extensions/long-document.ts:1180)
- Code colours by language. (extensions/code-colours.ts)
- Tab stays in the note where Tab has no job. (extensions/tab-stays.ts:28)
- Outdent lists over several levels with ⇧Tab. (extensions/outdent-lists.ts:23)
- Unwrap bare lists (fix of bullets with no line). (extensions/unwrap-bare-lists.ts:48)
- Join lists: two touching lists of one kind become one. (extensions/join-lists.ts:25)
- Selected nodes: pictures inside a selection show as picked. (extensions/selected-nodes.ts:14)
- Grip lets go when its block is removed. (extensions/grip-lets-go.ts:13)
- Block room: spacing rhythm between blocks. (extensions/block-room.ts:83)
- Block controls: link card and code block buttons reachable by keys (Tab, Esc). (extensions/block-controls.ts:33)

Paste, drop and drag:
- Auto card: a link alone on a line (pasted, or typed then Enter) becomes its card. (extensions/auto-card.ts:103)
- Link tidy: only real addresses become links; ⌘Z right after takes the link back. (extensions/link-tidy.ts:102)
- Image drop: drop or paste pictures and files. (extensions/image-drop.ts:211)
- Big paste: a huge note pasted into quick capture is handed over as words. (extensions/big-paste.ts:22)
- Plain copy: copying gives Markdown as plain text (keeps “- ”, “1.”, “[ ]”). (extensions/plain-copy.ts:12)
- Drag out: carry a card, embed, picture or film by its body. (extensions/drag-out.ts:146)
- Block gestures: lines dropped on a toggle go inside it; and more. (extensions/block-gestures.ts:105)
- Picked blocks: click a grip, ⇧-click, ⇧↑/⇧↓, or draw a box from the margin to pick blocks; ⌫, ⌘C, ⌘X, ⌘D, Tab, ⇧Tab act on all. (extensions/picked-blocks.ts:193)
- Pasted “term - meaning” (or “term :: meaning”) lines: a list already written as cards pastes as cards; plain term lines paste as words and a notice offers “Make N cards”. (extensions/line-cards.ts:384-393, 261-264) (added in review)
- A .csv or .tsv file dropped on a note: read as a card list where it lands; one that is not two columns says “does not read as cards”. (extensions/line-cards.ts:395-410) (added in review)
- A DOI pasted alone on an empty line: goes in as its words and a notice offers “Make it a citation” (C). (extensions/citation.tsx:322-335) (added in review)
- A line copied with “Copy and sync” and pasted on its own: the line itself shown live here, not its text. (extensions/note-embed.ts:87-100) (added in review)
- A link to one line copied with “Copy link to block” and pasted: becomes the link chip, not its text. (extensions/note-link.ts:1073) (added in review)
- A list of three or more lines typed in quick capture: a notice “A list of N” offers “Make N tasks” (T), lines become tasks, indented lines their steps. (extensions/linked-tasks.ts:55-72) (added in review)
- Following a link to a note that does not exist yet: a note of that name in the Obsidian vault the book came from is brought in (“Brought in from your Obsidian vault”, with Undo); several of that name ask “which?”, with “A new empty note instead”. (extensions/note-link.ts:335-360, 423-428) (added in review)
- A `#tag` typed that is new but close to one in use: a notice “#x is a new tag” offers “Use #closest”. (extensions/note-link.ts:1018-1032) (added in review)
- Note embed controls: “Show as a link” turns the embed back into a link; a missing note's embed offers “Make it”; a removed one says “This note is not here any more: it may be in the Bin.”. (components/note-link/note-embed-view.tsx:85-87, 285) (added in review)
- Works cited at the foot: its “Copy” button copies the whole list (with footnotes or endnotes) in the chosen style. (extensions/citation.tsx:200-218) (added in review)
- Clicking a `[4:05]` time stamp in a note plays the note's video or recording from there. (extensions/line-cards.ts:355-360) (added in review)
- Kept mark click: a plain click on the mark opens the gem, capture or task the words became (or the Bin if it was binned); ⌘-click on the words does the same. (extensions/kept.ts:38-42, 289-290) (added in review)
- Synced line panel: the names of the notes a line also shows in, each opens that note. (extensions/synced-lines.ts:25-26) (added in review)
- ⌥-drag a block by its grip: a copy is dropped and the original stays (ProseMirror's own copy-drag). (h/haligtree-editor.tsx:1262-1265) (added in review)

### 3. Markdown shortcuts, input rules and typing triggers (32)

- `# `, `## `, `### `: headings, also on a list line. (extensions/obsidian-shortcuts.ts:186-245)
- `- ` or `* `: bulleted list; typed at a numbered item's start, retypes that item. (obsidian-shortcuts.ts:186)
- `1. `: numbered list (retypes a list item likewise). (obsidian-shortcuts.ts:186)
- `[ ] ` / `[] `: checklist. (obsidian-shortcuts.ts:186)
- `> `: quote (on a list line too). (obsidian-shortcuts.ts:245)
- ```` ``` ````: code block. (StarterKit; slash hint slash-items.tsx:213)
- `---`, `___`, `***`: divider (also inside a list). (components/tiptap-node/horizontal-rule-node/horizontal-rule-node-extension.ts:5-35)
- `> [!note] ` and the other Obsidian types (info, abstract, summary, tldr, todo, tip, hint, important, success, check, done, question, help, faq, warning, caution, attention, failure, fail, missing, danger, error, bug, example, quote, cite): callout with its icon and colour. (extensions/callout.ts:17-175)
- `[^]` or `[^1]`: footnote mark, caret into its note. (extensions/footnotes.ts:221)
- `[[Note]]`, `[[Note#Heading]]`, `[[Note|shown]]`, `[[#Heading]]`: note link made when the last bracket goes in. (extensions/note-link.ts:686)
- `[TOC]` on its own line: table of contents. (extensions/contents-block.ts:184)
- `%%words%%`: Obsidian comment (typed and pasted). (extensions/obsidian-comment.ts:37-42)
- `$…$`: inline math (pandoc's money-safe rule). (extensions/math.ts)
- `**bold**`, `*italic*`, `_italic_`, `~~strike~~`, `` `code` ``, `==highlight==`: StarterKit and Highlight mark rules. (haligtree-editor.tsx:1475)
- `*`, `_`, `` ` ``, `=`, `~` typed over picked words: wraps them (italic, again bold, again both; code; highlight; strike). (lib/shortcuts.ts:175)
- Italic line straight under a picture or video: becomes its caption. (extensions/caption.ts:161)
- Line ending in `=`: calc answer offered. (extensions/calc.ts:343)
- `Name:: value` on its own line: adds a property. (components/haligtree/property-strip.tsx:282)
- Smart quotes, dashes, arrows (Typography). (haligtree-editor.tsx:1746)
- `/`: slash menu. (extensions/slash-command.ts:70)
- `@`: link any note, `@Note#` its headings; no match offers “New <kind> “…”” to make a page of any kind; `@1y`/`@6m`/`@2w` is a letter to future you, not a link. (extensions/note-link.ts:864)
- `[[`: the same note picker. (extensions/note-link.ts:893)
- `#`: tags already in use, most used first. (extensions/note-link.ts:982)
- `:` + two letters: emoji picker; emoticons like `:)` turn into emoji. (components/emoji/emoji-suggestion.tsx:182)
- `>` after words (quick capture): folder or place picker. (lib/place-rows.tsx:83)
- `- Name` under a quote (quick capture): who said it, from known sources. (lib/source-rows.tsx:50)
- `+name: …` as quick capture's first line: a clue for that question or a log for that goal. (lib/shortcuts.ts:134)
- Link pasted alone on a line: becomes a card. (extensions/auto-card.ts:103)
- `%%…%%` pasted: comment. (obsidian-comment.ts:41)
- `![[Name]]` pasted or imported: note embed / picture embed. (extensions/obsidian-embeds.ts:286, note-embed.ts:24)
- A pasted run of one-line lists joins into one list. (extensions/join-lists.ts:25)
- `@` or `[[` with no match also offers “New #tag “…””: a note made with one of your six most used tags. (lib/capture-links.tsx:361-366) (added in review)

### 4. Editor keys and Vim mode (85)

From the shortcut sheet's “Editing” group (lib/shortcuts.ts:130-192) and the extensions that bind them:
- ⌘↵: send the capture (quick capture); on picked words in a note, keep them as a capture as they are. (lib/shortcuts.ts:130, 146)
- ⌥⌘↵: send and keep quick capture open. (shortcuts.ts:131)
- ⇧⌘↵: “Quiet room”, the page alone full screen. (shortcuts.ts:132)
- ⌥↵: take the suggested spelling beside the caret. (shortcuts.ts:133)
- ⌥C: “Create more” on or off in quick capture. (shortcuts.ts:135)
- ⌥⌘,: “Hide buttons” on or off in quick capture. (shortcuts.ts:136)
- ⌘N: new capture. (shortcuts.ts:137)
- ⌘1 to ⌘8: pick a kind in quick capture. (shortcuts.ts:138)
- ⌃L: pick a kind. (shortcuts.ts:139)
- ⇧⌘C: copy the note as Markdown. (shortcuts.ts:140)
- ⇧⌘2: attach a screenshot of the screen behind quick capture. (shortcuts.ts:141)
- ⌘E: show or hide the source (Markdown) panel. (shortcuts.ts:142, extensions/obsidian-shortcuts.ts:387)
- ⌃⌘C: picked words as a capture, kept at once. (shortcuts.ts:143)
- ⌃⌘I: picked words as a gem, kept at once. (shortcuts.ts:144)
- ⌃⌘W: “Writing help” on picked words; 1 to 7 pick. (shortcuts.ts:145)
- ⇧⌘D: details of the open capture. (shortcuts.ts:147)
- ⌘A: grow the selection: line, block, list, section, note. (shortcuts.ts:148, obsidian-shortcuts.ts:394)
- ⌘F and ⌃F: find in the note. (shortcuts.ts:149-150)
- ⌥⌘F: find and replace. (shortcuts.ts:151)
- `#`: tag picker. (shortcuts.ts:157)
- ⇧⌘O: outline, arrows and ↵ to go. (shortcuts.ts:158, components/toc/headings.ts:146)
- ⇧⌘W: how long the note is (lines, words, reading time, how far in). (shortcuts.ts:159, components/count/note-size.tsx:118)
- ⌥⌘↓ / ⌥⌘↑: next heading / heading before. (shortcuts.ts:160-161, headings.ts:144-145)
- ⇥ after `=`: write in the answer. (shortcuts.ts:162)
- ⇥ on a Term: keep the meaning offered. (shortcuts.ts:163)
- ⌥⌘+ / ⌥⌘−: bigger or smaller text in notes. (shortcuts.ts:164-165)
- `/`: insert a block. (shortcuts.ts:166)
- `[[`: link a note. (shortcuts.ts:167)
- `@`: link any note. (shortcuts.ts:168)
- ⌥⌘1 / ⌥⌘2 / ⌥⌘3: headings. (shortcuts.ts:169)
- ⌘B: bold (with nothing picked, in the main window, sidebar). (shortcuts.ts:170, obsidian-shortcuts.ts:372)
- ⌘I: italic. (shortcuts.ts:171)
- ⌘U: underline. (shortcuts.ts:172)
- ⇧⌘S: strikethrough. (shortcuts.ts:173)
- ⌘K: link picked words or edit the link. (shortcuts.ts:174, extensions/link-tidy.ts:120)
- ⌥⌘4 and ⌘L: checklist, or tick the box. (shortcuts.ts:176-177)
- ⌥⌘5: bulleted list (toggles back). (shortcuts.ts:178)
- ⌥⌘6: numbered list. (shortcuts.ts:179)
- ⌥⌘7: turn into a toggle. (shortcuts.ts:180)
- ⌥K / ⌥J / ⌥L: play or pause the note's video, back 5 s, on 5 s. (shortcuts.ts:181-183)
- ⌥⌘[: fold or unfold the heading you are in. (shortcuts.ts:184)
- ⌥⌘8: inline code. (shortcuts.ts:185)
- ⌥⌘9: inline math. (shortcuts.ts:186)
- ⌥⌘0: math block. (shortcuts.ts:187)
- ⌥⌘T: table (3×3 with header). (shortcuts.ts:188)
- ⌥⌘M: caption the picture/video/file picked; on a line, margin note. (shortcuts.ts:189, extensions/caption.ts:197, extensions/margin-notes.ts:298)
- ⇧⌘P: move picked blocks to another note. (shortcuts.ts:190)
- ⌘Z: undo, also from a notice. (shortcuts.ts:191)
- A notice's letter (O to open, B to put stickies back): do its next step. (shortcuts.ts:192)
- ⌥⌘P: add a property. (property-strip.tsx:282)
- ⌥⌘B: board view of the note. (components/haligtree/note-extras.tsx:805)
- ⌘O: open the note in its own small window. (note-extras.tsx:891)
- ⇧⌘R: read through, one note at a time full screen. (components/haligtree/kept-panel.tsx:125)
- `;` and ⌘;: caret to the thought bar under the page. (components/haligtree/thought-bar.tsx:20)
- ⇧Tab over several list levels: lifts each. (extensions/outdent-lists.ts:30)
- Picked blocks: ⌫, ⌘C, ⌘X, ⌘D duplicate, Tab, ⇧Tab, ⇧↑/⇧↓ widen, Esc/↵ let go. (extensions/picked-blocks.ts:193-234)
- Link click modifiers: ⌥-click opens to the side or in the reader, ⌘-click in its own window, ⇧⌥-click over the page, ⌥⌘-click small window. (haligtree-editor.tsx:1414-1432, lib/open-ways.ts:16)

Vim mode (Settings, off by default) (extensions/vim-mode.ts:20-54, 2109):
- Modes: i I a A o O v V gv Esc; `jk` chord leaves insert. (vim-mode.ts:22, 47)
- Motions: h j k l w e b ge W E B gE 0 ^ $ { } % gg G f F t T ; , with counts; with “Jump by line numbers” on, counts follow the margin numbers and 7G goes to line 7. (vim-mode.ts:23-28)
- Scrolling: ⌃f ⌃b ⌃d ⌃u ⌃e ⌃y, zz. (vim-mode.ts:29-30)
- Jumps: ⌃o ⌃i. (vim-mode.ts:31)
- Operators: d c y gU gu > < = with a motion or text object, doubled for the line (dd cc yy >> ==). (vim-mode.ts:32-33)
- Indenting list items (>> << 3>>, > < in visual) and two spaces in code. (vim-mode.ts:34-35)
- Re-indenting code by bracket depth (== 3== =j =G =ip). (vim-mode.ts:36-37)
- Text objects: iw aw is as ip ap i( a[ i{ a< b B i" a' i`. (vim-mode.ts:38)
- Shorthands: x X s S D C Y r ~ J p P. (vim-mode.ts:39)
- Search: / opens find, * and # the word under the caret, n and N. (vim-mode.ts:40-41)
- History: u, ⌃r; repeat with `.` and counts. (vim-mode.ts:42-46)
- Backspace deletes and enters insert. (vim-mode.ts:48)
- Vim ⇧Tab and Tab stay. (vim-mode.ts:3406)
- Esc in a footnote's text: back to its raised number in the line. (extensions/footnotes.ts:255-261) (added in review)
- ⌫ on a picked column: takes that column out; with two, the other's blocks stand alone. (extensions/columns.ts:106-120) (added in review)
- ↑ at the very start of a note that begins with a callout: a fresh line is made above it. (extensions/callout.ts:116-126) (added in review)
- ↵ on a picked Table of contents block: steps into its first row. (extensions/contents-block.ts:169-179) (added in review)
- ↑ / ↓ step over a folded heading's section instead of opening it. (extensions/heading-fold.ts:319-330) (added in review)
- Sticker keys (a sticker picked): arrows nudge it, `[` `]` turn it 5°, `+` `-` resize, ⌘D duplicate, ⌘Z undo, ⌫ “Peel off”; ⌥-drag leaves a copy behind; the sticker shelf takes arrows and Esc. (extensions/stickers.tsx:477-480, 595-670, 732-745) (added in review)
- Vim: ⌃[ is Escape, in insert and normal mode. (extensions/vim-mode.ts:2511) (added in review)
- Vim: ⌃} or ⌃] next block, ⌃{ block before, with counts. (vim-mode.ts:2781-2787) (added in review)
- Vim: Esc in normal mode first clears the matches `*` or `#` lit (as vim's :noh); resting in normal mode, Esc stays in the note instead of leaving it. (vim-mode.ts:2513-2527) (added in review)
- Vim: words picked with the mouse, ⇧ and arrows, ⌘A or a box from the margin count as a visual selection, so the next key (⌫, an operator) acts on all of them. (vim-mode.ts:2472-2496) (added in review)
- Vim normal mode Tab: in a table, the next cell, past the last a new row; on a list line, nests it (⇧Tab lifts); with lines picked, nests every one. (vim-mode.ts:2828-2860) (added in review)
- Vim: d, x, y, c on picked blocks act on the whole blocks. (vim-mode.ts:3200, takePicked :1629-1640) (added in review)
- Vim: what y, d and x take also goes on the Mac clipboard, and p puts back what another app copied if it is newer than vim's own. No named registers, marks, macros or Ex (`:`) commands exist. (vim-mode.ts:1692-1760) (added in review)
- Vim mode word at the end of the note: “Normal”, “Insert” or “Visual”, shown while the note has the caret. (components/count/word-count.tsx:423-433) (added in review)
- Vim: `r` takes a count (3rx). (vim-mode.ts:2868-2876) (added in review)

### 5. Selection bar, block grip menu, colours and turn-into (70)

Selection (format) bar, over picked words (components/selection/selection-menu.tsx:318; default contents haligtree-editor.tsx:2479; note hosts add selectionActions, components/haligtree/note-powers.tsx:53). Each button can be hidden or reordered: right-click the bar, or Settings (components/haligtree/bar-choice.tsx:28-40); hidden ones stay under the bar's “…” (“More on the bar”, bar-choice.tsx:152).
- “Bold”. (haligtree-editor.tsx:2485)
- “Italic”. (haligtree-editor.tsx:2486)
- “Link”: asks for an address; on a link, “Edit link”, “Remove link”, and “Open in the reader” for a web page. (components/haligtree/link-editor.tsx:37-51)
- “More text styles” (Aa): “Strikethrough”, “Underline”, “Code”, “Superscript”, “Subscript”. (components/haligtree/sub-menu.tsx:167-185)
- Aa: hands “Print”, “Hand”, “Script”, “Display”. (sub-menu.tsx:171-196)
- Aa: “Align left”, “Align centre”, “Align right”, “Justify”. (sub-menu.tsx:168-206)
- Highlight colour popover (in the Aa or its own): “Gray” to “Red” background, nine, plus “Remove highlight”. (components/tiptap-ui/color-highlight-button/use-color-highlight.ts:23-278, sub-menu.tsx:216)
- “Link as a card” (“Turn this link into a card”). (components/bookmark/link-to-bookmark-button.tsx:31)
- “Keep as…”: “Capture” (to the Inbox, kept at once), “Gem” (kept at once), “Quote” (exact, with who said it), “Term” (word with meaning, to Lookups). (components/haligtree/selection-actions.tsx:111-117)
- “Task”, or “3 tasks” / “a task with steps” with several lines (each line a task, indented ones subtasks). (selection-actions.tsx:296-330)
- “N captures”: each picked line its own capture. (selection-actions.tsx:266-273)
- “Move out” (“Move to a new page”): words go to a new page, a link stays. (selection-actions.tsx:66-73)
- “Copy as picture”: the block as an image on the note's paper. (selection-actions.tsx:191-198)
- “Card” (“Share as card”): quote card to post, square or story. (selection-actions.tsx:77-84)
- “Look up”: on one word or a question; meaning and Wikipedia; Keep puts it in Lookups. (selection-actions.tsx:278-288)
- “Writing help” (⌃⌘W; Apple Intelligence, Mac only): seven rows, “Fix it”, “Shorter”, “Friendlier”, “Plainer”, “In my words”, “Ask me about this”, “Pull the quote”; the first five only where the note can be changed. “Make it a card” is defined but left out of the list (a card is made from “Make a card from it”). (components/haligtree/writing-help.tsx:38-45, :52, :303) (corrected in review)
- “Stop rewording” / “Leave it as it was” in the thought bar, for a thought reworded there. (thought-bar.tsx:166-167) The rewording card before “Keep as…” was cut on 17 Dec.
- In a code block, the bar shows “Copy” and “Ask about this” (a question for Hal AI). (selection-actions.tsx:212-233)
- “Buttons show”: “Icons” or “Icons and text” (Settings view of the bar). (bar-choice.tsx:95)

Fixed toolbar (hosts that ask for it, e.g. the simple template): heading dropdown, list dropdown, quote, code block, marks dropdown (bold, italic, strike, code, underline, superscript, subscript), highlight popover, alignment dropdown. (haligtree-editor.tsx:2495-2526)
- Heading dropdown (H1 to H3). (haligtree-editor.tsx:2498)
- List dropdown (bullet, numbered, checklist). (haligtree-editor.tsx:2503)
- Quote button. (haligtree-editor.tsx:2508)
- Code block button. (haligtree-editor.tsx:2509)
- Marks dropdown. (haligtree-editor.tsx:2513)
- Highlight popover. (haligtree-editor.tsx:2518)
- Alignment dropdown. (haligtree-editor.tsx:2522)

Block grip (⋮⋮ beside a block; click opens; right-click anywhere on a block opens the same menu at the pointer, haligtree-editor.tsx:2186-2240). It has a “Search actions…” field that narrows rows, Enter takes the first (components/turn-into/block-menu.tsx:672). Titled by the block (“Paragraph”, “Picture”, “3 blocks”). Islands (block-menu.tsx:578-1171):
- “Spelling” rows at the top on a misspelt word: suggestions, “No suggestions”, “Learn spelling”. (components/turn-into/spelling.tsx:174-190, block-menu.tsx:722)
- “Look” (open picture large, Quick-Look style, with prev/next and “Select all text”, “Copy picture”, “Text in it”). (block-menu.tsx:744, components/image/image-look.tsx:681-799)
- “Play” / “Play from start” for a recording. (block-menu.tsx:753)
- “Open in the default app” (file). (block-menu.tsx:765)
- “Open in the browser” (link card). (block-menu.tsx:773)
- “Open in the reader”. (block-menu.tsx:781)
- “Open in the reader to the side”. (block-menu.tsx:790)
- “Open its card” (a line Review asks). (block-menu.tsx:799)
- “Turn it into” ›: Text, Heading 1, Heading 2, Heading 3, Bulleted list, Numbered list, Checklist, Quote, Code, Toggle, Callout. (block-menu.tsx:812, CONVERSIONS at :80)
- “Color” ›: Text colour (nine: gray, brown, orange, yellow, green, blue, purple, pink, red), Background (nine), clear. (block-menu.tsx:827-850, extensions/block-color.ts:5)
- Table rows (on a table): “Header row” ✓, “Header column” ✓, “Fit to width”. (block-menu.tsx:68-72, 865)
- “Show as cards” / “Show as plain columns” (columns). (block-menu.tsx:882)
- “Turn into link” (icon “Link it”): on a link card, turns the card back into a plain link in its line, the title as its words. (block-menu.tsx:888-899) (corrected in review)
- “Show as image”: on a file card whose file is a picture (png, jpg, gif, webp, avif, bmp, svg), swaps the card for the picture in place. (block-menu.tsx:371-376, 902) (corrected in review)
- “Fix this line” (recording line). (block-menu.tsx:915)
- “Show with times” / “Hide the times” (recording words). (block-menu.tsx:924)
- “Caption as a label” (picture). (block-menu.tsx:934)
- “Across the margin” (picture). (block-menu.tsx:944)
- “Cut out the subject” (picture, Mac only). (block-menu.tsx:954)
- “Painted” (picture). (block-menu.tsx:965)
- “Black and white” (picture). (block-menu.tsx:975)
- “Where it tears” › auto, none, “Tear top/bottom/…” (painted picture). (block-menu.tsx:984-994)
- “Keep in Files” (a stored file). (block-menu.tsx:1008)
- Add: “Caption”. (block-menu.tsx:1020)
- Add: “Margin note” / “Take away the margin note”. (block-menu.tsx:1029-1038)
- Add: “Transcribe” (audio/video file). (block-menu.tsx:1046)
- Add: “From your iPhone…”. (block-menu.tsx:1055)
- Copy and move: “Copy”. (block-menu.tsx:1065)
- “Copy image”. (block-menu.tsx:1074)
- “Copy link” (link card or file). (block-menu.tsx:1083)
- “Copy link to block”. (block-menu.tsx:1091)
- “Copy and sync” (show this line live in another note). (block-menu.tsx:1099)
- “Save a copy” (two variants: a stored picture, a file; the icon is a download arrow). (block-menu.tsx:1105-1120) (corrected in review)
- “Duplicate” (⌘D on picked blocks). (block-menu.tsx:1125)
- “Move to…” (⇧⌘P). (block-menu.tsx:1135)
- “Delete the recording, keep the words”. (block-menu.tsx:1148)
- “Remove from note” (it stays in Files). (block-menu.tsx:1156)
- “Remove and move to the Bin”. (block-menu.tsx:1163)
- “Delete” (Undo puts it back). (block-menu.tsx:1171)
- Under a clicked thing, the block's own rows fold into one “Block ›” row. (block-menu.tsx:574-584)
- After an action that made something, notice offers “Open” (O). (block-menu.tsx:552)
- Grip drag: carry one or many picked blocks anywhere, into a toggle, into columns. (extensions/block-gestures.ts:105, lib/block-carry.tsx)
- “+” in the gutter: opens `/` on a new line; gutter hides while typing. (haligtree-editor.tsx:2245-2265)
- When grip rows show: “Look” only on a picture; “Play” only on a recording; “Open in the default app” only on a stored file; “Open in the reader” rows only on a web page link card; “Open its card” only on a line Review asks; “Caption”, only on picture, video, file, graph or drawing; “Margin note” only on a note's page; “Transcribe” only on a recording; “Painted”, “Cut out the subject” (Mac), “Where it tears”, “Keep in Files”, “Remove from note”, “Remove and move to the Bin” only on files stored in the book; “Copy link to block” and “Copy and sync” only on a line with words; “Duplicate”, “Move to…”, “Delete” never on a recording block; every changing row hidden in a read-only note. (block-menu.tsx:308-470, 719-1172) (added in review)

### 6. Right-click menus inside a note, and per-block controls (115)

Right-click on a thing inside a line (components/turn-into/clicked.tsx; opened above the block rows, or alone where there is no grip, haligtree-editor.tsx:2270-2292).

On a note link (clicked.tsx:243-320):
- “Open in a new tab”. (clicked.tsx:264)
- “Open to the side”. (clicked.tsx:267)
- “Add to queue”. (clicked.tsx:272)
- “Read next”. (clicked.tsx:273)
- “Open”. (clicked.tsx:276)
- “Open in…” › (other ways, e.g. over the page, new window). (clicked.tsx:280)
- “Show the line here” (embed that one line). (clicked.tsx:283)
- “Queue” › (Add to queue, Read next, when several). (clicked.tsx:285)
- “Copy link”. (clicked.tsx:286)
- “Rename…” (renames the linked note). (clicked.tsx:288)
- “Edit link text…”. (clicked.tsx:300)
- “Remove link”. (clicked.tsx:310)
- A link to a page not yet made: “Open” makes it. (clicked.tsx:265, 277)

On a web link (clicked.tsx:323-340):
- “Open in the browser”. (clicked.tsx:326)
- “Open in the reader”. (clicked.tsx:327)
- “Open in the reader to the side”. (clicked.tsx:329)
- “Copy link”. (clicked.tsx:330)
- “Keep the link” (to the Inbox with its card). (clicked.tsx:332)
- “Edit link”. (clicked.tsx:338)
- “Remove link” (keeps the words). (clicked.tsx:339)

On a link to a PDF page (clicked.tsx:343-366):
- “Open at page N”. (clicked.tsx:347)
- “Open to the side”. (clicked.tsx:348)
- “Copy link to this place”. (clicked.tsx:349)
- “Change page…”. (clicked.tsx:352)
- “Open in the default app”. (clicked.tsx:363)
- “Remove link”. (clicked.tsx:364)

On a PDF shown in the note (clicked.tsx:216-220):
- “Fit width” / “Fit height”. (clicked.tsx:216)
- “One page” / “Two pages”. (clicked.tsx:217)
- “White pages” / “Paper pages”. (clicked.tsx:218)
- “Show pages in a sidebar” / “Hide the sidebar”. (clicked.tsx:219)
- “Show this page in contents”. (clicked.tsx:220)

On a #tag (clicked.tsx:369-376):
- “Open #tag”. (clicked.tsx:372)
- “Open to the side”. (clicked.tsx:373)
- “Search for #tag”. (clicked.tsx:374)
- “Copy tag”. (clicked.tsx:375)

On a formula, citation, footnote, time (clicked.tsx:379-419):
- “Edit formula…”. (clicked.tsx:383)
- “Copy as LaTeX”. (clicked.tsx:394)
- “Open the work” (citation). (clicked.tsx:401)
- “Edit the page” / “Add a page” (citation page, p. 82). (clicked.tsx:402)
- “Go to the footnote”. (clicked.tsx:409)
- “Remove footnote”. (clicked.tsx:410)
- “Play from 4:05” (audio or video time stamp). (clicked.tsx:417-418)
- “Copy the time”. (clicked.tsx:419)

On a picture or video (clicked.tsx:425-432):
- “Open in the default app”. (clicked.tsx:427)
- “Text in it” › (lines the Mac read in the picture). (clicked.tsx:429)
- “Open in the browser” / “Open the picture's address” (picture from the web). (clicked.tsx:430)
- “Copy link”. (clicked.tsx:431)
- Paused film's words: “Copy”, “Select all text”. (components/image/video-text.tsx:205-208)

On picked words (clicked.tsx:436-460):
- “Look up” (meaning and Wikipedia). (clicked.tsx:438)
- “Search for “…””. (clicked.tsx:439)
- “Make a card”. (clicked.tsx:441)
- “Make a question” (a draft from these words). (clicked.tsx:456)
- “Writing help” › (the Writing help list). (clicked.tsx:458)
- “Highlight”. (clicked.tsx:459)
- “Copy”. (clicked.tsx:460)
- “Cut”. (clicked.tsx:461)
- With no grip (Review card, read-only page): only “Look up” on picked words, or spelling fixes on a word. (haligtree-editor.tsx:2270-2289)

Look up card (components/haligtree/word-define.tsx:311-359):
- “Copy the meaning”. (word-define.tsx:311)
- “Open in Dictionary”. (word-define.tsx:312)
- “Hide for this word”. (word-define.tsx:314)
- “Stop looking words up”. (word-define.tsx:315)
- WordNet look: “Opening WordNet…”. (components/haligtree/word-net.tsx:65)

Table controls (row/column grips, components/table/table-menu.tsx:111-150, table-controls.tsx:503-566):
- Column: “Insert column left”, “Insert column right”. (table-menu.tsx:121-122)
- “Sort column A to Z”, “Sort column Z to A”. (table-menu.tsx:125-126)
- “Duplicate column”, “Clear column contents”, “Delete column”. (table-menu.tsx:128-131)
- Row: “Insert row above”, “Insert row below”. (table-menu.tsx:138-139)
- “Duplicate row”, “Clear row contents”, “Delete row”. (table-menu.tsx:142-145)
- “Merge or split cells”. (table-menu.tsx:150)
- Grip “Select or move this row/column” (drag to reorder). (table-controls.tsx:503)
- “+” edge: “Add a row/column. Drag to add or remove”. (table-controls.tsx:566)

Picture's floating bar (components/image/image-menu.tsx:200-292):
- Width S / M / L. (image-menu.tsx:24, 202)
- Align left / centre / right. (image-menu.tsx:30, 219)
- “Caption”. (image-menu.tsx:232)
- “Save a copy”. (image-menu.tsx:244)
- “Painted”. (image-menu.tsx:256)
- “Black and white”. (image-menu.tsx:268)
- “Cut out the subject”. (image-menu.tsx:279)
- “Look”. (image-menu.tsx:287)
- “Delete image”. (image-menu.tsx:292)
- Picture's palette per note (As taken, Sepia, Two inks, Black and white): see section 7.

Code block controls (components/code/code-block-view.tsx, code-block-node-view.ts):
- Language picker (auto-detected), with “Line numbers” switch in it. (code-block-view.tsx:190-272)
- “Wrap lines” / “Keep lines whole”. (code-block-view.tsx:303)
- “Copy the code”. (code-block-view.tsx:313)
- “Name this file” (file name over the block). (code-block-node-view.ts:70-121)
- JSON: “Tree” / “Code” view; tree has “Copy value” ⌘C, “Copy path” ⇧⌘C, search keys and values, “Unfold all”, “Fold all”. (code-block-view.tsx:34-35, components/code/json-tree.tsx:268-329)
- Mermaid: “Open in full screen” / “Leave full screen”. (code-block-view.tsx:164)

Callout controls:
- Callout title field. (components/callout/callout-view.tsx:78)
- “Fold away” / “Show what is inside”. (callout-view.tsx:101)

File and PDF block controls (components/attachment/attachment-view.tsx):
- Width S/M/L and align. (attachment-view.tsx:39-141)
- “Open”, “Save”. (attachment-view.tsx:399-402, 483-494)
- “View”: “Fit width”, “Fit height”, “One page”, “Two pages side by side”, “White pages”, “Paper pages”, “Dark pages”. (attachment-view.tsx:414-435)
- Preview card (Quick Look style): “Import as a note”, “Open in its app”, “Close”. (components/attachment/file-look.tsx:114-123)

Drawing canvas (components/excalidraw/excalidraw-canvas.tsx):
- Tools: “Select”, “Move the canvas”, “Box”, “Circle”, “Triangle”, “Arrow”, “Line”, “Pen”, “Text”, “Picture”, “Eraser”. (excalidraw-canvas.tsx:81-98)
- Background: “The page”, “White”, “Cream”, “Grey”, “Blue”. (excalidraw-canvas.tsx:106-110)
- “Colour and line”. (excalidraw-canvas.tsx:363)
- “Undo”, “Redo”. (excalidraw-canvas.tsx:377-378)
- “Zoom out”, “Back to 100%”, “Zoom in”, “Fit the drawing in view”. (excalidraw-canvas.tsx:392-412)
- “More”: “Snap to the grid”, “Snap to other shapes”, “Keep the tool”. (excalidraw-canvas.tsx:419-468)
- “Finish drawing”. (components/excalidraw/excalidraw-view.tsx:199)
- Drawing in its own window. (components/excalidraw/drawing-window.tsx)

Graph block (components/graph/graph-view.tsx):
- S/M/L size. (graph-view.tsx:22)
- “Zoom out”, “Zoom in”, “Back to the start”. (graph-view.tsx:518-520)
- “Next colour” per line, edit formula, “Remove this line”, a slider per free letter. (graph-view.tsx:540-591)

Stickers (extensions/stickers.tsx):
- Sticker shelf: “Add a picture…”, “Take off the shelf”. (stickers.tsx:486-514)
- Sticker menu: “Bring forward”, “Send back”, “Duplicate”, “Add to sticker shelf”, “Peel off”. (stickers.tsx:754-759)
- Resize and turn handles. (stickers.tsx:777-778)

Find bar (components/search/search-bar.tsx):
- “Find”, previous/next match, “Close”. (search-bar.tsx:206-230)
- “Replace with”, “Replace this one” ↵, “Replace every match” ⌥↵. (search-bar.tsx:239-255)

Other in-note pickers:
- Emoji picker for a note's icon: “Change the icon”, “Search emoji…”. (components/emoji/emoji-button.tsx:40, emoji/icon-picker.tsx:159)
- Source panel (⌘E): “Document source”, “Close” Esc. (components/source/source-view.tsx:34-40)
- Contents block and outline: “Document outline”; empty says “Add headings and they'll show here.”. (components/toc/table-of-contents.tsx:241, toc/contents-view.tsx:161)
- Picture: double-click, or Space with the picture picked, opens “Look”. (components/image/image-look.tsx:180-196) (added in review)
- File card: double-click opens it in its own app. (components/attachment/attachment-view.tsx:473) (added in review)
- Drawing: double-click the drawing in the note to start drawing; “Done drawing”. (components/excalidraw/excalidraw-view.tsx:199, 251) (added in review)
- Graph: drag to move, pinch or ⌘-scroll to zoom, double-click to go back to the start. (components/graph/graph-view.tsx:519-520, 610-617) (added in review)

### 7. Options on a note (header, ⋯ menu, Details, properties, foot) (125)

Header row buttons (components/haligtree/note-extras.tsx:654-905):
- Place chip (“Inbox”, folder name, “Writing”) with its ways out, “Not in this list · …”. (note-extras.tsx:631, captures-view.tsx:875-880)
- List stepper ↓ ↑ (“1 / 23”). (captures-view.tsx:874)
- Note size (“N lines, N words”; click or ⇧⌘W: “Size of this note”). (components/count/note-size.tsx:118-139)
- Day written / edited (opens “Version history”). (note-extras.tsx:869-876)
- “Rate it” (stars; only gems and notes naming a source). (note-extras.tsx:882, components/haligtree/rate-it.tsx:46)
- “Read” (read through). (note-extras.tsx:885)
- “Open in its own window” ⌘O. (note-extras.tsx:891)
- “Details” / “Hide details” (⇧⌘D). (note-extras.tsx:896)
- “More” (⋯). (note-extras.tsx:902)
- “How I got here”: the notes you came through. (components/haligtree/came-by.tsx:77)
- Changed-line: “you changed your mind” line under the head. (note-extras.tsx:946, components/haligtree/changed-line.tsx)
- Note icon (emoji). (components/emoji/emoji-button.tsx:40)

The ⋯ menu (note-extras.tsx:906-941; items from the host: captures-view.tsx:883-893 and captureMenu components/capture-list.tsx:262-370; pages and gems items-view.tsx:1032-1053, 1295-1300):
- Page width row at the top: “Narrow”, “Wide”, “Full” (kept per note). (note-extras.tsx:907, lib/reading.ts:103)
- “This note” island: “See the original” (as first written; “Make these the note's words again”). (captures-view.tsx:884, 896)
- “Give it a title” (page). (items-view.tsx:1295-1300)
- “Show in list” / “Show in Files”. (note-extras.tsx:696, 735)
- “Deal with it” / “Where it went” island (capture in or out of the Inbox): “Done with it” (R). (lib/capture-links.tsx EXITS)
- “Keep it to see again” (P). (lib/capture-links.tsx EXITS)
- “Write it out” (W) and its folders. (capture-list.tsx:219-228)
- “Keep wondering about it” (H). (lib/capture-links.tsx EXITS)
- “Keep in Words” (terms). (capture-list.tsx:299)
- “Keep asking”. (capture-list.tsx:184-262)
- “Fill in its meaning” (terms, several). (capture-list.tsx:300)
- “Turn it into” ›: “Make it a task”. (lib/one-or-many.ts)
- › “Make it a goal…”. (capture-list.tsx:307)
- › “Add as a clue to a question…”. (capture-list.tsx:308)
- › “Make it a quote”. (capture-list.tsx:311)
- › “Make it a term”. (capture-list.tsx:312)
- › “Each quoted passage a gem”. (capture-list.tsx:313)
- › “Study it as a card” (term). (capture-list.tsx:303)
- “Keep in folder…” ⇧⌘M. (lib/one-or-many.ts folderLine)
- “Hide until…” › “Pick a day…”, “Show now”; shows “Hidden until …”. (lib/tasks.ts:556)
- “Back to the Inbox” (left the Inbox). (capture-list.tsx:184)
- “Merge into another note…”. (capture-list.tsx:184-262)
- “Open and look” island: “Open in…” › “Open over the page” ⇧⌥-click, “Open in a new tab”, “Open to the side” ⌥-click, “Open in a new window” (small or big), “Stick on the desktop”. (note-extras.tsx:721, 913; lib/open-ways.ts:14-18; lib/split.ts:74; lib/window-row.tsx:22)
- “Read” ›: “Read” (⌘L to edit). (note-extras.tsx:803)
- › “Read it to me” (Mac voice, words lit). (note-extras.tsx:804)
- › “Board view” ⌥⌘B. (note-extras.tsx:805)
- › “Show with times” (recording words). (note-extras.tsx:806)
- › “Reading queue”: “Add to queue”, “Read next”. (lib/reading-queue.ts:97)
- “Look” ›: “Quiet room” / “Leave the quiet room” ⇧⌘↵. (items-view.tsx:1295-1300, note-extras.tsx:707)
- › “Show the list” / “Hide the list”, “Show properties” / “Hide properties” (board shown). (captures-view.tsx:887-888, items-view.tsx:1295)
- › “Scrapbook look” / “Plain look”. (note-extras.tsx:703, scrapbookLine)
- › “Margin” (a column for your notes and its source). (components/haligtree/page-looks.tsx:68)
- › “Dictionary entry” (terms). (page-looks.tsx:69)
- › “Pictures’ palette” › “As taken”, “Sepia”, “Two inks”, “Black and white”. (page-looks.tsx:28-75)
- › “Links and mentions in a band” / “Links and mentions on full paper” (whole app). (note-extras.tsx:816-818)
- › “Contents always open” / “Contents when pointed at”, “Reading time left” (contents rail). (note-extras.tsx:823-827)
- › “Show details” / “Hide details”. (note-extras.tsx:831)
- “Keep” island: “Add to Favorites” / “Remove from Favorites”. (note-extras.tsx:920)
- “Add a tag…”. (lib/one-or-many.ts tagLine)
- “Date it…” (when it is about: 1831, 1818 to 1831, a day). (note-extras.tsx:703)
- “Change kind…” (Note, Task, Quote, Term, Link). (lib/one-or-many.ts, components/capture-kinds/capture-kind-picker.tsx:43-47, note-extras.tsx)
- “Make it private” / “Make it not private”. (lib/one-or-many.ts privateLine)
- “Archive” / “Unarchive”. (lib/one-or-many.ts archiveLine)
- “Edit” island: “Proofread” (spelling, grammar, style one at a time). (captures-view.tsx:885)
- “Writing tools” (page). (items-view.tsx:1299)
- “Version history”. (note-extras.tsx:925)
- “Make study questions” (capture; Hal AI drafts). (note-extras.tsx:927, components/haligtree/note-questions.tsx:212)
- “Collect what I copy into this note” / “Stop collecting into this note”. (note-extras.tsx:929-931)
- “Share” island: “Export” › “Copy link”, “Copy text” / “Copy title”. (note-extras.tsx:834, capture-list.tsx:349, items-view.tsx:1047)
- › “Share as picture…” (card or whole note as an image). (lib/share-card.tsx:876)
- › “Save attachments…”. (capture-list.tsx:352)
- › “Publish as a website…”. (capture-list.tsx:353)
- › “Save as Markdown…”, “Save as PDF…”, “Save as Word…”, “Save as JSON…”, “Save as HTML…”. (note-extras.tsx:844, lib/export.ts:24-30)
- “Move to a new book…” / “Move to book” › books, “New book…”. (lib/books.ts:305)
- “Bin” island: “Move to the Bin”. (lib/to-bin.ts:131)

Writing tools (the page's own menu and panel, components/haligtree/writer-tools.tsx:150-260):
- “Set a word aim” / “Word aim…”. (writer-tools.tsx:152, 236)
- “How it reads” (sentence length, adverbs, etc.). (writer-tools.tsx:154)
- “Proofread”. (writer-tools.tsx:155)
- “Mark mistakes as I write” / “Stop marking mistakes as I write”. (writer-tools.tsx:156, 240)
- “Focus on”: “Whole page”, “Sentence”, “Paragraph”. (writer-tools.tsx:232-234)
- Writing sound. (writer-tools.tsx:243)
- Word aim bar: “Nearly there:”, “Change the word aim”, “Clear the word aim”. (components/count/word-aim.tsx:139-150)

Version history (note-extras.tsx:500-546):
- “Version” slider, “The latest version” / “An older version, to read”, “Restore”, “Back to now” Esc. (note-extras.tsx:527-546)

Details panel of a capture (components/haligtree/captures-view.tsx:1120-1240):
- “Where it goes” (status): its ways out as rows, “Merge into…”, clue picker of pinned questions. (captures-view.tsx:1162-1175)
- “Kind” picker. (captures-view.tsx:1177)
- Kind fields: Quote: “Page or place”, “Year”. (components/capture-kinds/kind-fields.ts:44-45)
- Term: “Meaning or answer”, “Example”, “Language”. (kind-fields.ts:49-51)
- Link: “Title”, “Site”, “Status” (To read, Reading now, Done), “Rating”. (kind-fields.ts:55-58)
- #book tag: “Author”, “Status” (Want to read, Reading, Finished, Dropped), “Finished” date, “Rating”, “Takeaway”. (kind-fields.ts:79-83)
- “Also called” (aliases: “Another name…”, “Forget this name”). (note-extras.tsx:416-435)
- “Hide until” with “Pick a day…”, “Show now”. (components/haligtree/tasks-view.tsx:178)
- “Surfacing”: “Private” / “Not private”, “In Favorites” / “Add to Favorites”, “Remind me” (An hour from now, Tomorrow, Next week, A month from now, “Remind me…”), “Archive” / “Unarchive”. (captures-view.tsx:1184-1197, items-view.tsx:1717)
- “Where it came from”: who said it (opens their page in Sources), where (book, page; PDF page link). (captures-view.tsx:1199-1215)
- “Thoughts on this note” (dated glosses timeline). (components/haligtree/gloss-line.tsx:304)
- “Linked from” (lineage). (components/haligtree/lineage.tsx:128)
- “Links”: local graph, “1 step” / “2 steps”, “Fit”. (note-extras.tsx:1054-1063)
- Same book (other notes from the same PDF). (components/pdf/same-book.tsx)
- “Like this note” (similar notes, “Link it from this note”). (components/haligtree/similar-notes.tsx:76-85)
- “Recent”. (components/haligtree/recent-island.tsx:56)
- “Details”: its number, caught on (device), weather then, time spent writing, came from (app and window), page address, what you had picked, “Caught” date (changeable), “Save its pictures and files…”. (captures-view.tsx:1229-1240)
- Link field on a kind: “Link something else”, “Take the link off”, “Today's page” / “Yesterday's page” to link a day. (note-extras.tsx:373-385)

Property strip under the title (components/haligtree/property-strip.tsx):
- “Add property” (⌥⌘P or `Name:: value`). (property-strip.tsx:282)
- “Kind of value”: “Text”, “Number”, “Date”, “Yes or no”, “Choice”, “Link”. (property-strip.tsx:303-320, main/property-words.ts)
- Rename a property, edit value (“Or type one”), “Remove”. (property-strip.tsx:687-836)
- “Give it to every note tagged” (super tag fields). (property-strip.tsx:829)
- “Add a tag” chip and tag chips. (property-strip.tsx:566-573, components/haligtree/tag-icon.tsx)

Foot of the note (components/haligtree/note-foot.tsx:26, mentions.tsx):
- “Mentions” (folded line with counts, under the box editor). (mentions.tsx:161-175)
- “N linked mentions” with each line. (mentions.tsx:180)
- “N unlinked mentions” (folded), “Link it” / “Make this mention a link”. (mentions.tsx:124-188)
- “N links out” (what this note links to, and names it mentions). (mentions.tsx:192)
- Mention row menu: “Open”, “Add to queue”, “Read next”. (mentions.tsx:300-304)
- Footnotes and References / Works Cited list at the foot. (extensions/footnotes.ts:161, extensions/citation.tsx:263)

Beside and under the page:
- Thought bar: “Add a thought…”; Enter keeps a dated gloss (a clue on a question); its clock or ↑ shows earlier ones to reword. (components/haligtree/thought-bar.tsx:20-190)
- Contents rail beside long notes (“On this page”, reading time left). (components/toc/toc-rail.tsx, toc/rail-head.tsx:6, toc/rail-first.tsx:74)
- Margin people panel on a page: “In the margin” (each person the page names, their words to “Insert” or drag), “Words to use” (word gems sharing a tag). (components/haligtree/marginalia.tsx:99-216)
- Folder margin on a page written from a folder: its gems and highlights to quote (“Insert”). (marginalia.tsx:236-293)
- Margin source (who, where, year) when the “Margin” look is on. (note-extras.tsx:863)
- Dictionary entry look for a Term. (note-extras.tsx:946)
- Read-through view (from “Read”): “How far down the page”, “Stop reading”, “Next”, “Back”, “Another tag”. (components/haligtree/read-through.tsx:614-1118)
- Kept panel on gems/pages/questions: “Add a thought”, “Study this”, “Read through” ⇧⌘R, “New question”, study task for each, “Move to the Bin”, “Every one on show” ⌘A. (components/haligtree/kept-panel.tsx:28-145)
- Private gate (a private note blurred until opened). (components/haligtree/private-gate.tsx)
- A question's page: header buttons “Read its clues” (one at a time, newest first), “Add a clue”, “Answered” (asks for one line, what you concluded, kept on the question above its clues as its “Answer”) / “Open it again”; its ⋯ menu adds “Answered…”, “Stop asking” (or “Open it again”), “Show in quick capture” / “Hide from quick capture”, “Copy the question”. (h/questions-view.tsx:378-384, 431-442, 478, 502-512) (added in review)
- Details panel of a gem or page (items-view): “Kind” picker and kind fields; “Comes back”: “In Review, on a schedule” / “Now and then” / “Often” / “Not at all”. (h/items-view.tsx:1455-1471) (added in review)
- Gem Details: “A question this answers” field (makes it a Review card). (h/items-view.tsx:1489) (added in review)
- Gem Details: “Blank the selected words” / “Blank more of the selected words” (cloze), with the blanks panel: a hint inside each blank, “Ask together” / “Ask apart”, and “blank them again” when the note changed. (h/items-view.tsx:1495-1500, h/blank-panel.tsx:37) (added in review)
- Gem Details: “Next review” date, its review history, and “Forgotten N times. … try rewriting it.” after four lapses. (h/items-view.tsx:1501-1507, h/review-view.tsx:1572) (added in review)
- Gem Details: “Behind the answer” (the bigger story, shown after the answer in Review). (h/items-view.tsx:1527-1531) (added in review)
- Gem Details: “Grow it”: “Start a page” (from this gem; after 200 words of thoughts it says “that is a page already”), “Study this…” (a task with this linked). (h/items-view.tsx:1532-1545, 1781-1800) (added in review)
- Gem Details: “Wrong?”: “This turned out wrong…”, then “What is actually true? Enter to save” makes a corrected gem and takes this one out of Review (“Replaced”). (h/items-view.tsx:1551-1557, 1805-1812) (added in review)
- Gem Details: “Surfacing” with “Remind me”, Favorites, private, archive; then lineage, local graph, same book, similar notes, recent. (h/items-view.tsx:1510-1550) (added in review)
- After “Keep it to see again” (P) on a capture, the notice offers “Add a question” (Q) for Review, with Undo. (lib/capture-links.tsx) (added in review)
- “Remind me…” typed time (“Try: 4 pm, 2 days, in 5 weeks…”, ↵), and “Clear the reminder”. (h/items-view.tsx:1745-1773) (added in review)


## Part B (792 bullets, 764 before review; a bullet that names several labels counts once): Settings, menus, windows, Mac hooks, imports, exports, books, onboarding, looks, sounds, keys, ⌘K

Read from the code on 15 Dec. SV = src/renderer/src/components/haligtree/settings-view.tsx. IDX = src/main/index.ts. Every Settings row is also found by the search field at the top of Settings, and most are reached from ⌘K by name.

### Settings: the page itself (7)
- “Settings”: ⌘, ; app menu “Settings…”; ⌘K “Settings”; quick capture ⋯ “Settings”; small note window menu. (app-menu.ts:58, home.tsx:2846)
- Section list on the left, 12 sections: “Your book”, “Appearance”, “Writing”, “What comes back to you”, “Review”, “Tasks”, “Calendar”, “Scenery”, “Sound”, “Import and backups”, “Keys”, “Help”. ↑ ↓ or J K move. (SV:302)
- Settings search field: finds a row by name, line or keywords across all sections. (SV:736)
- “Settings on this page” contents rail, ⇧⌘O. (SV:738)
- “Back to top” button at the foot. (SV:1637)
- “More about …” (the small mark after a row's name): point at it for the row's longer note. On every row that has one. (SV:275) (added in review)
- “Turn on …” link on a greyed row: a row that needs another switch says so and turns it on in place (“Turn on Scenery”), and “Show both” on the bubble rows when the timer shows only in the note. (SV:540, SV:546) (added in review)

### Settings: Appearance > Colours (11)
- “Theme”: theme tiles, point to try, click to keep. 14 themes: github, midnight, paper, dark, light, catppuccin, dracula, gruvbox, tokyonight, obsidian-nord, everforest, kanagawa, adwaita, rose-pine, plus any loaded from a file. (SV:748, lib/theme.ts:22)
- “Turn the dial”: the same themes on a dial, drag or ← →. (SV:752, theme-dial.tsx)
- “Accent”: the book's accent colour, nine swatches, each book its own. (SV:1885, settings-show.tsx:1323)
- “Dark frame”: the strip round sidebar and page goes dark. (SV:754)
- “How dark”: depth of the dark frame. (SV:763)
- “Grain”: grain on the dark frame. (SV:767)
- “Smooth scrolling”: wheel and trackpad glide. (SV:757)
- “Tabs fade into the bar”: tab look. (SV:760)
- “Style”: “Soft”, “Brutal” or “Paper” drawing style in any theme. (SV:770, components/theme/style-picker.tsx, lib/theme.ts:73)
- “Colours from a file”: load a .json or .css theme, and save a starter theme file. (SV:795, SV:2117, settings-show.tsx:194)
- “Preview on hover”: switch on the Theme row; on, pointing at a theme tile wears it until you click; off, a click wears it. (SV:750) (added in review)

### Settings: Appearance > app icon and Dock (2)
- “App icon”: pick the Dock icon. (SV:773)
- “Dock number”: what the Dock badge counts. Mac only. (SV:792)

### Settings: Appearance > Layout (31)
- “Page width”: how wide notes and pages are; also in a note's ⋯ menu. (SV:798)
- “Articles in the reader”: article width, as wide as notes or a book column. (SV:800)
- “Motion”: things ease in and out, or not. (SV:802)
- “Blurring”: private notes blurred in lists until pointed at; also ⌘K “Turn blurring on/off”. (SV:806)
- “Lock private notes”: Touch ID or Mac password before a private note opens. Mac only. (SV:812, private-gate.tsx)
- “Dim when you leave”: Haligtree fades when another app is in front. (SV:821)
- “Highlights”: “Soft” or “Rich” highlight colours. (SV:824)
- “Tag look”: “Solid” or “Dot”. (SV:826)
- “Paper”: plain, dots or grid. (SV:828)
- “Rule under the title”: a printed line under a note's title. (SV:830)
- “Pictures on film”: pictures printed on the paper. (SV:834)
- “Pictures in notes”: default picture width (S, M, L per picture in its own menu). (SV:837)
- “Icons”: “Lines” or each page's emoji. (SV:839)
- “Folders”: Mac folder, a line, or Haligtree's drawing. (SV:841)
- “Contents style”: “Rail” or “Lines” for a long note's heading list. (SV:843)
- “Coloured icons”: sidebar icons in colour or one colour. (SV:845)
- “New” button: the floating “New” at the bottom right, on or off. (SV:849)
- “Tilt pictures in notes”: a picture leans to the pointer. (SV:859)
- “Link pictures”: “Fill” or “Whole” on link cards. (SV:863)
- “Margin marks”: hand-drawn marks, like a line through a finished task. (SV:865)
- “Progress bars”: how every filling bar is drawn. (SV:869)
- “Session bubble”: the focus bubble's shape. (SV:872)
- “Session timer shows in”: where a focus session's time shows. (SV:874)
- “Count in a session”: counts down from 5 before the clock starts. (SV:876)
- “Bubble sits”: round the notch or where you put it; also the bubble's right-click. (SV:880, IDX:6612)
- “Steps aside for the pointer”: bubble and corner cards glide away. (SV:884)
- “Pictures in lists”: a note's first picture at the end of its row. (SV:888)
- “Covers” and “Torn edges”: what a note with no picture wears on its card; tiles torn round the edge. (SV:892, SV:893, settings-looks.tsx:55)
- “Shapes on decks”: a coloured shape per deck in Review. (SV:897)

### Settings: Appearance > you (2)
- “Your photo” with a bio field: your face in the Feed, replies and People. (SV:901, SV:3093)
- “Avatars”: the face a source wears until it has a picture. (SV:903)

### Settings: Appearance > Selection bar (2)
- “Buttons”: pick which buttons show on the bar over selected words; also ⌘K “Customize selection bar…”. (SV:909, bar-choice.tsx:91)
- “Icons” or “Icons and text” for that bar. (bar-choice.tsx)

### Settings: Appearance > Window placement, quick capture (10)
- “Keep quick capture centred”. (SV:913)
- “Auto-close quick capture”: puts itself away when you click into another app; also quick capture ⋯ “Close when you click away”. (SV:917, App.tsx:2712)
- “Dim quick capture”. (SV:920)
- “Hide capture buttons”: also quick capture ⋯ “Hide buttons” ⌥⌘,. (SV:924, App.tsx:2701)
- “Side panel in quick capture”: Inbox, Tasks, Review and Saved beside it; ⌘\ in quick capture. (SV:168, placed SV:928)
- “One line to start”: opens as one line like Spotlight. (SV:929)
- “Glance tabs”: Write, Notes, Today, Calendar and Review as tabs on the one line. (SV:933)
- “Where quick capture appears”. (SV:937)
- “Which screen”: pointer's screen or last one. (SV:939)
- “Stickies with AeroSpace”: a rule to paste into ~/.aerospace.toml. It sits in What comes back to you > Keeping it quiet, after “Sticky note material”, not in Window placement. (SV:154, placed SV:1378) (corrected in review)

### Settings: Appearance > Sidebar and tabs (13)
- “Open Haligtree to”: the start page. (SV:943)
- “Sidebar look”: all rows, or notes with places in a ribbon of icons. (SV:950, settings-show.tsx:1367)
- “Sidebar side”: left or right. (SV:952)
- “Sidebar style”: “Inset” or “Island”. (SV:954)
- “Peek the hidden sidebar”: hidden sidebar slides out at the edge. (SV:956)
- “Page previews”: hover card for a sidebar row. (SV:960)
- “Folders in the sidebar”: Writing’s folders under Writing, Gems’ under Gems, with their groups. (SV:902)
- “Sidebar”: which sections show, drag to order; also ⌘K and sidebar right-click “Customize the sidebar…”. (SV:985, places.tsx ShowList)
- “Quick capture tabs”: which tabs, drag to order. (SV:986)
- “Show everything”: at the sidebar foot after a long break, and in ⌘K. (home.tsx:2638)

### Settings: Appearance > Text (6)
- “Text font”. (SV:989, font-picker.tsx)
- “Heading font”, with “Same as text”. (SV:992)
- “Handwriting”: the hand saved lines are written in. (SV:995)
- “Notes only”: the font only for your writing. (SV:997)
- “Text and controls size”: ⌘+ ⌘− ⌘0, View menu “Bigger”, “Smaller”, “Actual Size”, ⌘K “Make everything bigger/smaller”. (SV:495, app-menu.ts:129)
- “Text size”: only the words in notes, ⌥⌘+ ⌥⌘−, “Back to 100%”. (SV:473)

### Settings: Scenery (15)
- “Scenery”: paintings or your own folders where you rest. (SV:1005)
- “Folders”: picture folders for scenery, with counts. (SV:2263)
- “Another picture”: “Show another”. (SV:1009)
- “Celebrate milestones” with “Try a celebration” (also ⌘K). (SV:1019)
- “Celebrations folder”. (SV:2318)
- “What plays for each”: one row per moment (“A task done”, “A sticky's list done”, “Today's tasks done”, “Inbox empty”, “100th capture and other counts”, “Days in a row”, “A note from a year ago”, “A question answered”, “A goal halfway”, “A goal 30 days away”, “A goal a week away”, “A goal's day”, “Getting started, all done”), each choosing “Haligtree’s drawing” (“Just the tick” for a task), “Your file” or “Giphy”, with “Preview”, a Giphy search per moment where a GIF can be pinned or “Use a random one”, and files removed one by one with Undo. (SV:2380-2394, SV:2437-2575, SV:2599-2670) (corrected in review)
- “Pick favorites”. (SV:2726)
- “Giphy search words”. (SV:2702)
- “Giphy key”. (SV:2706)
- “When there is nothing to do”. (SV:1029)
- “Journal”: picture at the top of day, week, month pages. (SV:1030)
- “Recaps”. (SV:1031)
- “Focus”: picture behind ⇧⌘F Focus. (SV:1032)
- “Match the hour”. (SV:1040)
- “Dimness” and “Film grain”. (SV:2300, SV:1044)

### Settings: Writing > As you write (20)
- “Math as you type”: end a line with = for its answer. (SV:1051)
- “Pause the video while I type”. (SV:1054)
- “Fold headings”. (SV:1058)
- “Line numbers”; also ⌘K “Turn line numbers on/off”. (SV:1062)
- “Relative” line numbers, Vim style. (SV:1067)
- “Title at the top”: title shows faintly once scrolled away. (SV:1072)
- “Properties”: under title, above text, or in the right margin. (SV:1076)
- “Name long notes for me”: Hal AI gives a long-named note a short name. (long-names.tsx:112, placed SV:1078)
- “Dates and times lit”. (SV:1079)
- “Files in the / menu”: unused pictures and files listed in /. (SV:1083)
- “Spellcheck”, off to start in every book, plus “Spellcheck in” languages off the Mac. (SV:1086, spell-languages.tsx:49)
- “Word meanings”: one word in quick capture shows its meaning. (SV:1097)
- “Vim keys”; also quick capture ⋯ “Vim keys”. (SV:1099)
- “Jump by line numbers”: 4j by numbered lines. (SV:1103)
- “Typewriter scrolling”; also ⌘K toggle. (SV:1108)
- “Dim all but the current line”. (SV:1112)
- “Typing sounds”. (SV:1116)
- “Words to write today”: a daily word goal line on Today. (SV:1120)
- “Look things up as I search” and “Sites asked”: web lookups in ⌘K. (SV:1126, SV:1129)
- “Rename the long ones I have…”: under “Name long notes for me”, a look over every long-named note and task first, then each given a short name by Hal AI, the long one kept. Only on a Mac with Apple Intelligence. (long-names.tsx:121) (added in review)

### Settings: Writing > Citations, voice, capture (11)
- “Style”: citation style (APA and others). (SV:1138)
- “Cite as”: “(Shelley, 1831)” or a number. (SV:1140)
- “Zotero”: Zotero library as sources to cite, with two buttons: “Bring in” (read from Zotero while it is open, else its library file) and “Better BibTeX file…” (a Better CSL JSON or BibTeX export). Settings > Writing > Citations. (SV:1142-1144, main/zotero.ts) (corrected in review)
- “Talk to type: tap/hold”: dictation key and how it is used. (SV:1522, main/dictation.ts)
- “Transcribe voice notes as you record them”. (SV:1535)
- “Tidy transcripts”: drop ums and repeats. (SV:1539)
- “Keep the recording with the words”. (SV:1543)
- “Where your notes come from”: counts which app and page captures came from. (SV:1550, usage-stats.tsx)
- “Keep the words you had picked”: picked words in the app you were in kept with the capture. (SV:1554)
- Under “Keep the words you had picked”: when the Mac has not allowed Haligtree to read picked words, a line says so with “Open Accessibility…”. It is a permission line, not a list of apps. (SV:193-208) (corrected in review)
- “Hal AI”: on-device Apple Intelligence: checks typed answers, hints (H), cards from a chapter, names groups and recordings, Feed insights. This is the same one switch as Settings: Review “Hal AI” (it sits in Review, SV:1426), not a second row in Writing; on a Mac without it the row says why instead. (SV:3197-3219) (corrected in review)

### Settings: Sound (13)
- “Sounds”; also ⌘K “Turn sounds on/off”. (SV:1148)
- “Music in your digest”. (SV:1156)
- “Haptic taps”. (SV:1159)
- “Volume”. (SV:1163)
- “While you write”: soundscape “Off”, “Shore”, “Rain”, “Hearth”. (SV:1166, writing-sound.tsx)
- “Session ticking”; also the bubble's right-click “Ticking clock sound”. (SV:1172, IDX:6604)
- “Session sound volume”. (SV:1178)
- “Session sound”: Clock, Old clock, Wall clock, Pocket watch, Desk clock, Mantel clock, Grandfather clock, Dark pulse, Heartbeat, Tense loop, Approaching, Braam. (SV:1181)
- “Clock under cinematic sounds”. (SV:1191)
- “Gleam on the bubble”. (SV:1199)
- “Smoke in the bubble”. (SV:1203)
- “Sound pack”: Soft, Aero, Organic, Glass, Minimal, Crisp, Retro, Arcade, Industrial, Calm. (SV:1210, sound-packs.tsx, lib/sound.ts:488)
- Talk to type sample sound and the shortcut row. (SV:1522)

### Settings: What comes back to you (34)
- “Gems”, “Notes”, “Quotes”, “Highlights”, “Pages”, “Questions”, “Old captures”, “Someday goals”: each on or off, with “Rarely”, “Sometimes” or “Often”. (8 rows, SV:2212 ComeBackRows, BACK_ROWS SV:2195)
- “Private ones too”: private notes come back in the Feed. (SV:1219)
- “Start here” on Home. (SV:1222)
- “On your desk”: how often goal cards come onto the desktop. (SV:1225)
- “Hints”: how often quick capture shows something you kept, with self-tuning note. (SV:1229, SV:2237)
- “Memories”: some hints are memories. (SV:1235)
- “Questions in view”. (SV:1238)
- “Newest reaches back”: days in the Newest panel (⇧⌘Y). (SV:1241)
- “Goals on Home”: “Off”, “Nearest”, “Chosen”; “How many”; chosen goal rows. (SV:1247, SV:1252, SV:1662)
- “Time as dots”: menu bar time gone as beads or bars. (SV:1258)
- “Marked days”: next marked days in the menu bar menu. (SV:1262)
- “Goal nudges”. (SV:1265)
- “Top tasks”: how many top tasks start Today. (SV:1270)
- “Close the day”: time each evening, on or off. (SV:1273)
- “Habits this season”: habit list ticked on Close the day. (SV:1277, habits.tsx:49)
- “For tomorrow, at night”. (SV:1279)
- “Close the day”: “At a time” or “At sunset”, and with sunset “Sunset in” (the city whose sun is read). (SV:1184, sun-setting.tsx:39) (corrected 17 Dec)
- “Welcome back”: a line about what came due while away. (SV:1284)
- “Your Mac's calendar”: events on Today and the week, read only. (SV:2932, main/mac-calendar.ts)
- “Offers from your notes”. (SV:1288)
- “A thought for later”: thought bar under each note. (SV:1292)
- “Your notes in Spotlight”: ⌘Space finds notes. Mac only. (SV:1296, main/spotlight.ts)
- “Your digest, on Home” with “Show it now”. (SV:1300, wrap-story.tsx:3095)
- “Hal AI’s read, in the digest”. (SV:3177)
- “Morning sort”. (SV:1305)
- “Inbox shows”: how far back. (SV:3024)
- “Put away captures I haven't sorted after”. (SV:3051)
- “Put away everything before”: one dated Archived folder. (SV:3075)
- “Day ends at”. (SV:1311)
- “A working day”: hours a day holds. (SV:2904)
- “Back after a while”: after N days away only Inbox, Journal, Tasks show. (SV:1315)
- “Daily tidy”. (SV:1319)
- “Habits and goals together”: 5, 7, 10, “No limit”. (SV:1324)
- “Deciding day”: weekly day to decide what waited. (SV:1328)

### Settings: What comes back to you > Keeping it quiet (8)
- “Quiet hours”. (SV:1352)
- “Sticky notes and goal cards step away too”. (SV:1357)
- “Safe mode”: nothing unasked, ⌥⌘S; also View menu, menu bar, ⌘K. (SV:1361)
- “Step away in meetings”. (SV:1368)
- “Open at login”. (SV:1372)
- “Sticky note material”: paper or glass. (SV:1375)
- “Hide from recordings”: one switch for every window; ⌘K turns it on or off too. (SV:1248) (corrected 17 Dec)
- “Each day's mood”: day pages placed low to bright on this Mac. It sits in Settings > Calendar > In the Journal, not under Keeping it quiet. (SV:3152, placed SV:1482) (corrected in review)

### Settings: Review (13)
- “Finish”: what Review's decks and cards are made of. (SV:1396)
- “How much to remember”: retention, with a 30-day cost preview. (SV:1399, SV:381)
- “New cards a day”. (SV:1405)
- “Limit reviews a day”. (SV:1408)
- “Lighter days”: pick days kept light. (SV:1418)
- “Cards made while reading”: “Study only” or “Also keep as gems”. (SV:1422)
- “Grades”: “Two” (Forgot, Got it) or “Four” (Again, Hard, Good, Easy). (SV:1424)
- “Hal AI” toggle for study. (SV:3208, placed SV:1426)
- “Review reminder”. (SV:1427)
- “Fit to my memory”. (SV:1433, study.tsx:121)
- “Exam nudges”. (SV:1438)
- “Name N recordings after their events…”: under “Hal AI”, while recordings still have plain names (“Recording, 8 Nov at 15:28”), a look over the list, then each named after its calendar event or by what was said in its first minutes. (long-names.tsx:141-160, SV:1422) (added in review)
- New cards halved by themselves: when reviews are more than a day overdue, a line under “New cards a day” says new cards are cut to half until the queue is finished; no switch. (SV:2165-2173, placed SV:1417) (added in review)

### Settings: Tasks (13)
- “Day progress and planning hints”. (SV:1444)
- “A short Today”. (SV:1451)
- “Carried over too often”. (SV:1456)
- “At a task's time”: task reminders. (SV:1463)
- “Focus timer and site blocking”: master switch; off hides the rows below. (SV:1469)
- “Start the next round by itself”. (SV:1511)
- “When the Mac sleeps”. (SV:1514)
- “Block websites in focus sessions”. (SV:2960)
- “Block the big three”: YouTube, Twitter, LinkedIn. (SV:2966)
- “Sites to block”, with “Social media” in one click. (SV:2972)
- “Only allow some sites”. (SV:2974)
- “Work hours”: blocking on a schedule. (SV:2981)
- “Browser access”. (SV:3003)

### Settings: Calendar (6)
- “Show the time gone in the Journal”. (SV:1478)
- “Where you wrote it”: town for each Journal entry. (SV:1483)
- “Fill in the weather”: MET Norway. (SV:1487)
- “What your journal shows about you”. (SV:1492)
- “What the Week page shows”: same switches as the Week page's ⋯. (SV:1495)
- “Show a second time zone”. (SV:1504, calendar-events.tsx:1413)

### Settings: Your book (9)
- “Reader card”: title, start day, milestone stamps, “Randomize”. Also ⌘K “Your reader card”. (SV:1565)
- “Books”: each book's row with its menu; “New book”; “Sandbox”. (SV:1570, SV:1798-1860)
- Book menu: colour swatches, “Rename…”, “Show in Settings”, “Delete…”. Reached by right-click on the book name at the sidebar foot, a spine on the shelf, its Settings row and its ⋯. (books.tsx:103)
- “Accent” per book (also Appearance). (SV:1885)
- “A clean slate”: “Start fresh…”, “Hold to start fresh”, “Not now”, then “Open Archive”. Also ⌘K. (SV:1573, start-fresh.tsx:68)
- “Book as a folder”: book written out as Markdown files and kept up to date; “Choose and turn on…” or “Change…” folder, “Show in Finder”, a switch. It sits in Settings > Import and backups, not Your book. (SV:2773-2795, main/book-folder.ts) (corrected in review)
- “Open Markdown files here”: “Make Haligtree the default” for .md files, then says “Haligtree opens them”. It sits in Settings > Import and backups. (SV:3222-3236, placed SV:1604, main/default-app.ts) (corrected in review)
- “Saved pages’ pictures”: how many pictures saved reader pages keep and their size, with a clear to the Bin (pages fetch them again online). It sits in Settings > Import and backups. (SV:3283-3310, placed SV:1613) (corrected in review)
- “Make pictures smaller”: shrink kept pictures, with Undo that puts them back as they were. It sits in Settings > Import and backups. (SV:3312-3348, placed SV:1614, main/smaller-pictures.ts) (corrected in review)

### Settings: Help (9)
- “Welcome”: replay the two-minute film. (SV:2355)
- “What pages are for”: one line the first time you reach a page. (SV:2367)
- “Getting started”: the first-steps list. (SV:2372)
- “Tour”: “Show me around”. (SV:1578)
- “Sandbox”: “Open the sandbox”, or “Back to my notes” and “Hold to reset”. (SV:1581)
- “Shortcut sheet”: shows its key. (SV:1590)
- “Permissions” with “N of 8 granted”: “Microphone”, “Screen Recording”, “Contacts”, “Calendars”, “Reminders”, “Notifications”, “Camera”, “Documents folder”, each asked in place, with a drag helper window. (8 rows, SV:370, permissions.tsx:31, main/permissions.ts:164)
- Unused pictures “Find them”: the same row as Settings > Import and backups “Unused pictures and files”; it is not in Help (counted twice). (SV:1615) (corrected in review)
- Other apps (MCP) read log: which app read what, or “No app has read this book yet”, shown under “Other apps” in Settings > Import and backups when it is on; not in Help. (SV:2815-2825, placed SV:1612) (corrected in review)

### Settings: Import and backups (12)
- “Import”: “Apple Notes…”, “Obsidian or Notion…”, “Files…”, “Into another book…”. (SV:1598)
- “Export everything”: preview, then a Markdown folder plus JSON. (SV:1606)
- “Other apps”: a read-only MCP server on 127.0.0.1:47321; private notes never read; who read what listed. (SV:1609, main/mcp-server.ts)
- “Unused pictures and files”: “Find them”, to the Bin; also ⌘K “Clear unused pictures…”. (SV:1615)
- “Daily backup”: always on, last 5 kept, with the folder. (SV:1621, main/backup.ts)
- “Restore from a backup”: “Restore…”; also ⌘K and menu bar. (SV:1622, restore-ask.tsx)
- “Markdown copies”: each capture also kept as a .md file. (SV:1625)
- Backup folder controls under “Daily backup”: “Back up now”, “Choose another folder…”, “Use the usual place”, the last backup's age, and a “Backups have stopped” line naming why. (SV:2023-2067) (added in review)
- Daily copies browser under “Daily backup”: each kept day with “Open” (read its notes without writing anything) and “Bring back” on one note (Undo), or “Restore as a new book” beside this one. (SV:1918-1955) (added in review)
- “Deleted books”: each deleted book's kept copy with “Bring back” (back on the shelf) or “Hold to delete” (gone for good). (SV:1975-1985) (added in review)
- “Put the old folders back” / “Move the old folders into Writing”: undo or redo the one-time move of Writing's and Gems' folders into Folders. (SV:2071-2078) (added in review)
- “Export your book” preview: what the copy holds, then “Save to a folder…” or “Not now”, with a stop on the orb while it exports. (SV:2835-2880) (added in review)

### Settings: Keys (1)
- “Every key”: every shortcut in groups, each changeable or clearable, with clash warnings. (SV:1630, SV:2086, lib/keys.ts)

### App menu bar (34)
Source: src/main/app-menu.ts.
- “About Haligtree”. (app-menu.ts:53)
- “What's new”: dated changelog with “Show me”. (app-menu.ts:55, whats-new.tsx)
- “Show the welcome again”. (app-menu.ts:56)
- “Settings…” ⌘,. (app-menu.ts:58)
- “Services” (Mac). (app-menu.ts:60)
- “Hide Haligtree”, “Hide Others”, “Show All”. (app-menu.ts:62-64)
- “Quit Haligtree”. (app-menu.ts:66)
- File > “Quick capture” (capture key, ⌘. by default). (app-menu.ts:73)
- File > “New note”. (app-menu.ts:74)
- File > “New note in a small window” ⌥⌘.. (app-menu.ts:75)
- File > “New page”. (app-menu.ts:76)
- File > Import > “From Obsidian or Notion…”. (app-menu.ts:81)
- File > Import > “From Apple Notes…”. (app-menu.ts:82)
- File > Import > “Files, Anki Decks or CSV…”. (app-menu.ts:83)
- File > “Export everything…”. (app-menu.ts:86)
- File > “Close” ⌘W. (app-menu.ts:90)
- Edit > Undo, Redo, Cut, Copy, Paste, Paste and Match Style, Delete. (app-menu.ts:96-103)
- Edit > “Select All” ⌘A: picks every row in a focused list, else the words. (app-menu.ts:104)
- Edit > “Speech” > Start Speaking, Stop Speaking (Mac). (app-menu.ts:105)
- View > the 12 places: “Inbox”, “Home”, “Journal”, “Writing”, “Questions”, “Gems”, “Review”, “Tasks”, “Calendar”, “Feed”, “Books”, “Map”. (app-menu.ts:30, :111)
- View > “Show or Hide Sidebar” ⌘B. (app-menu.ts:114)
- View > “Split the Page” ⌘\. (app-menu.ts:115)
- View > “Open in a split to the right” ⌥⌘\. (app-menu.ts:116)
- View > PDF “Continuous Scroll”, “Single Page”, “Two Pages”. (app-menu.ts:119-121)
- View > “Read the Page Again” ⌘R: reload an article in the reader. (app-menu.ts:123)
- View > “Safe Mode” ⌥⌘S. (app-menu.ts:125)
- View > “Actual Size” ⌘0, “Bigger” ⌘+, “Smaller” ⌘−. (app-menu.ts:129-132)
- View > “Enter Full Screen”. (app-menu.ts:134)
- View > Reload ⌥⌘R, only when run from source. (app-menu.ts:136)
- Window menu (standard). (app-menu.ts:139)
- Help > “What Haligtree can do”: the Powers page. (app-menu.ts:143)
- Help > “Keyboard shortcuts”. (app-menu.ts:144)
- Help search field (standard). (app-menu.ts:141)
- Note: View lists 12 places; Questions and Map are in it, but Projects, Archive, Settings pages are not.

### Dock menu (6)
Right-click the Dock icon. (IDX:5734)
- “Quick capture” (IDX:5734)
- “New note” (IDX:5734)
- “New note in a small window” (IDX:5734)
- “Today” (IDX:5734)
- “Show sticky notes”: a tick box, on or off. (IDX:5677) (corrected in review)
- Away lines, while quiet hours or a meeting hide the desk: “Hidden for a meeting” / “Hidden for quiet hours” with “Show anyway”, or “Shown anyway…” with “Hide them again”. (IDX:2091-2094, IDX:5676) (added in review)

### Menu bar icon (tray) menu (17)
Source IDX:5820-5935. The icon also shows a title with counts.
- “N tasks due now”: opens Tasks. (IDX:5838)
- “N to review”: opens Review. (IDX:5839)
- “Session running, N min”: opens the main window. (IDX:5840)
- “Goals” heading, the next 3 goals with days left and time gone; click opens the goal. (IDX:5820, :5843)
- “Marked days”: next 2 marked days with days to go. (IDX:5845)
- “Back to my notes” and “Reset the sandbox…” (in the sandbox). (IDX:5852)
- “Record a call or lecture” ⌃⌥⌘M; while recording “Recording”, “Note this moment” ⌃⌥⌘M, “Stop and keep the recording”. (IDX:5854-5857)
- “Collect what I copy” ⌃⌥⌘C; while on “Collecting · N copies”, “Open “note””, “Stop collecting”. (IDX:5859-5863, main/collect.ts)
- “Open Haligtree” ⌘.. (IDX:5864)
- “New note in a small window” ⌥⌘.. (IDX:5866)
- “Close the day…”. (IDX:5867)
- “Time gone” submenu: Today, This week, This month, This year as bars or dots. (IDX:5869)
- “Book: name” submenu: each book (radio), “New book…”, “Open the sandbox…”, “Restore from a backup…”. (IDX:5879-5891)
- “Import” submenu: “From Obsidian or Notion…”, “From Apple Notes…”, “Files, Anki Decks or CSV…”, “Into another book…”. (IDX:5893-5900)
- “Safe mode” ⌥⌘S checkbox. (IDX:5903)
- “Sticky notes” submenu: away lines (“Show anyway”, “Hide them again”), “Show sticky notes” ⌃⌥⌘N, “Bring them here”, tuck lines (“Fold every card into its pill”, “Open the cards it folded”), one line per sticky on the desk, “Tidy them” ⌃⌥⌘T, “Put them back”, “Put back “name””. (IDX:5905-5922, IDX:2054, IDX:2159, IDX:3302)
- “Quit Haligtree” ⌘Q. (IDX:5925)

### Keys from anywhere on the Mac (10)
Registered with the Mac; each can be changed in Settings > Keys. (IDX:7928-7945)
- ⌘.: open or hide quick capture (the global capture key).
- ⌥⌘.: new note in a small window.
- ⇧⌘.: pick a screen area, quick capture opens with the picture.
- ⌃⌥⌘N: show sticky notes.
- ⌃⌥⌘T: tidy stickies.
- ⌃⌥⌘H: fold every desk card into its pill, or open them again.
- ⌃⌥⌘=: ten more minutes on the running session or break.
- ⌃⌥⌘S: start a bare focus session (⌘K opens on lengths).
- ⌃⌥⌘M: record a meeting; while recording, note the moment.
- ⌃⌥⌘C: collect what I copy, on or off.

### Mac system hooks (21)
- Services “Send to Haligtree” (words picked in any app) and “Send files to Haligtree” (Finder). Mac only. (main/services.ts, electron-builder.yml:51-64)
- Share menu “Haligtree”: page address, name and picked words from Safari, Dia and most apps. Mac only. (main/share.ts, native/share)
- Spotlight: notes in ⌘Space, open here. (main/spotlight.ts; Settings “Your notes in Spotlight”)
- Quick Look extension: Space on a .md in Finder shows it in Haligtree's paper and Fraunces. (native/quicklook, native/build-quicklook.sh)
- Default app for .md files. (main/default-app.ts; Settings “Open Markdown files here”)
- Open a .md from Finder as a note you can keep. (main/default-app.ts)
- Reminders: “Add to Reminders” on a task, ticks sync both ways. (main/reminders.ts)
- Mac Calendar read only on Today and the week. (main/mac-calendar.ts)
- Contacts: “Link a contact” on a person's page. (main/contacts.ts)
- Dictionary and Thesaurus, offline, for word meanings. (main/mac-dictionary.ts, main/mac-thesaurus.ts, main/define.ts)
- Talk to type: offline dictation while a key is held. (main/dictation.ts, native/listen.swift)
- Transcribe voice notes offline. (main/transcribe.ts)
- Record a call or lecture: mic plus Mac sound, live words, speakers, then a meeting page. (main/meeting.ts, native/meeting.swift)
- iPhone Continuity Camera: “Take Photo”, “Scan Documents”, “Add Sketch”. (main/iphone.ts)
- Touch ID lock for private notes. (main/private-lock.ts, private-gate.tsx)
- Haptic trackpad taps. (main/haptic.ts)
- Open at login. (Settings “Open at login”)
- Capture from a terminal: `open -a Haligtree --args --capture "words"` (or a second launch) puts the words in as a capture without opening a window. (IDX:4677-4691, IDX:6064) (added in review)
- A PDF opened from Finder (“Open With”, dropped on the Dock icon) opens in the reader, kept in a note named after it; opened again, the same note. (IDX:4694-4712) (added in review)
- Words in every kept picture read by the Mac (Vision, offline) and made part of the note, so search finds a screenshot or a photo of a slide by its words; read only while the Mac is idle. Mac only. (main/picture-words.ts, native/labels.swift) (added in review)
- HEIC and TIFF pictures turned into JPEG or PNG by the Mac as they are kept, so every page can show them. Mac only. (main/mac-convert.ts) (added in review)

### Windows (15)
- Main window (“home”): every page, sidebar, tabs, splits. (IDX:2877 makeHome, windows/home.tsx)
- Quick capture (“the box”): ⌘., one line or full, kinds, side panel, glance tabs, its own ⌘K and ⋯. (IDX:4305 createWindow, windows/box.tsx, App.tsx)
- Small note window: a note apart, ⌥⌘. or ⌥⌘O, with its own menu “Open in Haligtree”, “New capture”, “Go to …”, “Fold every heading”, “Unfold every heading”, “Keyboard shortcuts”, “Settings”, “Close this window”; ⋯ toggles “Auto-size”, “Steps aside”, “Keep on top”. (main/small-window.ts:173, note-window.tsx:122, App.tsx:2707)
- A note in its own window (opened apart from the main one). (main/notes.ts:622, windows/note.tsx)
- Drawing window: an Excalidraw drawing opened in its own window. (IDX:920, windows/drawing.tsx)
- Sticky notes: notes, tasks, gems, Today's list and goal cards on the desktop. (IDX:2211, windows/sticky.tsx, sticky-note.tsx, today-sticky.tsx)
- Today's ring in the strip opens its tasks out of the strip, as a goal's does: tick, rename, right-click; “Keep on screen” puts them out as the yellow sticky. (notch.tsx, today-card.tsx, today-list.tsx)
- Sticky right-click: “Cut”, “Copy”, “Paste”, “Keep on screen”, “Open in Haligtree”, “Take it down” ⌘W, “Archive”, “Delete”, “Paper colour” swatches, “Tidy stickies down the right edge” ⌃⌥⌘T, “Put stickies back where they were”, tuck lines. (IDX:2389-2425)
- Session bubble (focus pill): under the notch or free; right-click “Add 10 minutes”, “Ticking clock sound”, “Finished it: end and close the task”, “End early, count it”, “Abandon, don't count it”, “End the break”, “Under the notch”, “Where I put it”, “Back to its place”. (IDX:1281, IDX:6598-6615, focus-pill.tsx)
- Screen-edge glow when a session ends. (IDX:1366)
- Nudge cards (corner or pill): review reminders, goal nudges, blocked-site notices. (IDX:1545, windows/nudge.tsx)
- Meeting card: live recording card at the bottom of the screen. (IDX:1601, windows/meeting.tsx)
- Haligtree's own Quick Look for a sticky's picture. (IDX:7038, windows/look.tsx, look-window.tsx)
- Haligtree-drawn popup menus. (main/popup-menu.ts:57, windows/menu.tsx)
- Snap guide lines while carrying quick capture, a sticky or a goal card. (main/guides.ts:48)
- Permissions drag helper beside System Settings. (main/permissions.ts:164)

### Imports (17)
Ways in: Settings > Import and backups “Import”; File > Import; menu bar Import; ⌘K import lines; welcome “Your notes” step; “Into another book…”.
- Apple Notes, folder by folder into Writing. (main/apple-notes.ts, import-folders.tsx)
- Obsidian vault, folder by folder, with pictures and embeds. (main/note-imports.ts, vault-picker.tsx)
- Notion export (unzipped). (same importer)
- Markdown files (.md, .txt). (main/import.ts)
- HTML and bookmarks files (.html, .htm). (IDX:5373)
- Readwise highlights (CSV). (IDX:5373)
- Kindle highlights. (IDX:5373)
- CSV of cards. (IDX:5373)
- JSON. (IDX:5373)
- Anki decks .apkg and .colpkg, with a “keep progress or start new” ask. (main/anki-apkg.ts, apkg-ask.tsx)
- Word documents .docx, .doc, .rtf, .odt: one page each in Writing. (main/doc-imports.ts)
- EPUB books: a page a chapter in a folder. (main/doc-imports.ts)
- BibTeX .bib, and Better BibTeX or CSL JSON: works in Sources. (main/doc-imports.ts, main/cite.ts:156)
- Zotero library. (main/zotero.ts)
- A book's barcode picture for a citation. (main/cite.ts:122)
- “Into another book…”: import into a book other than the open one. (SV:1602, IDX:5898)
- Import done card saying what came in. (import-done.tsx)

### Exports (12)
- “Export everything…”: Markdown folders, gems, decks, highlights, readme, JSON of the whole book. (main/premium-export.ts; File menu, Settings, ⌘K)
- A note's ⋯ > “Export” > “Save as Markdown…”, “Save as PDF…”, “Save as Word…”, “Save as JSON…”, “Save as HTML…”. (note-extras.tsx:844, lib/export.ts:24)
- “Copy as Markdown” ⇧⌘C. (App.tsx:1601, :2436)
- “Export for Anki…”: a deck as .apkg. (deck-shelf.tsx:172, main/haligtree.ts:5352)
- Feed post saved as a PNG picture, or copied for X. (main/feed.ts:340)
- “Copy as picture” for a block from the selection bar. (selection-actions.tsx:178)
- Save a picture or file as. (IDX:7428 save-file-as)
- Drawing or graph saved as PNG. (IDX:7580)
- List “Export” submenus in the Inbox and items lists. (capture-list.tsx:357, items-view.tsx:1046)
- Book as a folder of Markdown, kept up to date. (main/book-folder.ts)
- Markdown copies of each capture. (Settings “Markdown copies”)
- Meeting transcript as Markdown. (extensions/meeting.ts:68)

### Backups and restore (5)
- Daily full backup to iCloud Drive or beside the data, last 5 kept. (main/backup.ts)
- “Restore from a backup…”: picks a .db, what you have is saved first, app restarts on the copy. (IDX:5324, restore-ask.tsx; Settings, ⌘K, menu bar)
- Save trouble line when a save keeps failing. (save-trouble.tsx)
- Freeze and error logs. (main/freeze-catch.ts, main/main-errors.ts)
- Start fresh: archive almost everything, nothing deleted. (main/start-fresh.ts)

### Books, several data books (8)
- Switch book: menu bar “Book:”, ⌘K “Switch book…”, the shelf at the sidebar foot. (IDX:5879, home.tsx:2696, books.tsx)
- “New book…”: menu bar, ⌘K, Settings, sidebar foot menu. (home.tsx:2700)
- “Book colour…”: ⌘K, and swatches in the book menu. (home.tsx:2702, books.tsx:103)
- “Rename…”. (books.tsx:109)
- “Delete…” (a full copy kept first; never your only book). (books.tsx:114, main/books.ts)
- “Show in Settings”. (books.tsx:111)
- Copy a note into another book. (main/books.ts)
- A focus session running as you open another book ends there, its minutes kept in its own book; the book opened says “Your session ended after 16 minutes”. (main/overrun.ts)

### Sandbox (6)
- “Open the sandbox”: someone else's example book, a second data folder. (Settings Help, ⌘K, menu bar, welcome “Try it in someone else’s book first” welcome.tsx:2481; main/sandbox.ts)
- “Back to my notes”. (Settings, ⌘K, menu bar)
- “Reset the sandbox” / “Hold to reset”. (Settings, ⌘K, menu bar)
- “Show the welcome in the sandbox”. (home.tsx:2730)
- “Freshen”. (sandbox.tsx:312)
- Sandbox marking: yellow wash and dashed edge on everything. (sandbox.tsx)

### Onboarding (13)
- The welcome film, 11 chapters: “Why”, “You”, “Catch”, “Write”, “Remember”, “Out of the box”, “Name it”, “Make it yours”, “Permissions”, “Your notes”, “Ready”. (welcome.tsx:74)
- Welcome questions: “What’s on your mind?”, “What did you use before?”, “Your first tag.”, “A goal, if you have one.”. (welcome-you.tsx:316-320)
- Out of the box tiles: “Reading”, “The Feed”, “Review”, “⌘K”, “Digest”, “Dated plans”. (welcome-steps.tsx:23-28)
- Make it yours pages: “Your colour.” (accent, grain or clean), “Your sidebar.”, “Your covers.”, “Your book is ready.”, with “Skip this step”. (welcome.tsx:1857-1860, welcome-yours.tsx)
- Your notes step: Apple Notes, Obsidian, Notion, Anki, Other files, each with its importer. (welcome-import.tsx)
- Theme dial on the welcome. (theme-dial.tsx)
- Easter eggs: “42” first capture, “Follow the white rabbit”, skip on the first screen, a full turn of the dial (“Indecisive. Respect.”), the Konami code turns keycaps to cuneiform, “play” on an empty Review starts Ink line. (welcome-eggs.ts, ink-line.tsx)
- Getting started shelf on Home, counted: “Catch a thought from any app”, “Save one from your Inbox as a gem, to see it again”, “See it come back in Review”, first tag, “Bring your notes from …”, “Set a goal”, “Take the tour of where things are”, “Hide Getting started”. (getting-started.tsx:30-121)
- Tour, 5 stops: “Your Inbox”, “Review”, “Quick capture”, “Find anything”, “Getting started”. (tour.tsx:21-25)
- Page hints: one line the first time you reach a page. (page-hint.tsx; Settings “What pages are for”)
- “What's new” after an update. (whats-new.tsx)
- Quick capture key picker on the welcome: when ⌘. is taken by another app, “Press the keys…”, “Use …”, “Try another”, then “Done. Now press it, from any app.”; also on the last page. (welcome.tsx:2425-2446) (added in review)
- Tips from what you used before: on the “You” step, tips headed “From Obsidian” (or the tool you named), and “Change my answers”. (welcome-you.tsx:236-251) (added in review)

### Command palette ⌘K in the main window (44)
Source home.tsx 2600-2860. Also lists places, notes, tags and days by typing; a typed day opens the Calendar; unmatched words can be kept as something new; web lookups under results.
- Go to any place by name, and “Show everything”. (home.tsx:2638)
- “New capture” C. (:2639)
- “Define a word” / “Define word”. (:2640)
- “Record a voice note”, “Record a call or lecture” ⌃⌥⌘M, “Recordings”, “Transcribe the voice notes”. (:2645-2648)
- “New question”, “New goal”. (:2649-2650)
- Goal on screen per goal (always, now and then, never) and “Goal on screen…”. (:2653)
- “Goals on Home…”, “No goals on Home”, “Only the goals I choose”, “The nearest goal(s)”. (:2668-2682)
- “Make one task” from picked captures. (:2686)
- “Stick Today on the desktop”, “Stick all goals”. (:2687-2688)
- “Tidy this week’s captures”, “Decide what to keep”. (:2689-2690)
- “Import…”: one row for every importer, found by “anki”, “apple notes”, “csv”, “highlights”, “notion” or “obsidian”; it opens the welcome's “Bring your notes” sheet, which asks what you are bringing in (Apple Notes, Obsidian, Notion, Anki, Other files). (home.tsx, welcome-import.tsx) (18 Dec)
- “Switch book…” with each book, “New book…”, “Book colour…” (“Import into another book…” left ⌘K 18 Dec: Settings › Import and backups, “Into another book…”). (:2696-2703)
- “Back to my notes”, “Reset the sandbox”, “Restore from a backup…”, “Open the sandbox”. (:2707-2711)
- “Recent”, “Everything rated”, “Open a random note”. (:2715-2717)
- “Close the day”, “Sort out the Inbox”, “Brain dump to tasks”, “Close the week”. (:2718-2721)
- “I have 15 minutes…” and “I have N minutes”. (:2724)
- “Show the welcome again”, “Show the welcome in the sandbox”, “Try a celebration”. (:2728-2731)
- “What can Haligtree do?”, “What's new”. (:2713-2714)
- “Hide/Show the sidebar”, “Hide/Show every sidebar”, “Fill the screen” / “Back to compact”. (:2733-2735)
- “Split the page” ⌘\, “Open in a split to the right” ⌥⌘\, “Open something here” ⌘O, “New tab” ⌘T, “Close this tab” ⌃W, “Reopen what you closed” ⇧⌘T, “Even out the split”, “End the split”, “Pane to the left” ⌃H, “Pane to the right” ⌃L. (:2736-2747)
- “Fold every heading”, “Unfold every heading”. (:2749-2750)
- Typewriter scrolling on/off, line numbers on/off, sounds on/off, safe mode on/off, show/hide sticky notes, hide from / show in recordings, blurring on/off. (:2752-2845)
- “Start a list: name”. (:2775)
- “Copy link”, “Copy link to this place” (web page section, PDF page). (:2778-2800)
- “Keep in folder…”, “New folder” ⌃⌘N, “Move to project…” ⇧⌘M, “New project”, “All projects”. (:2804-2809)
- “Bring sticky notes here”, “Tidy stickies” ⌃⌥⌘T. (:2812-2813)
- “Study stats”, “Decks”, “New deck”, “New card in #tag”, “Study #tag”, “Add many cards at once”, “Study now”, “Liked”, “Browse all cards”. (:2822-2830)
- “Group the picked notes”, “Ungroup”. (:2835-2836)
- “Keyboard shortcuts” ?. (:2838)
- “Clear unused pictures…” (“Gallery wall” cut 17 Dec). (:2841-2843)
- “Settings” ⌘,, “Make everything bigger”, “Make everything smaller”, “Your reader card”, “Customize selection bar…”, “Start fresh…”, “Customize the sidebar…”, “Open the “What” note” ⌥⌘W. (:2846-2856)
- “Show/Hide Newest”, “Show/Hide all history”, “Open the year's page”. (:2857-2860)
- “Exam date…” on a tag. (:3284)
- ⌘K search results' own actions: “Open on the Calendar”, “Open in the Journal”, “Open in the reader”, “Open in the reader to the side”, “Show in Files”, “Open in the browser”, “Copy link”; filters “Titles only”, “Captures”, “Gems”, “Tasks”, “Events”; “Keep “words” as …”; “What Haligtree means by …”; “Haligtree’s words”. (components/search.tsx:313-869)
(Counted as 120 actions, each label or on/off pair as one.)
- Themes by name: “Change theme…” (each theme worn as you move onto it), “Next theme”, “Theme: name” for every theme, “Brutal style”, “Paper style”, “Soft style”. Also in quick capture's ⌘K and the small note window's. (lib/theme.ts:398-416, home.tsx:2844, App.tsx:2618, note-window.tsx:129) (added in review)
- The open note's own lines: its capture ways out (each with its key), “Show in list” ⌥⌘L, “Change kind…”, “Make it a quote”, “Make it a term”, “Archive this note” / “Unarchive this note”, “Move to the Bin”, open in its own or a small window, “Set a word aim”, “Make study questions”, “Read it to me” / “Stop reading”, “Version history”, “Show/Hide this note's details”, “Save attachments…”, “Publish as a website…”; with no note open, the Inbox capture the keys are on, or every picked capture. Always: “Full width” / “Contained width”, “Links and mentions in a band” / “on full paper”, “Save all attachments”. (lib/notes.ts:337-393, home.tsx:2861) (added in review)
- Focus session lines: “Start focus…” (25, 45, 60 or a typed length; ⌃⌥⌘S opens it), “Go again: task, N min”; while one runs, “Add 10 minutes to the session/break”, “End session early, count it”, “Abandon session, don't count it” / “End the break” / “Stop the timer”. Only with the focus timer on in Settings. (lib/abandon.ts:39-105, home.tsx:2820) (added in review)
- “Start practice: name”, one per practice. (lib/practices.ts:114, home.tsx:2821) (added in review)
- Each project by its name, once something is typed (archived ones too). (home.tsx:2776) (added in review)
- “Collect what I copy” / “Stop collecting what I copy” ⌃⌥⌘C. (lib/collect.ts:62, home.tsx:2751) (added in review)
- “Show sticky notes anyway” / “Hide sticky notes again” while quiet hours or a meeting hide the desk; “Show sticky notes” / “Hide sticky notes” ⌃⌥⌘N. (lib/desk-away.ts:25, home.tsx:2764-2768) (added in review)
- “Show private titles” / “Blur private titles again”, for now. (home.tsx:2814) (added in review)
- “Your week’s digest”, “Your month’s digest”, “Your year’s digest”. (home.tsx:2863-2865, wrap-story.tsx:209) (added in review)

### Quick capture ⌘K and ⋯ menu (8)
Source App.tsx.
- ⋯ “This note”: “Lock”, “Private”, “Outline”, “Details” ⇧⌘D, “Add to a question or goal…”, “Attach a screenshot” ⇧⌘2, “Collect what I copy into this note” / “Stop collecting into this note”, “Copy as Markdown” ⇧⌘C, “Keep in folder…”, “Stick on the desktop”, “Fold every heading”, “Unfold every heading”. (App.tsx:2410-2441)
- ⋯ “New”: “New note” / “New capture” ⌘N, “Record a voice note”, “New question”. (App.tsx:2445-2448)
- ⋯ toggles: “Hide buttons” ⌥⌘,, “Vim keys”, “Word count”, “Auto-size”, “Steps aside”, “Keep on top”, “Close when you click away”, “Show in screen recordings”, “Show private titles”, “Raw data” ⌘E. (App.tsx:2701-2717)
- ⋯ “Window”: “Open in a small window” ⌥⌘O, “Keyboard shortcuts”, “Settings”. (App.tsx:2719-2726)
- Quick capture ⌘K: “New note”, “New capture”, “Record a voice note”, “Record a call or lecture”, “Transcribe the voice notes”, “New question”, “Go to …” each tab, “Make one task”, “Stick Today on the desktop”, “Stick all goals”, “Tidy this week’s captures”, “Decide what to keep”, “Read the Inbox”, “Copy as Markdown”, “Attach a screenshot”, “Stick on the desktop”, “Fold every heading”, “Unfold every heading”, “Bring sticky notes here”, “Tidy stickies”, “Open in a small window”, “Open the week's/month's/year's page”, “Keyboard shortcuts”, three import lines, “Settings”, “Your month’s digest”, “Your year’s digest”. (App.tsx:2545-2627)
- Mic button: “Record: a voice note, kept in the note”, “Dictate: talk, and the words are typed”. (App.tsx:136-137)
- Capture kinds: “Note”, “Task”, “Quote”, “Term”, “Link”, each with its own fields (Quote: page, year; Term: meaning, example, language; Link: title, site, status, rating; Book: author, status, finished, rating, takeaway). A note asks back with “Remind me…” and “Ask me then” (the Check back, Decision and Experiment kinds became notes like this on 15 Dec). (capture-kind-picker.tsx:43-47, kind-fields.ts)
- Quick capture ⌘K lines the list leaves out: “Show/Hide the side panel”, “Lock/Unlock this note”, “Make it private” / “Make it not private”, “Show/Hide the outline”, “Show/Hide the source”, “Turn vim keys on/off”, “Hide the buttons” / “Show the buttons again”, “Turn “Create more” on/off”, “Show/Hide the word count”, sounds, safe mode, recordings, show/hide sticky notes and the away lines, “Show private titles”, “Open in main window” / “Open the main window”, “Turn blurring on/off”, the theme lines, the open note's lines, focus session and practice lines. (App.tsx:2543-2627) (added in review)

### Keyboard shortcuts: the shortcut sheet (? key) and Settings > Keys > “Every key” (313)
Every row can be changed or cleared in Settings > Keys (shortcut-sheet.tsx, lib/keys.ts). Source: lib/shortcuts.ts, line given.

#### Anywhere (10)
- ⌘.: Open or hide quick capture (shortcuts.ts:28)
- ⇧⌘.: Pick an area of the screen: quick capture opens with the picture, ready to write under it (shortcuts.ts:29)
- ⌥⌘.: A new note in a small window of its own, so quick capture stays free (shortcuts.ts:30)
- ⌃⌥⌘N: Show or hide every sticky note on the desktop (shortcuts.ts:32)
- ⌃⌥⌘M: Record a call or lecture; while one records, note this moment (shortcuts.ts:33)
- ⌃⌥⌘C: Collect what I copy, on or off: everything you copy goes into a new note, until you stop (shortcuts.ts:34)
- ⌃⌥⌘T: Tidy the sticky notes down the right middle of the screen, when stickies are open (shortcuts.ts:35)
- ⌃⌥⌘H: Fold every open card into its pill at the screen’s edge, or open the ones it folded (shortcuts.ts:36)
- ⌃⌥⌘=: Ten more minutes on the focus session, break or timer running (shortcuts.ts:37)
- ⌃⌥⌘S: Start focus: a focus session with no task, 25, 45 or 60 minutes or as long as you type (shortcuts.ts:38)

#### Getting around (89)
- ⌥⌘S: Safe mode on or off, for sharing your screen: nothing comes up on its own (no hints, old captures or favorites) (Both windows) (shortcuts.ts:31)
- ⌘K: Search everything, and every action (Both windows) (shortcuts.ts:40)
- ⌘P: Open a note by name: search only, no actions (Both windows) (shortcuts.ts:41)
- ⌘,: Settings (Both windows) (shortcuts.ts:42)
- ⌘+: Bigger: the whole app, in every window (Settings, “Text and controls size”) (Both windows) (shortcuts.ts:43)
- ⌘−: Smaller: the whole app, in every window (Both windows) (shortcuts.ts:44)
- ⌘0: The whole app back to 100% (Both windows) (shortcuts.ts:45)
- ?: This list of shortcuts (Both windows) (shortcuts.ts:46)
- ⌘/: This list of shortcuts, even while writing (Both windows) (shortcuts.ts:47)
- ⌘[: Back (Both windows) (shortcuts.ts:48)
- ⌘]: Forward (Both windows) (shortcuts.ts:49)
- ⌘B: Show or hide the sidebar, while writing too (with words selected in a note, Bold) (Main window) (shortcuts.ts:50)
- ⌘\\: Split: the page again, to its right; ⌘O there opens something else (Main window) (shortcuts.ts:51)
- ⌘\\: Show or hide the side panel (Quick capture) (shortcuts.ts:52)
- ⌥⌘\\: Split: a new side to the right, searching for what to open (Esc closes it while empty) (Main window) (shortcuts.ts:53)
- ⌘: A link, tag, time or page in a note opens on a plain click; ⌘-click opens it in a new tab, in a note’s own window a window of its own (to edit a link, click beside it, arrow in, or right-click and “Edit link”) (Both windows) (shortcuts.ts:54)
- ⌥: ⌥-click a link, row or card: open it to the side, as a new tab in the split to the right (Main window) (shortcuts.ts:55)
- ⇧⌥: ⇧⌥-click, or force click on the trackpad, a row, card or link: open it over the page, in a panel with the page still around it (Esc or a click outside puts it away) (Main window) (shortcuts.ts:56)
- Space: On a list: open the row the keys are on over the page, as Quick Look does; Space again puts it away (Main window) (shortcuts.ts:57)
- ⌥↵: In search: open the result to the side (Main window) (shortcuts.ts:58)
- ⇧↵: In search: open the top result, wherever the highlight is (Both windows) (shortcuts.ts:59)
- ⌘: In search: ⌘-click results to pick several, then act on them together (Both windows) (shortcuts.ts:60)
- ⌘↵: In search: open the result in a new tab (Main window) (shortcuts.ts:61)
- ⌘T: A new tab (Main window) (shortcuts.ts:62)
- ⌃Tab: The next tab of the split in front (⌃⇧Tab the one before) (Main window) (shortcuts.ts:63)
- ⌃H: Pane to the left: it takes the keys (while split) (Main window) (shortcuts.ts:64)
- ⌃L: Pane to the right: it takes the keys (while split; otherwise ⌃L picks a kind) (Main window) (shortcuts.ts:65)
- ⌃W: Close the tab in front (Main window) (shortcuts.ts:66)
- ⇧⌘B: Hide or show every sidebar at once, the page on its own (Main window) (shortcuts.ts:67)
- ⌃⇧F: Make the window bigger, or back to compact (Both windows) (shortcuts.ts:68)
- ⇧⌘F: Focus mode on or off (Both windows) (shortcuts.ts:69)
- ⌘Q: Quit (Both windows) (shortcuts.ts:70)
- G I: Go to Inbox (Main window) (shortcuts.ts:72)
- G Y: Go to Home: what comes back to you (Main window) (shortcuts.ts:73)
- G P: Go to Journal: the day's writing, then its tasks (Main window) (shortcuts.ts:74)
- G A: Go to Writing: what you write from your gems (Main window) (shortcuts.ts:75)
- G N: Go to Gems: what you saved, in your own words (Main window) (shortcuts.ts:76)
- G R: Go to Review (Main window) (shortcuts.ts:77)
- G T: Go to Tasks: today's first (Main window) (shortcuts.ts:78)
- G C: Go to Calendar: your tasks on a month of days (Main window) (shortcuts.ts:79)
- G U: Go to Tasks, Upcoming: tomorrow and this week first (Main window) (shortcuts.ts:80)
- G Z: Go to Tasks, Later: this month, this year (Main window) (shortcuts.ts:81)
- G O: Go to Tasks, Routines (Main window) (shortcuts.ts:82)
- G Q: Go to Eisenhower matrix: All tasks in four boxes (Main window) (shortcuts.ts:81)
- G W: Go to Feed: the day's own things, a short list that ends (Main window) (shortcuts.ts:84)
- G ,: Go to Files: every picture, recording and document your notes keep (Main window) (shortcuts.ts:85)
- G +: Go to Tasks, Upcoming: tomorrow is at the top (Main window) (shortcuts.ts:86)
- G H: Go to Questions: what you are still asking, and what you found (Main window) (shortcuts.ts:87)
- G L: Go to the Inbox with “Show dealt with too” on: every note and task (Main window) (shortcuts.ts:88)
- G K: Go to the week's page (Main window) (shortcuts.ts:89)
- G M: Go to the month's page (Main window) (shortcuts.ts:90)
- G E: Go to Goals: the days you are working toward (Main window) (shortcuts.ts:91)
- G B: Go to Queue: what you mean to read next, in order (Main window) (shortcuts.ts:92)
- G .: Go to Lookups: words and terms waiting for a meaning (Main window) (shortcuts.ts:93)
- G #: Go to Tags (Main window) (shortcuts.ts:94)
- G ;: Go to Books: what you are reading, what is next, what you finished (Main window) (shortcuts.ts:95)
- G J: Go to Sources: the people and works your notes come from (Main window) (shortcuts.ts:96)
- G S: Go to Stats (Main window) (shortcuts.ts:97)
- G X: Go to Map: your linked notes as dots (Main window) (shortcuts.ts:98)
- G D: Go to the Bin: everything moved there, to restore or delete for good (Main window) (shortcuts.ts:99)
- G V: Go to Archive: what you put away, kept out of sight (Main window) (shortcuts.ts:100)
- G F: Go to What ${APP_NAME} can do: every power, with a way to try it (Main window) (shortcuts.ts:101)
- ⇧⌘Y: Newest: everything made lately, beside the page (Both windows) (shortcuts.ts:102)
- ⌥⌘J: A random note, then a way on through its links (Main window) (shortcuts.ts:103)
- ⌥⌘W: Your “What” note: the few things you must remember, pinned (the first press makes it; again goes back) (Main window) (shortcuts.ts:104)
- ⌥⌘Y: All history: every note, book and page opened lately, in any tab, beside the page (the last line of Back’s and Forward’s menus) (Main window) (shortcuts.ts:105)
- C: New capture in quick capture (Main window) (shortcuts.ts:106)
- ⌃⌥←: Throw quick capture to the left edge (or hold ⌘ and flick two fingers; slowly, it follows them) (Quick capture) (shortcuts.ts:107)
- ⌃⌥→: Throw quick capture to the right edge (Quick capture) (shortcuts.ts:108)
- ⌃⌥↑: Throw quick capture to the top edge (Quick capture) (shortcuts.ts:109)
- ⌃⌥↓: Throw quick capture to the bottom edge (Quick capture) (shortcuts.ts:110)
- ⌃1: Side panel: Inbox (Quick capture) (shortcuts.ts:111)
- ⌃2: Side panel: Tasks (Quick capture) (shortcuts.ts:112)
- ⌃3: Side panel: Review (Quick capture) (shortcuts.ts:113)
- ⌃4: Side panel: Saved (Quick capture) (shortcuts.ts:114)
- ⌃5: Side panel: Recent (Quick capture) (shortcuts.ts:115)
- ⇧⌘]: Glance tabs on the one line: the next tab (Write, Notes, Today) (Quick capture) (shortcuts.ts:116)
- ⇧⌘[: Glance tabs on the one line: the tab before (Quick capture) (shortcuts.ts:117)
- ⌃⌥1: Glance tab: Write (Quick capture) (shortcuts.ts:118)
- ⌃⌥2: Glance tab: Notes (↵ opens the note lit, ⌘↵ starts one with the name typed) (Quick capture) (shortcuts.ts:119)
- ⌃⌥3: Glance tab: Today (↵ adds the words as a task for today) (Quick capture) (shortcuts.ts:120)
- ⌃⌘C: Quick capture to the middle of the screen (Quick capture) (shortcuts.ts:121)
- ⌃J: From the note to the list beside it (⌃K too) (Quick capture) (shortcuts.ts:122)
- I: From the list back to the note (Quick capture) (shortcuts.ts:123)
- Esc: Hide quick capture (with Vim on, Escape stays in the note: the close dot top left hides it) (Quick capture) (shortcuts.ts:124)
- ⌘O: Open the main window (Quick capture) (shortcuts.ts:125)
- ⌘O: The open note to a window of its own, or back from it, the caret where it was (Main window) (shortcuts.ts:126)
- ⌘O: With no note open in front: search for a page or note to open in the pane in front (Main window) (shortcuts.ts:127)
- ⌘O: Open in ${APP_NAME}: this note back in the main window, the caret where it was (Note window) (shortcuts.ts:128)

#### Editing (63)
- ⌘↵: Send the capture (Quick capture) (shortcuts.ts:130)
- ⌥⌘↵: Send, and keep quick capture open for the next (Quick capture) (shortcuts.ts:131)
- ⇧⌘↵: Quiet room: the page you are writing, alone over the whole window (Esc leaves) (Journal and Writing) (shortcuts.ts:132)
- ⌥↵: Take the suggested spelling shown beside the caret (Journal and Writing) (shortcuts.ts:133)
- +: First line “+name: …”: a clue for that question, or a log for that goal, instead of a capture (Quick capture) (shortcuts.ts:134)
- ⌥C: Create more on or off: every send keeps quick capture open (Quick capture) (shortcuts.ts:135)
- ⌥⌘,: Hide buttons on or off: they stay out of sight until you point at them (Quick capture) (shortcuts.ts:136)
- ⌘N: New capture (from the main window, it opens quick capture) (Both windows) (shortcuts.ts:137)
- ⌘1: Kind: the first to the eighth (⌘1 to ⌘8) (Quick capture) (shortcuts.ts:138)
- ⌃L: Pick a kind (also on an open capture or gem in the main window, when not split) (Quick capture) (shortcuts.ts:139)
- ⇧⌘C: Copy the note as Markdown (Quick capture) (shortcuts.ts:140)
- ⇧⌘2: Attach a screenshot of the screen behind quick capture, without ${APP_NAME} (Quick capture) (shortcuts.ts:141)
- ⌘E: Show or hide the source (In a note) (shortcuts.ts:142)
- ⌃⌘C: Selected words: a capture, kept at once (In a note) (shortcuts.ts:143)
- ⌃⌘I: Selected words: a gem, kept at once (In a note) (shortcuts.ts:144)
- ⌃⌘W: Selected words: Writing help by Hal AI on this Mac (Fix it, Shorter, Plainer…); ↑ ↓ and ↵, or 1 to 7, pick one (In a note) (shortcuts.ts:145)
- ⌘↵: Selected words: a capture just as they are (in quick capture, the whole note selected still sends it) (In a note) (shortcuts.ts:146)
- ⇧⌘D: Details of the open capture (Quick capture) (shortcuts.ts:147)
- ⌘A: Select more with each press: the line, its block, its list, its section, then the whole note (“Select All” in the Edit menu takes it all at once) (In a note) (shortcuts.ts:148)
- ⌘F: Find in the note (In a note) (shortcuts.ts:149)
- ⌃F: Find in the note, the same as ⌘F (with Vim keys, in normal mode ⌃F pages down instead) (In a note) (shortcuts.ts:150)
- ⌥⌘F: Find and replace in the note (In a note) (shortcuts.ts:151)
- > >: With Vim keys: move a bullet in a level, its sub-bullets with it (< < moves it out; 3>> takes three lines, >j and >} reach as far as the motion) (In a note) (shortcuts.ts:152)
- >: With Vim keys and lines selected: move every one in a level (< out), then back to normal mode (In a note) (shortcuts.ts:153)
- = =: With Vim keys, in a code block: set the line in by how many brackets are open above it (3== three lines, =j, =G and =ip as far as the motion, = on selected lines); Python and YAML, whose indents mean something, are left as they are (In a note) (shortcuts.ts:154)
- .: With Vim keys: do the last change again where the cursor is (dw, ciw and the words typed, x, >>, an insert); 3. does it three times, and one ⌘Z takes it back (In a note) (shortcuts.ts:155)
- 4 j: With Vim keys: four rows down on the screen (k up); with “Jump by line numbers” on, to the line the margin marks 4, and 7 G goes to line 7 (In a note) (shortcuts.ts:156)
- #: Tag: offers the tags you already use, most used first (In a note) (shortcuts.ts:157)
- ⇧⌘O: Outline: move with arrows, ↵ to go there (In a note) (shortcuts.ts:158)
- ⇧⌘W: How long the note is: its lines, words, time to read, and how far in you are (In a note) (shortcuts.ts:159)
- ⌥⌘↓: Next heading (In a note) (shortcuts.ts:160)
- ⌥⌘↑: Heading before (In a note) (shortcuts.ts:161)
- ⇥: Write in the answer after a line ending in = (In a note) (shortcuts.ts:162)
- ⇥: On a Term: keep the meaning offered under it (Quick capture) (shortcuts.ts:163)
- ⌥⌘+: Bigger text in notes (only the words; ⌘+ grows the whole app) (Both windows) (shortcuts.ts:164)
- ⌥⌘−: Smaller text in notes (Both windows) (shortcuts.ts:165)
- /: Insert a block (In a note) (shortcuts.ts:166)
- [[: Link a note; [[Note#Heading]] lands on a heading in it, [[#Heading]] in this note (In a note) (shortcuts.ts:167)
- @: Link any note without leaving the line; @Note# offers its headings ([[ works too) (In a note) (shortcuts.ts:168)
- ⌥⌘1: Heading 1 (⌥⌘2 and ⌥⌘3 for 2 and 3) (In a note) (shortcuts.ts:169)
- ⌘B: Bold, for words selected (with none selected, ⌘B shows or hides the sidebar in the main window) (In a note) (shortcuts.ts:170)
- ⌘I: Italic (In a note) (shortcuts.ts:171)
- ⌘U: Underline (In a note) (shortcuts.ts:172)
- ⇧⌘S: Strike through (In a note) (shortcuts.ts:173)
- ⌘K: Link the selected words, or edit the link the caret is in (In a note) (shortcuts.ts:174)
- *: Over selected words: * italic, again for bold, again for both (_ the same); ` code, = highlight, ~ strike; their words stay (In a note) (shortcuts.ts:175)
- ⌥⌘4: Checklist, or tick the box (In a note) (shortcuts.ts:176)
- ⌘L: Checklist, or tick the box (the same as ⌥⌘4) (In a note) (shortcuts.ts:177)
- ⌥⌘5: Bulleted list (In a note) (shortcuts.ts:178)
- ⌥⌘6: Numbered list (In a note) (shortcuts.ts:179)
- ⌥⌘7: Turn into a toggle: what is under a heading goes inside it (In a note) (shortcuts.ts:180)
- ⌥K: Play or pause the note’s video, without leaving the line (In a note with a video) (shortcuts.ts:181)
- ⌥J: The note’s video back five seconds (In a note with a video) (shortcuts.ts:182)
- ⌥L: The note’s video on five seconds (In a note with a video) (shortcuts.ts:183)
- ⌥⌘[: Fold or unfold the heading you are in (In a note) (shortcuts.ts:184)
- ⌥⌘8: Code, in the line (In a note) (shortcuts.ts:185)
- ⌥⌘9: Math, in the line: the selected words, or a new formula (In a note) (shortcuts.ts:186)
- ⌥⌘0: Math block (In a note) (shortcuts.ts:187)
- ⌥⌘T: Table (In a note) (shortcuts.ts:188)
- ⌥⌘M: Caption the picture, video or file picked (In a note) (shortcuts.ts:189)
- ⇧⌘P: Move the picked blocks to another note, picked from a search (one Undo puts both notes back) (In a note) (shortcuts.ts:190)
- ⌘Z: Undo the last thing, from its notice (Both windows) (shortcuts.ts:191)
- O: While a notice offers a next step, its letter does it: O to open, B to put stickies back, and so on (not while typing) (Both windows) (shortcuts.ts:192)

#### Lists (48)
- J: Next row (shortcuts.ts:194)
- K: Row before (shortcuts.ts:195)
- G G: First row; in a PDF, its first page (shortcuts.ts:196)
- ⇧G: Last row; in a PDF, its last page (shortcuts.ts:197)
- ↵: Open the row (shortcuts.ts:198)
- O: On Today: start a new task line under the row (⌘↵ too; ⇧O above it) (Tasks) (shortcuts.ts:199)
- ⇥: Writing in Today: make the line a subtask of the task above (⇧⇥ back out, ⌫ on an empty line takes it away, Esc stops) (Tasks) (shortcuts.ts:200)
- ↓: Next item, with one open (shortcuts.ts:201)
- X: Select the row, for one action on several: in the Inbox, P, W, R, H and ⌫ then take every selected capture (shortcuts.ts:202)
- F: Display: filter, sort and group (shortcuts.ts:203)
- 1: With Display open: how the list looks, the first to the fourth (1 to 4) (shortcuts.ts:204)
- ⇧⌘R: Read through the list, one at a time (shortcuts.ts:205)
- P: Keep it to see again: a gem that comes back to you (shortcuts.ts)
- R: Done with it: out of the Inbox, still kept (shortcuts.ts)
- ⌫: Move it to the Bin (D on a capture too) (shortcuts.ts:208)
- H: On a capture: make it a new question, its words the first clue (shortcuts.ts:209)
- ;: Add a dated thought on the row, card or page in front of you; on a task it is kept with its logs (shortcuts.ts:210)
- Esc: After a focus session, in its bubble: skip “How did it go?” (↵ keeps it as the recap) (The session bubble) (shortcuts.ts:211)
- ⌘;: Add a thought while a field has the keys: the hint card, or the highlighted search result (Both windows) (shortcuts.ts:212)
- E: Complete the task (shortcuts.ts:213)
- S: Add a subtask under the task (on a subtask, one more beside it), as the + beside its row does (Tasks) (shortcuts.ts:214)
- T: Move the task to today (shortcuts.ts:215)
- M: Move the task to tomorrow (shortcuts.ts:216)
- W: On a capture: write it out, as a page in Writing. On a task: move it to a week from today (shortcuts.ts)
- A: Add a task, in any task list (shortcuts.ts:218)
- ⌥J: Move the task down, in your own order (or ⌥↓) (shortcuts.ts:219)
- ⌥K: Move the task up, in your own order (or ⌥↑) (shortcuts.ts:220)
- ⌥↓: Move the note down, in your own order (or ⌥J) (shortcuts.ts:221)
- ⌥↑: Move the note up, in your own order (or ⌥K) (shortcuts.ts:222)
- ⇧: ⇧-click a row: pick it, and every row up to it (shortcuts.ts:223)
- Esc: Clear the selection (shortcuts.ts:224)
- ⌘A: Select every row on show, and say how many (shortcuts.ts:225)
- ⌫: Move the picked rows, or the one you are pointing at or have highlighted, to the Bin at once (Delete and ⌘⌫ too); ⌘Z brings them back. In the Bin it asks, then deletes for good (shortcuts.ts:226)
- ⌘G: Group the picked notes where they are, as in Figma: a panel in this list or folder (shortcuts.ts:227)
- ⇧⌘G: Ungroup: the group the picked notes (or the one under the cursor) are in comes apart, its notes staying put (shortcuts.ts:228)
- ⌃⌘N: Put the picked notes, or the one under the cursor, in a new folder (shortcuts.ts:229)
- ⌘: ⌘-click a row: pick it too, as in Finder (“Open in a new tab” is on its right-click; ⌥⌘-click opens a note in a window of its own) (shortcuts.ts:230)
- ←: The day before, on a day's page (Main window) (shortcuts.ts:231)
- →: The day after, on a day's page (Main window) (shortcuts.ts:232)
- T: Back to today, on a day's page (Main window) (shortcuts.ts:233)
- ← →: The week, month or year before or after, on its page (T for now) (Main window) (shortcuts.ts:234)
- 1: Task priority: Urgent, High, Medium, Low (1 to 4) (shortcuts.ts:235)
- 0: Task priority: none (shortcuts.ts:236)
- !alert: Typed in a task: a notification at its time, whatever Settings says (Both windows) (shortcuts.ts:237)
- !quiet: Typed in a task: counted in the menu bar at its time (Both windows) (shortcuts.ts:238)
- !pull: Typed in a task: only rises to the top of Today at its time (Both windows) (shortcuts.ts:239)
- ⌃⇧↑: A hint is worth keeping (Quick capture) (shortcuts.ts:260)
- ⌃⇧↓: A hint is not for you: show it less (Quick capture) (shortcuts.ts:261)

#### Matrix (6)
- H: The box to the left (L to the right; ← → too) (Main window) (shortcuts.ts:241)
- J: Next task (K the one before; ↓ ↑ too, and on into the box below or above) (Main window) (shortcuts.ts:242)
- 1: Move the task to “Do now”, “Plan”, “Hand off or batch”, “Drop or later” (1 to 4) (Main window) (shortcuts.ts:243)
- ↵: Open the task (Main window) (shortcuts.ts:244)
- E: Complete the task (Main window) (shortcuts.ts:245)
- ↵: A task moved out of the urgent boxes: push it a week (Esc keeps its date) (Main window) (shortcuts.ts:246)

#### Board (9)
- ⌥⌘B: Show a note of headings and lists, or of nested bullets, as a board, or back (Main window) (shortcuts.ts:248)
- H: List to the left (L to the right) (Main window) (shortcuts.ts:249)
- J: Next card (K the one before) (Main window) (shortcuts.ts:252)
- X: Tick the card (a checklist card; a bullet has no box) (Main window) (shortcuts.ts:253)
- ↵: Edit the card (Main window) (shortcuts.ts:254)
- ⌘↵: Done writing the card (Esc too) (Main window) (shortcuts.ts:255)
- N: Add a card to the list (Main window) (shortcuts.ts:256)
- ⌥J: Carry the card down (⌥K up, ⌥H ⌥L to the next list) (Main window) (shortcuts.ts:257)
- ⌫: Delete the card (Main window) (shortcuts.ts:258)

#### Feed (2)
- J: Next post (K the one before); L likes it, R adds a thought, ↵ opens it (shortcuts.ts:250)
- ⌫: Move the post under the cursor to the Bin; ⌘Z brings it back (shortcuts.ts:251)

#### Review (33)
- Space: Show the answer; on the answer, Good (Got it with two grades), as in Anki (shortcuts.ts:263)
- ↵: Show the answer; on the answer, Good (Got it with two grades), as in Anki (shortcuts.ts:264)
- 1: Again (Forgot with two grades) (shortcuts.ts:265)
- 2: Hard, with two grades or four (shortcuts.ts:266)
- 3: Good (Got it with two grades) (shortcuts.ts:267)
- 4: Easy, with two grades or four (shortcuts.ts:268)
- B: Not today (- or =, as in Anki) (shortcuts.ts:269)
- E: Rewrite the question right there (Enter keeps it) (shortcuts.ts:270)
- P: On a card read aloud (its deck has a language): hear the answer again (shortcuts.ts:271)
- @: Pause the card: out of Review until you bring it back (! too, as in Anki) (shortcuts.ts:272)
- ⌫: Move the card to the Bin (shortcuts.ts:273)
- ⌘Z: Take back the last grade or Not today (shortcuts.ts:274)
- ;: Add a thought on the card, once the answer shows (shortcuts.ts:275)
- R: After “Forgot”: reread where the card came from (shortcuts.ts:276)
- R: On a card written in a note (question :: answer): open the note at its line (shortcuts.ts:277)
- 1: A card that keeps slipping: rewrite it (shortcuts.ts:278)
- 2: A card that keeps slipping: split it in two (shortcuts.ts:279)
- 3: A card that keeps slipping: pause it (shortcuts.ts:280)
- Esc: A card that keeps slipping: keep going (shortcuts.ts:281)
- S: Star the card, or take its star off (* too, as Anki marks) (shortcuts.ts:282)
- A: Ask another way: a new card keeping what is behind this one\u2019s answer, its source and tags (shortcuts.ts:283)
- ⌘V: Once the answer shows: paste a picture onto the answer (shortcuts.ts:284)
- 1: Learn mode: pick an answer (1 to 4) (shortcuts.ts:285)
- ↵: Learn mode: check a written answer, then go on (shortcuts.ts:286)
- Space: Practising a tag: show the answer, then the next card (Tags) (shortcuts.ts:287)
- J: Practising a tag: next card (K the one before) (Tags) (shortcuts.ts:288)
- ⌘↵: Splitting a card, or blurting a tag: done (shortcuts.ts:289)
- Esc: Back from the source to the review (shortcuts.ts:290)
- ← →: Step through your year’s digest; in your month, the month before or after (Main window) (shortcuts.ts:291)
- Space: Next page of your year’s digest (↵, L or J too) (Main window) (shortcuts.ts:292)
- H: Page before in your year’s digest (K too) (Main window) (shortcuts.ts:293)
- Esc: Close the recap (Main window) (shortcuts.ts:294)
- ⌘[: Out of a month’s digest from ⌘K, back where you were (⌘] forward) (Main window) (shortcuts.ts:295)

#### Reading (21)
- J: Next (shortcuts.ts:297)
- K: Back (shortcuts.ts:298)
- E: Write in it (shortcuts.ts:299)
- ⌘L: Unlock to edit in place, or lock it back to reading (the lock at the top right) (shortcuts.ts:300)
- T: On a capture: make it a task (shortcuts.ts:301)
- P: On a capture: keep it to see again (shortcuts.ts)
- W: On a capture: write it out, as a page in Writing (shortcuts.ts)
- R: On a capture: done with it (shortcuts.ts)
- ⌫: On a capture: move it to the Bin (D too) (shortcuts.ts:305)
- H: On a capture: hold as a question (shortcuts.ts:306)
- ;: Add a thought on the page (shortcuts.ts:307)
- L: The notes it links to, open under it, or shut again (shortcuts.ts:308)
- ?: The keys for reading, over the page (⌘/ for this whole list) (shortcuts.ts:309)
- Esc: Stop reading (shortcuts.ts:310)
- ]: Reading the queue: the next one, this one kept in the queue (shortcuts.ts:311)
- ⇧→: Reading the queue: this one read, and on to the next (shortcuts.ts:312)
- O: Reading the queue: a link's page, in your browser (shortcuts.ts:313)
- ⇧⌘U: Reading the queue: show or hide the queue beside the page (now reading, up next, read before) (shortcuts.ts:314)
- ⌘D: In a PDF: lay the ribbon on the page you are on; it opens there next time (shortcuts.ts:315)
- ⇧⌘D: In a PDF: back to the page your ribbon lies on (shortcuts.ts:316)
- ⇧⌘C: In a web page: copy its link (with words picked, the words with where they came from) (shortcuts.ts:317)

#### Tidy (9)
- T: Add a tag (or #); ⌫ in the empty field takes the last off (shortcuts.ts:319)
- B: Bold the line the caret is on (shortcuts.ts:320)
- F: Fold what is under the line into a toggle (shortcuts.ts:321)
- X: Cross off a done item: ticked, or struck through (shortcuts.ts:322)
- C: Come back to it on deciding day (press again to take it off) (shortcuts.ts:323)
- ↵: Tidied: on to the next (J with vim keys on) (shortcuts.ts:324)
- ⇧↵: Back to the one before (K with vim keys on) (shortcuts.ts:325)
- ?: Show every key, the marks too (shortcuts.ts:326)
- Esc: Stop for now (shortcuts.ts:327)

#### Deciding (12)
- P: Keep it to see again: a gem that comes back to you (shortcuts.ts:311)
- W: Write it out: a page in Writing (shortcuts.ts:312)
- R: Done with it: out of the Inbox, still kept (shortcuts.ts)
- ⌫: Move it to the Bin (D too) (shortcuts.ts:331)
- H: Keep wondering about it: an open question (shortcuts.ts:315)
- T: Make it a task (shortcuts.ts:333)
- A: Archive: kept, out of sight, found again in Archived (shortcuts.ts:334)
- O: Leave it open: findable is enough (shortcuts.ts:335)
- C: Not this week: it comes round again next week (shortcuts.ts:336)
- E: Open it (shortcuts.ts:337)
- ↓: Next (→, Space or ↵ too, J with vim keys on); ↑ for the one before (shortcuts.ts:338)
- Esc: Stop for now (shortcuts.ts:339)

#### Closing the day (5)
- T: Send the task to tomorrow (Close the day) (shortcuts.ts:341)
- N: Move the task to next week (Close the day) (shortcuts.ts:342)
- B: Move the task to the Bin (D too) (Close the day) (shortcuts.ts:343)
- J: Next open task (K the one before) (Close the day) (shortcuts.ts:344)
- ⌘↵: Close the day (Close the day) (shortcuts.ts:345)

#### Settings (6)
- J: Next setting (Main window) (shortcuts.ts:347)
- K: Setting before (Main window) (shortcuts.ts:348)
- H: Slider down (Main window) (shortcuts.ts:349)
- L: Slider up (Main window) (shortcuts.ts:350)
- ↑ ↓: Next or previous section, in the section list (J and K too) (Main window) (shortcuts.ts:351)
- ⇧⌘O: Contents of this section: move with arrows, ↵ to go to a setting (Main window) (shortcuts.ts:352)

### Quick capture words: what quick capture reads in what you type, also listed on the ? sheet (15)
- ““…” - who, where”: After a quote: fills who said it and where it is from (shortcuts.ts:354)
- “5m”: Alone, or with a few words (“5m tea”): a timer, not a capture (shortcuts.ts:355)
- “4x25”: “4x25 essay”: four 25 minute rounds, with breaks (shortcuts.ts:356)
- “https://…”: An address alone: kept as a link, with its page’s name (shortcuts.ts:357)
- “!milestone”: First line “!milestone Exam on 3 Dec” (or “!mark”): that day marked on your calendar, nothing captured (shortcuts.ts:358)
- “@1y”: A letter to future you (@6m, @3m, @2w too): out of sight until then, back on Today saying when you wrote it (shortcuts.ts:359)
- “#bit”: Keeps it private: blurred in lists, and never brought back to you on its own (shortcuts.ts:360)
- “#book”: A book: adds reading status, a rating and a takeaway (shortcuts.ts:361)
- “#bug”: A tag that makes tasks (#bug, #fix, or any set so in “Tags”): it goes to your tasks (shortcuts.ts:362)
- “tomorrow 5pm”: In a task: the day and time it is for (shortcuts.ts:363)
- “by friday”: In a task: the day it must be done by (shortcuts.ts:364)
- “every mon”: In a task: it repeats (“every! 3 days”, with the “!”, counts from when you last did it; “until June” ends it) (shortcuts.ts:365)
- “someday”: In a task: into Maybe, not counted (“this month” and “next year” plan it) (shortcuts.ts:366)
- “!!”: In a task: its priority, ! to !!! or p1 to p4 (shortcuts.ts:367)
- “~30m”: In a task: how long it should take (shortcuts.ts:368)


## Part C1: sidebar, tabs, note lists and their menus, and the other views

Paths are under `src/renderer/src/`. `h/` means `components/haligtree/`. Labels are as the UI shows them; `N` stands for a count.
Shared menu lines show up in many menus. Each is listed once in section 0 and then named by its label wherever it appears.

### 0. Shared menu lines used by many menus (16)

1. “Open in a new tab”, “Open over the page” (⇧⌥-click), “Open to the side” (⌥-click), “Open in a new window” (⌥⌘-click on a list row; it also offers a small window): the “Open in…” set on every row menu. `lib/open-ways.ts:14`, `lib/split.ts:75`, `lib/window-row.tsx:24`
2. “Copy link” (paste into any note to link here). `h/row-menu.tsx:391`
3. “Move to the Bin” / “Move N to the Bin” (⌫, always last). `lib/to-bin.ts:131`
4. “Move to book ▸” (each of your other books, then “New book…”) / “Move to a new book…”. `lib/books.ts:305`
5. “Add to Favorites” / “Remove from Favorites” / “Add N to Favorites”. `lib/one-or-many.ts:39`
6. “Keep in folder…” / “Keep N in folder…” (⇧⌘M). `lib/one-or-many.ts:40`
7. “Add a tag…” / “Add a tag to N…”. `lib/one-or-many.ts:41`
8. “Change kind…”. `lib/one-or-many.ts:53`
9. “Make it private” / “Make it not private”. `lib/one-or-many.ts:42`
10. “Archive” / “Unarchive” (kept, out of sight). `lib/one-or-many.ts:43`
11. “Make it a task” / “Make N tasks” / “Make one task” (from all of them). `lib/one-or-many.ts:59`
12. “Select” / “Unselect” (X), “Select all” (⌘A), “Clear the selection” (Esc). `lib/one-or-many.ts:79`
13. “Reading queue ▸” with “Add to queue” and “Read next” (and the counted forms). `lib/reading-queue.ts:87,97`
14. “Hide until… ▸” (preset days, “Pick a day…”, “Show now”; it reads “Hidden until DAY” while hidden). `lib/tasks.ts:556`
- “Undo” in the notice (or ⌘Z): about 210 actions across the app put a notice up with Undo, among them binning, archiving, moving to a folder or project, deleting a folder or project (contents kept), merging folders, tagging, linking an offer, renaming a property, Feed dismiss and “Still holds”, question status changes, clearing Read, starting a list, hiding the sidebar or stickies, ending a split. Each is a way to take the last step back without a menu. (h/ui.tsx toast; e.g. h/side-folder-section.tsx, lib/projects.ts, h/questions-view.tsx, home.tsx) (added in review)
- Several picked on Home, a tag's page, search and the Recent panel (⌘-click, ⇧-click, X): one bar and one right-click for the lot, “Make N tasks” (a task for each, linked to its note), “Add to queue” (⌥-click: “Read them next”), “Keep in folder…” (⇧⌘M), “Move to the Bin” (⌫), “Select all”, “Clear the selection” (Esc). (h/pick-mixed.tsx:120-164) (added in review)

### 1. Sidebar: the places (rows) (27)

Every place is a sidebar row, or a G-key jump (G and a letter), or a ⌘K “Go to …” line (`home.tsx:2426`). `h/places.tsx:52-97`
1. “Home” (G Y) `h/places.tsx:54`
2. “Inbox” (G I) `:56`
3. “Journal” (G P), with “Week”, “Month” and “Year” hung under it as sub-rows `:59, :106-108`
4. “Writing” (G A), with its folder tree and loose pages under it `:60`
5. “Questions” (G H) `:63`
6. “Gems” (G N), with its folders/groups under it `:64`
7. “Review” (G R) `:65`
8. “Tasks” (G T), with its project tree under it (the side-projects tree) `:67`
9. “Calendar” (G C) `:69`
10. “Goals” (G E) `:72`
11. “Week's page” (G K, never a sidebar row; reached from Journal) `:74`
12. “Month's page” (G M, the same) `:75`
13. “Feed” (G W) `:78`
14. “Queue” (G B) `:80`
15. “Books” (G ;) `:83`
16. “Tags” (G #), with your tags listed as rows under it `:84`
17. “Sources” (G J) `:86`
18. “Stats” (G S) `:87`
19. “Map” (G X) `:89`
20. “Files” (G ,) `:91`
21. “Bin” (G D, in the sidebar's foot) `:92`
22. “Archive” (G V, in the foot) `:94`
23. “What Haligtree can do” (G F, in the foot, and pinned in Favorites for a newcomer until removed) `:96`, `home.tsx:3409`
24. “Library” heading (a fold, not a page) `:100`
25. “Favorites” group (your pinned notes and saved splits) `:120`
26. “Recent” group (the last notes opened) `:121`
27. G-key aliases for task tabs and pages with no row: G U Upcoming, G Z Later, G O Routines, G * All tasks, G Q Eisenhower matrix, G L All, G . Questions: Looked up. `h/places.tsx:136`, `home.tsx:2428`

### 2. Sidebar chrome: buttons and controls (14)

1. “Search…” button (⌘K) at the top of the sidebar `home.tsx:2967`
2. “Fold everything in the sidebar” / “Unfold everything in the sidebar” button `home.tsx:2975`
3. Show/hide the sidebar button and its edge handle, “Show the sidebar” `home.tsx:2916, 3829`
4. Ribbon (in the “Notes first” look): places as icons on the sidebar's outer edge, each one dragged into order. `home.tsx:2534`
5. Top tabs (up to 5 places shown as tabs over the sidebar) `home.tsx:2553`, `h/place-homes.tsx:76`
6. Writing row “Add a page” (+) and “More” (⋯) buttons `home.tsx:3172-3181`
7. Folder row “More” (⋯) and its + (“New page inside”) `h/side-folder-section.tsx:522-530`
8. Gems folder row icon button “Change the icon of NAME” and the + “Add a page inside” `h/side-folders.tsx:447-460`
9. Tags heading “Open the Tags page” `home.tsx:3263`
10. Favorites row × “Remove from Favorites” `components/pins.tsx:79`
11. The book button at the foot (“Haligtree menu”), which opens the book menu (section 4) `home.tsx:3626`
12. “Safe mode is on…” pill with “Turn safe mode off” (⌥⌘S) `home.tsx:3757`
13. Sandbox pill (shown while in the sandbox) `home.tsx:3837`
14. Wrapped/digest “ready on Home” row in the sidebar `home.tsx:3157`

### 3. Sidebar right-click menus (12 menus, 64 lines)

**3a. Sidebar empty space and ribbon** (`spaceMenu`, `home.tsx:2499-2530`): “New page”, “New folder” (⌃⌘N), “New book…”, book colour swatches, “Rename…” (the book), “Customize the sidebar…”, “Sidebar” Left/Right, “Sidebar style” Inset/Island, “Import ▸” (“From Apple Notes…”, “From Obsidian or Notion…”, “From highlights and files…”), “Safe mode” (⌥⌘S, ticked), “Blurring” (ticked), “Tidy stickies” (⌃⌥⌘T, only when stickies are out), “Keyboard shortcuts” (?), “Show the welcome again”, “Back to my notes” / “Reset the sandbox” (in the sandbox) or “Open the sandbox…”, “Settings” (⌘,). **20 lines**

**3b. A place row** (`placeMenu`, `home.tsx:3024-3044`): “Open”, the “Open in…” set, “New page” and “New folder” (Writing only), “Start a list ▸” (Gems only, with 8 ready-made lists: Overheard, Random research, Interesting names, Scents, Grateful for, Words from crosswords, Recipes to keep, Searches I would not admit to, `home.tsx:458`), “Move up” / “Move down” / “Back to usual order” (`h/places.tsx:263-265`), “Move to ribbon” / “Move to sidebar” / “Move to top” (`h/place-homes.tsx:80,107`), “Hide from the sidebar” / “Show in the sidebar” (`h/places.tsx:329`), “Hidden pages ▸ Show “X” in the sidebar”, “Customize the sidebar…”. **13 lines**

**3c. A group heading (Library, Favorites, Recent)** (`home.tsx:3322-3331`): section move lines, move to ribbon/sidebar/top, “Hide from …” (`h/place-homes.tsx:123`), “Open the Recent page” (Recent only), “Customize the sidebar…”. **5 lines**

**3d. A Writing folder** (`folderMenu`, `h/side-folder-section.tsx:289-345`). The same menu is used on the folder's own page and for several folders picked together:
colour swatches; Open island (“Open”, the “Open in…” set, “Copy link”); Arrange island (“Rename…”, “Change icon…”, “Move to…”, “Move to the top of Writing”, “New page inside”, “New folder inside”, “Archive folder” / “Archive N folders”); Work from it island (“Write from this folder”, “Make a project for this folder”, “Gather a tag into “NAME”…” (`lib/folders.ts:218`), “Keep a calendar's notes here ▸” / “Notes of CAL”); “Delete folder, keep what's in it” / “Delete N folders, keep what's in them”; an “Edited … ago” heading. **14 lines**

**3e. A thing inside a folder** (`thingMenu`, `h/side-folder-section.tsx:756-764`): “Open”, the “Open in…” set, “Keep in folder…”, “Take out of FOLDER”, “Move to book”, “Move to the Bin”. **4 own lines**

**3f. A Gems folder/group in the sidebar** (`h/side-folders.tsx:375-400`): colour swatches, “Open”, the “Open in…” set, “Rename…”, “Change icon…”, “Move to the top”, “New page inside”, “New folder inside”, “Delete folder” (its notes go to the Bin), “Delete folder, keep its notes”. **8 lines**

**3g. “Move in” toast** after a folder is named like a tag: it offers to move in the notes with that tag (M). `h/side-folders.tsx:49`. **1**

**3h. A project in the sidebar** (`projectMenu`, `h/side-projects.tsx:218-272`). The same menu is used on the Projects tab and the project page, for one project or several: colour swatches, “Open” (↵), the “Open in…” set, “Copy link”, “Rename…” (F2), “Change icon…”, “Show in the sidebar” / “Remove from the sidebar” (star), “Move to…”, “Move out of PARENT”, “New sub-project”, “Merge into…”, “Archive project” / “Bring back from the archive”, “Gathers a tag…” / “Stop gathering #TAG”, “Delete project, keep its tasks”. **13 lines**

**3i. A tag row in the sidebar** (`tagLines`, `h/tag-read.tsx:95-118`, used at `home.tsx:3276`): “Open” (↵), “Rename or merge…”, show/hide in the sidebar (sideTagLine), colour swatches, “Keep all in a folder…”, “Exam date…”, “Make a deck of its cards”, “Copy #TAG”, then “Move up” / “Move down” / “Back to usual order”. **8 lines**

**3j. A Favorites row** (`components/pins.tsx:56-63`, and `sideMenu` `h/side-menu.tsx:48-89`): “Open”, the “Open in…” set, “Mark it done” (a todo capture), “Make it a task”, “Rename…”, “Copy link”, “Move to book”, “Keep in Favorites” / “Remove from Favorites”, “Move to the Bin”. A pinned split gets “Remove this split from Favorites” (`home.tsx:2332`). **6 own lines**

**3k. The “What Haligtree can do” favorite**: “Open”, “Remove from Favorites”. `home.tsx:3407-3411`. **(counted in 3j)**

**3l. ⌫ on a sidebar row** runs that row's delete line. `h/side-menu.tsx:96`. **1**
- “Open this split”: right-click a saved split in Favorites; opens the pair of pages side by side again (with “Remove this split from Favorites”). (h/split-pairs.tsx:81) (added in review)

### 4. Book menu (foot of the sidebar) (13)

Opened by a click on the book button; right-click on it or on a book spine gives the short book menu. `home.tsx:3606-3720`, `h/books.tsx:104`
1. Book shelf (the spines of your books; a click switches book) `home.tsx:3660`
2. “New book…” `home.tsx:3664`
3. Book colour swatches (“Its colour”) `home.tsx:3672`
4. “Rename…” `home.tsx:3682`
5. “Customize sidebar…” `home.tsx:3687`
6. “Sidebar side” Left/Right `home.tsx:3695`
7. “Sidebar style” Inset/Island `home.tsx:3712`
8. “Import ▸” Apple Notes / Obsidian or Notion / highlights and files `home.tsx:3721`
9. “Tidy stickies” `home.tsx:3724`
10. “Keyboard shortcuts”, “Show the welcome again” `home.tsx:3725-3726`
11. Sandbox: “Back to my notes”, “Reset the sandbox”, “Open the sandbox…” `home.tsx:3728`
12. “Settings” `home.tsx:3730`
13. Book right-click: colour, “Rename…”, “Show in Settings”, “Delete…” (never your only book) `h/books.tsx:104-115`
Menu peeks: a small preview beside each line as you point at it. `h/menu-peeks.tsx`

### 5. “Customize sidebar” panel (5)

`home.tsx:3782-3804`, `h/places.tsx:420-510`
1. A switch for each place: show it or hide it (`sidebarShown`)
2. Drag a row to reorder it (`sidebarOrder`, and `sidebarGroups` when dragged into another block); `h/places.tsx` `dropInBlock`
3. “Favorites and Recent” switches (`sidebarGroupsOff`) `h/places.tsx:502`
4. “Show counts” switch `h/places.tsx:467`
5. “Done” (Esc)
Also: the sidebar looks “Haligtree” and “Notes first” (`h/place-homes.tsx:30-31`), picked in Settings and the welcome.

### 6. Tabs and splits (24)

1. Tab row per pane, with a click to switch `h/tab-row.tsx:297`
2. Close tab ✕ (⌃W), and middle-click to close `h/tab-row.tsx:183, 217`
3. “New tab” (⌘T) `h/tab-row.tsx:444`
4. “Every tab” ⌄ menu listing every tab `h/tab-row.tsx:446-449`
5. Back / Forward (⌘[ / ⌘]); hold or right-click either one for the last five steps and “Show all history” (⌥⌘Y) `h/tab-row.tsx:29`, `home.tsx:2401-2416`
6. Tab right-click, Tab island: “Close” (⌃W), “Close others”, “Close to the right”, “Pin tab” / “Unpin tab” `home.tsx:2378-2384`
7. Tab right-click, Split island: “Move to the split on the left”, “… on the right”, “Move to a new split”, “Add this split to Favorites” / “Remove this split from Favorites” `home.tsx:2386-2389, 2332`
8. A tab holding a note also gets that note's full menu `home.tsx:2369`
9. Drag a tab to reorder it, or into another pane's tab row `h/split-drop.tsx:4`
10. Drag anything (a row, a Home tile, a pin, a search result, an @ link) to the page's left or right edge to open it in a new split `h/split-drop.tsx:1-20`
11. Drop it onto a tab row to make it a tab there `h/split-drop.tsx:5`
12. “Open here” drop target `h/split-drop.tsx:1070`
13. Pane divider: drag to resize, double-click to share the room equally `h/panes.tsx:195`
14. Pinned tabs (small, at the left, kept through restarts) `home.tsx:2384`
15. Swipe back/forward (trackpad) `h/swipe-back.tsx`, `home.tsx:3878`
16. Open over the page (a floating card; ⇧⌥-click) `lib/over-page.ts`, `home.tsx:3877`
17. Top title: the open note's name fades in once its first line scrolls away (Settings `topTitle`) `home.tsx:3850`
18. Sound toggle in the tab row `home.tsx:3856`
19. Page chip tabs (the one tab switch every page uses: Review, Stats, Goals, Tasks, Questions, Feed) `h/tab-chips.tsx:1-60`
20. ⌘K split actions: “Split the page”, “Open in a split to the right”, “Open something here”, “Even out the split”, “End the split”, “Pane to the left/right”, “Reopen what you closed” `home.tsx:2736-2747` (the palette belongs to fork B; listed here only for the split part)
21. Floating “New” button over the page `home.tsx:3897`
22. Back to top button `home.tsx:3890` (comment names `ui.tsx BackToTop`)
- Swipe back and hold: hold two fingers past the line and the back button grows into a list of the pages behind you; two fingers up and down pick one, let go to go there; ↑ ↓, Enter, Esc also work. (h/swipe-back.tsx:8-16) (added in review)
- List width grip (list and note side by side): “Drag to resize the list”, double-click to reset it to its usual width. (h/ui.tsx:145-154) (added in review)

### 7. Note list rows: right-click menus (6 menus)

**7a. A capture (Inbox note)** (`captureMenu`, `components/capture-list.tsx:262-370`). Used in the Inbox rows, cards, Home, search, Recent, tabs, and for several picked:
“Open” (↵); “Deal with it” island: “Keep it to see again” (P), “Write it out ▸” (W, with each Writing folder; `capture-list.tsx:219`), “Make it a task”, “Keep wondering about it” (H), “Keep asking” (a term), “Add as a clue to a question…”, “Done with it” (R), “Keep in Words” (a term), “Fill in N meanings”, “Merge into another note…”, “Turn it into ▸” (“Study it as a card”, “Make it a goal…”, “Make it a quote”, “Make it a term”, “Each quoted passage a gem”), “Keep in folder…”, “Hide until…”; “Where it went” island once dealt with: “Back to the Inbox”; Keep island: Favorites, tag, “Change kind…”, private, archive; Elsewhere island: “Read”, the “Open in…” set, “Stick on the desktop”, “Reading queue”; Share island: “Copy link”, “Export ▸” (“Copy text”, “Share as picture…” `lib/share-card.tsx:876`, “Save attachments…”, “Publish as a website…”), “Move to book”; then the select lines and “Move to the Bin”. Exit names and keys: `lib/capture-links.tsx:76-86`. Several picked: “Keep N to see again”, “Write out N”, “Keep wondering about N”, “Done with N” `capture-list.tsx:243-248`. **22 own lines**

**7b. A gem or a Writing page** (`gemMenu`, `h/items-view.tsx:1065-1108`):
“Open” (↵); Keep: Favorites, folder, “Change kind…”, private, archive, “Mark as sorted” / “Mark N as sorted” (imported notes not yet sorted), group lines (7d); Turn it into: “Make it a task”, “Start a page” (from this gem, or from all of them); Elsewhere: “Read”, the “Open in…” set, “Stick on the desktop”, “Reading queue”; Share: “Copy link”, “Export ▸” (“Copy title”, “Share as picture…”, “Save attachments…”, “Publish as a website…”), “Move to book”; select lines; Bin. `h/items-view.tsx:1021-1052`. **8 own lines**

**7c. A question** (`questionRowMenu`, `h/questions-view.tsx:393-440`): “Open”; Keep: “Hide from quick capture” / “Show in quick capture”, Favorites, folder, private, archive; Turn it into: task lines; Elsewhere: the “Open in…” set; Share: “Copy link”, “Copy the question”, “Move to book”; status: “Open it again”, “Answered”, “Stop asking” (`:382-383`); select lines; Bin. **6 own lines**

**7d. Groups inside a list** (folding menu, `h/items-view.tsx:2388-2431`): “Group N notes” (⌘G), “Move to group ▸”, “Remove from group”, “Ungroup” (⇧⌘G), “Take out of FOLDER”, “Duplicate” / “Duplicate N notes”, “Copy N links”. **7**

**7e. A group's own header menu** (`GroupMenu`, `h/kept-groups.tsx:1081-1160`): “Open folder” / “Open as a page”, “Sort these (N)”, “Mark all as sorted”, “New note in GROUP”, copy links, colour, “Rename…”, “Change icon…”, “Keep its notes in folder…”, “Archive GROUP”, “Delete folder, keep its notes” / “Separate”, “Delete folder” / “Delete group” (notes go to the Bin), and the group look panel (“Icon”, “The stack”, “Picture”, “Colour”, “Emoji”; `:1165-1206`). **13**

**7f. The list's own menu (empty space)** (`h/items-view.tsx:713-717`): “New page”, “New folder” (⌃⌘N), “Sort ▸” (each order, ticked). **3**

### 8. List toolbars, selection bar and Display menu (28)

1. “Display” button (F): Sort, View as, Filter popover `h/display.tsx:860`
2. “Sort by” with reverse (each sort can be flipped) `h/display.tsx:404, 435`
3. Sorts for Writing/Gems: “Newest”, “Oldest”, “Recently changed”, “Longest unchanged”, “A to Z”, “Kind”, “Next review”, “Highest rated”, “Your order”, plus any property `h/items-view.tsx:2012`; Inbox sorts `h/captures-view.tsx:1385`
4. “Grouping”: Kind / None / Date / Source / First letter (Inbox adds: Book looked up in, Came from, Folder) `h/items-view.tsx:2023`, `h/captures-view.tsx:1386`
5. “Sections as”: Islands / One list `h/display.tsx:757`
6. “View as”: Compact / List / Small grid / Grid (keys 1 to 4) `h/display.tsx:53-56, 765`
7. “Show folder” switch `h/display.tsx:783`
8. “Filter”: Kind, Saved (age), Review (Tested / Not tested / Forgotten often), Marked (Favorites / Private / Note to self), Folder (Only ones not in a folder), Status, Rating `h/items-view.tsx:1908-1919`; Inbox filters: Status, Kind, Meaning, Tag, Came from, Who said it, Progress, Rating, Marked `h/captures-view.tsx:1328-1343`
9. “Clear the filters” `h/display.tsx:548`
10. Task list options in Display: “New tasks go” (At the top / At the bottom), “Ticked tasks” (Leave the list / Stay until tomorrow) `h/display.tsx:739-746`
11. Search box in a list (“Search in …”) and “Clear the search” `h/items-view.tsx:833`, `h/note-list.tsx:1191`
12. “Read through” (⇧⌘R): one note at a time, full screen `h/items-view.tsx:850`
13. “Pair two at random” (Gems) `h/items-view.tsx:853`
14. Selection bar: “Make it a task” / “Make N tasks” `h/items-view.tsx:858`
15. “Add to queue” (⌥-click: “Read them next”) `h/items-view.tsx:866-869`
16. “Group” (⌘G) `h/items-view.tsx:870`
17. “Keep in folder…” (⇧⌘M) `h/items-view.tsx:871-874`
18. “Start a page” (from the picked gems) `h/items-view.tsx:875`
19. “Move to the Bin” (⌫) `h/items-view.tsx:876`
20. “Select all” (⌘A), “Clear the selection” (Esc) `h/items-view.tsx:877-878`
21. “N to sort” (go through imported notes not yet sorted) `h/items-view.tsx:884`
22. Folder path breadcrumb and “Back out of the folder” (⌘[) `h/items-view.tsx:915, 940`
23. Place chip on a row: “Keep in folder…”, “Move to another folder…”, “Take out of FOLDER” `h/items-view.tsx:741-758`
24. List and note side by side: “Show the note”, “Fold the list to pictures”, “Show the list wide”, “Open in the left/right pane” `h/note-list.tsx:704, 1297-1302`
25. Row badges: “A new card”, “Replaced by a corrected gem”, “Forgotten N times”, “In Favorites”, “Private” `h/items-view.tsx:183-198`
- Inbox selection bar “More…”: “Make one task” (from all picked), “Archive” / “Unarchive”, “Add a tag…”, “Each quoted passage a gem”, “Add to the queue”, “Read them next”, “Copy to book…” (a copy of the picked notes into another of your books); and “Date” › “Today” / “Yesterday” beside the “Date…” picker. (h/captures-view.tsx:510-521, 701-720) (added in review)
- Inbox filter values: Status (“Open”, “Saved as a gem”, “Done with”, “In the Bin” as they apply), Meaning (“No meaning yet” / “Written”, words only), “Captured” (age), Tag, Came from (“Typed here” / “Imported”), Who said it (“My words” / “Someone else”), Progress, Rating (stars), Marked (“Favorites” / “Private”); filter chips under the bar; Looked up shows as “Columns” or “List”. (h/captures-view.tsx:1323-1372) (added in review)
- Sources “View as”: “List” / “Grid”. (h/source-page.tsx:1138) (added in review)

### 9. Drag and drop (carrying rows) (17)

One drag system. `h/carry.tsx`, `h/sortable.tsx`, `h/split-drop.tsx`
1. Drag a row to reorder it (custom order) `h/sortable.tsx`
2. Drag onto a folder (sidebar or page) to keep it there `h/side-folder-section.tsx:212` (data-keep-drop)
3. Drag onto Writing's top / a folder path to take it out of its folder `h/folder-view.tsx:320`
4. Drag a sidebar row between blocks; drag a place to the ribbon or top `home.tsx:2534, 2553, 3002`, `h/places.tsx` `dropInBlock`
5. Drag a tag onto a folder: everything with that tag gathers there `home.tsx:3290`
6. Drag a project out to the top `h/side-projects.tsx:151`
7. Drag onto the queue to queue it (data-queue-hot) `h/carry.tsx:300`
8. Drag onto a chip tab or a Display option (drops) `h/tab-chips.tsx:66`, `h/display.tsx:305`
9. Drag to a split edge or a tab row (section 6) `h/split-drop.tsx`
- Drag a row onto the Bin icon at the sidebar's foot: “Move to the Bin” (it flies in). (h/split-drop.tsx:932, home.tsx:3771) (added in review)
- Drag a note onto the Favorites block in the sidebar: “Add to Favorites” (a page is refused: “A page can't go in Favorites or Tags”). (h/split-drop.tsx:654, 917; home.tsx:3393, 3528) (added in review)
- Drag a task onto a project in the sidebar or Projects: “Move to “PROJECT””; onto the sidebar's Tasks row: “Take out of its project”. (h/split-drop.tsx:655-656, 946-953) (added in review)
- Drag an Inbox capture onto the sidebar's Writing row or a Writing folder: “Write it out” (into that folder). (h/split-drop.tsx) (added in review; corrected 17 Dec)
- Drag a gem onto a Gems group in the sidebar or a group in the list: it joins that group. (h/split-drop.tsx:976-980, h/side-folders.tsx:424, h/items-view.tsx:781) (added in review)
- Drag a task onto another task and hold: “Make it a subtask of “TASK””. (h/carry.tsx:550, h/tasks-view.tsx:2595, 691) (added in review)
- Drag a row and hold it on another row (Gems, Writing, Goals, in your own order): the two become a group. (h/items-view.tsx:974, h/goals-view.tsx:699) (added in review)
- Drop files from Finder anywhere on the Files page: “Drop to add to Files” (a PDF or EPUB goes to Books instead, and the page goes there). (h/media-view.tsx:440-455) (added in review)

### 10. Writing folder page (folder-view) (11)

`h/folder-view.tsx`
1. Tabs: “Pages”, “Notes”, “Gems”, “Questions” `:54-57`
2. “Edited” sort `:106`
3. “New folder” `:138`
4. “More” ⋯ (the folder menu, 3d) `:146`
5. “Add a cover”, with the cover picker “Choose a cover for NAME” `:148, :343`
6. “Add words” (the folder's description and links) `:151, :400`
7. Anki decks line (the decks kept in the folder) `:179`
8. “Coming up on CAL” (calendar events tied to the folder) `:192`
9. “Write from this folder” `:228`
10. Row menu: “Open”, “Keep in folder…” `:272`
11. Breadcrumb path with drop on top `:320`

### 11. Inbox (captures-view and friends) (27)

`h/captures-view.tsx` unless named
1. “Show dealt with too” switch `:650-652`, `lib/capture-links.tsx:155`
2. “Read through” (⇧⌘R) `:670`
3. “Graph” / “Back to the list” (the Inbox as a map) `:673`; graph tabs “Captures” / “Tags”, ranges “This week” / “This month” / “All”, “Fit the map”, “Close the list” `h/inbox-graph.tsx:164-187`
4. “Go through…” menu: “Tidy recent captures”, “Decide what to keep” (shows deciding day), “Read through” `:1036-1062`
5. Selection: “Mark it done” / “Mark N done” `:687`
6. “Make it a task” / “Make N tasks” `:692`
7. “Done with it” (R) `:694`
8. “Move to the Bin” (⌫) `:697`
9. Date field on the bar (“Date…”) `:710`
10. “Select all”, “Clear the selection” `:723-724`
11. “Mark the task done” / “Mark N tasks done” (E) for tasks shown in the Inbox `:778`
12. Inbox keys for exits: P Keep it to see again, W Write it out, H Keep wondering about it, R Done with it, D Move to the Bin `lib/capture-links.tsx:76-86`
13. Open note's ⋯: “See the original”, “Proofread”, “Hide/Show the list”, “Hide/Show properties” `:882-887`
- “Restore this version” (its tip: make these the note's words again, with Undo) / “Back to how it reads now”, while seeing the original. (h/captures-view.tsx:897-910) (corrected in review)
15. Word capture: “An open question, with what you looked up as its first clue” `:925`
16. “Change who said it” `:966`
17. Details side: “Where it goes”, “Kind”, “Where it came from”, “Details” `:1162-1229`
18. Older captures line: “Go through them” / “Back to the last N days” `:1025`
19. Empty states (“Nothing matches”, “Nothing archived”, “No word waiting for a meaning”) `:805-831`
20. “Inbox zero” / “Nothing waiting” cards `h/inbox-zero.tsx:66, 119`
21. Inbox lines: “Not today” on a waiting line `h/inbox-lines.tsx:110`
22. “Put away” notice: old captures put away today, with See them and Undo `h/put-away.tsx:85`
23. Sort out / Brain dump: paste or speak a running page and sort each line as “Task”, “Link”, “Term”, “Saying”, “Note”, “Leave”; Esc / ⌘↵ `h/sort-out.tsx:33-114`
25. Kept panel (Gems / Writing / Questions picked): “Add a thought”, “Study this”, “Read through” (⇧⌘R), “New question”, study tasks, Bin, select all `h/kept-panel.tsx:28-145`
26. “Why I kept this” line `h/kept-why.tsx:34`
- Inbox zero after the last capture was dealt with: “Undo” (⌘Z) for that last step and “Open the Bin”. (h/inbox-zero.tsx:68-75) (added in review)

### 12. Home (17)

`h/home-view.tsx` unless named
1. Chips: “All”, “Notes”, “Gems”, “Questions”, “Tasks” `:97-101`
2. Feature card (what comes back today), with “Read it, full screen” `:175, 518`
3. Shelves: “Next up”, “Questions you…”, “Coming back”, “Also due”, “Caught this week”, “Continue reading”, “Jump back in”, “Picked for today”, “You keep coming back to this”, “From this week”, “Who and what you took from lately” `:578-1199`
4. Shelf “Back” / “More” arrows and “Row options” ⋯ `:383-390`
5. “Review now” `:653`
6. “Time gone” (when turned on in Settings) `:1048`
7. Tag shelf menu: “Hide #TAG from Home” `:1156`
8. Card right-click: “Open”, the “Open in…” set, “Add to queue” / “Read next”, “Read it, full screen”, Favorites, “Copy link” (or the note's full menu) `:195-215`
9. “Start here” brief: Go through today's review / Sort what you caught / Get on with today / Write today's page `h/home-brief.tsx:78-115`
10. “Hide until tomorrow”, “Don't show “Start here”” `h/home-brief.tsx:107, 159`
11. “A note from you” (a letter from your past self) `h/home-letter.tsx:69-76`
12. Close-the-day offer in the evening `:1041`
13. What's new card after an update `:1043`
14. Empty Home example with a try-it link that opens quick capture `:1051`
15. Hint card: one gem you did not ask for; up/down change how often; “Open” `components/hint-card.tsx:372`
16. Wrapped/digest cover on Home `home.tsx:2452`
17. Rot cards (a card's words shown once) `components/rot-cards.tsx`

### 13. Feed (20)

`h/feed-view.tsx` unless named
1. Tabs: “Notes”, “Reading”, “Liked” `:251`
2. “Search today” `:533`
3. Reactions: “Like”, “Changed my mind”, “Use this” (a link on today's Journal page), “Less of this” `:193-197`
4. “Add a thought”, “Say it again” `:925-931`
5. “Show less like this” `:826`
6. Post right-click: “Changed my mind”, “Use this”, “Less of this”, “Open”, the “Open in…” set, “Copy link”, “Save as image…”, “Share to Twitter”, “Move to the Bin” `:706-728`
7. Insight cards “Connect”, “Stretch”, “Surprise me” `:1029-1031`
8. “Keep it as a gem” (an insight, with the notes it came from) `:1111`
9. Dismiss an insight (comes less often) `:1117`
10. Dated claim check: “It still holds”, Dismiss (⌫) `:1185-1195`
11. Recall check: “Was it right?” Yes / Mixed / No `:1016, 1336`
12. Explain it, then ⌘↵ to check it by meaning (Hal AI) `:1483`
13. “In your own words” (why it matters to you now) `:1619`
14. Side: “Your sources”, “Not heard from in a while”, “On your mind this week” `:1675-1705`
15. “What comes back…” settings link `:354`
16. Example Feed for a newcomer, “What your Feed will look like” `:549`
17. Liked tab: “Unlike”, “Open”, likes each week chart, “What you keep liking” `h/feed-liked.tsx:151-298`
18. Reading tab: “All”, “Unread”, “Saved”, “History”; order “Priority” / “Newest” `h/feed-reading.tsx:62-119`
- “Search your whole book for it”: when today's Feed has nothing for the words searched. (h/feed-view.tsx:559-563) (added in review)
- “Shown less often (N times)” · “Show as before”: on a note's details and on a Feed post after “Less of this”, the way back to its usual rate. (h/feed-view.tsx:215-224, 960; h/items-view.tsx:1479) (added in review)

### 14. Queue (18)

`h/queue-view.tsx` unless named
1. “Start reading” `:291`
2. “N of N read” progress `:326`
3. Row: “Take it out of the queue” ✕ `:125`
4. Row right-click: “Open in the reader”, “Open in the reader to the side”, “Move up”, “Move down”, “Open”, “Open in new window”, “Go to #TAG”, “Copy the link”, “Copy their names” `:87-97`
5. Second row menu: “Read next”, “Mark as read”, “Remove from queue” `:451-457`
6. “Find in the queue” `:270`
7. Selection: “Mark as read”, “Take out of queue”, “Select all”, “Clear the selection” `:273-285`
8. Read list: “Read it again” `:388`
9. Drag rows to reorder (Spotify's way)
10. Queue side panel (⇧⌘U to hide): “Read next”, “Open”, “Open in new window”, “Go to #TAG”, “Remove from queue”, “Read it now”, “Go back to it” `h/queue-panel.tsx:41-88`
11. Queue read mode (read the queue in order) `lib/reading-queue.ts` readQueue
12. Read later / reading cards `h/read-later.tsx`, `h/reader-card.tsx` (not swept in detail)
13. Queue with the “Reading queue” lines in every row menu (section 0)
14. Mark read dates read today `:273`
15. Empty queue state `:337`
16. Read list count `:400`
- “Clear Read” / “Clear all N”: takes every read note out of the Read list (notes stay where they are), with Undo. (h/queue-view.tsx:400-406) (added in review)
- Empty queue: “Add some from Gems” button. (h/queue-view.tsx:314) (added in review)

### 15. Search and find (14)

`components/search.tsx` unless named
1. Search panel (⌘K, or the sidebar's “Search…”) `:610, 759`
2. Filters: “Titles only”, “Captures”, “Gems”, “Tasks”, “Events” `:867-869`
3. Result rows with each note's full menu (useFullMenu)
4. Keep the searched words as a capture/gem/term: “Keep “…” as …” `:313`
5. A dictionary word: “Open in the reader”, “What Haligtree means by WORD”, “Haligtree's words” `:335-338`
6. Result opens: “Open on the Calendar”, “Open in the Journal”, “Open in the reader”, “… to the side”, “Show in Files” `:449-457`
7. Web sites asked from search (“Asking SITE…”) with “Open in the reader”, “… to the side”, “Open in the browser”, “Copy link” `:739-750`
8. “Searching…” orb `:945`
9. Find in note (⌘F): “Find”, “Previous match” (⇧↵), “Next match” (↵), “Close find” (Esc) `components/search/search-bar.tsx:206-230`
10. Replace (⌥⌘F): “Replace with”, “Replace this one” (↵), “Replace every match” (⌥↵) `search/search-bar.tsx:199-255`
11. Index row (search over the whole book) `:664`
12. Drag a result to a split (section 6)
13. Recent panel “Newest” (⇧⌘Y), with “A day less” / “A day more” `h/recent-panel.tsx:105-124`
14. “All history” panel (⇧⌘H) `h/recent-panel.tsx:207-214`

### 16. Recent, Archive, Bin (21)

1. Recent page: the notes opened, newest first; “Open” `h/recent-view.tsx:57-71`
2. Recent island in the sidebar `h/recent-island.tsx:67`
3. Archive: “Find in Archive” `h/archive-view.tsx:408`
4. Archive row: “Open”, “Bring back” `h/archive-view.tsx:299-330`
5. Archive “Back where it came from” button `:277, 397`
6. Archive selection: “Bring back N”, into the Bin, “Select all”, “Clear the selection” `:267, 411-421`
7. Archive example for a newcomer `:45-47`
8. Bin: “Find in the Bin” `h/bin-view.tsx:197`
9. Bin “Kind” filter `:58`
10. Bin sorts “Newest binned”, “Oldest binned”, “A to Z” `:224`
11. Bin “Restore” / “Restore N” `:216`
12. Bin “Delete for good…” (asks, then hold to delete; ⌫) `:201-206`
13. Bin “Select all”, “Clear the selection” `:209-210`
14. Bin row: “Open” `:164`
15. Bin Quick Look preview (Space), “Put it away” (Esc), “Back where it was” (↵) `:264-396`
16. Bin row right-click: “Quick Look”, “Copy text” `:448-449`
17. Bin example for a newcomer `:432-433`
18. Pick-notes bar (shared): “Move to the Bin”, “Select all”, “Clear the selection”, put lines `h/pick-notes.tsx:59-77`
19. “Merge into another note” picker `h/merge-picker.tsx:47-52`
- Bin ⋯ menu: “Restore all N” (or “Restore these N” when filtered) and “Empty the Bin…” (or “Delete N for good…” when filtered), asked first, then “Hold to empty”. (h/bin-view.tsx:35, 216-221) (added in review)
- Archive “Open every folder” / “Fold every folder” (or ⌥-click any fold). (h/archive-view.tsx:425) (added in review)

### 17. Board view (a page shown as a board) (25)

`h/board-view.tsx`
1. Card: “Open” `:912`
2. “Edit card” `:937`
3. “Make a study card” `:940`
4. “Make it a note” `:941`
5. “Add a date” `:942`
6. “Add a card above” / “Add a card below” `:944-945`
7. “Duplicate” `:946`
8. “Move to top” / “Move to bottom” `:949-950`
9. “Move to list ▸” `:952`
10. “Delete card” `:955`
11. List: “Add a card” `:964`
12. “Rename list” `:965`
13. “Move left” / “Move right” `:969-970`
14. “Archive N done” `:971`
15. “Delete list” `:972`
16. “Find a card” (⌘F), “Stop finding” `:998-1005`
17. “Add a list” `:1012`
18. New card field (“A card, then ↵”) `:1069`
19. Fold / unfold a list (F) `:1284, 1306`
20. Drag a list by its handle `:1304`
21. List “More” ⋯ `:1323`
22. “Card menu” button `:1439`
23. Drag cards between lists (carry)
24. Board's own list menu on empty space `:1280`
- Double-click a list's name to rename it; double-click a card to edit it. (h/board-view.tsx:1316, 1403) (added in review)

### 18. Eisenhower matrix (7)

Not a page of its own since 15 Dec (cut list #121): Today or All tasks drawn as four boxes, from Display’s “Eisenhower matrix”; G Q, ⌘K and an old Matrix tab open All tasks this way (`home.tsx:353`).

`h/matrix-view.tsx`
1. to 4. Boxes: “Do now”, “Plan”, “Hand off or batch”, “Drop or later” `:37-40` (drag tasks between them)
5. Carried-over count badge `:439`
- “Every task” button on Today's boxes (G Q): every open task in four boxes, not only today's. (h/matrix-view.tsx:407-418) (added in review)
- Moving a task into a not-urgent box from Today asks to push it out: “A week” (↵), “Two weeks”, “Cancel” (Esc); with a task picked each box says “Send it here” with its key 1 to 4. (h/matrix-view.tsx:329-340) (added in review)

### 19. Map (21)

`h/map-view.tsx`, `h/map-panel.tsx`, `h/graph-canvas.tsx`
1. Tabs: “Links”, “Sources” `map-view:52`
2. “Fit the map” `:72, 197`
3. “Replay how the map grew”, “Stop the replay” (Esc), speed `:190, 426-435`
4. When slider `:399`
5. “Find a note” `:474`
6. “Map settings” `:200`
7. Settings, What shows: “Only notes named…” `map-panel:57`
8. “Tags as dots” `:66`
9. “PDFs and web pages as dots” `:67`
10. “Pictures as dots” `:68`
11. “People and sources as dots” `:69`
12. “Hide notes with no links” `:70`
13. “Colour groups” (by #tag, kind: or words; colour; remove) `:72-81, 169-177`
14. Look: “Names show” `:94`
15. “Dot size” `:96`
16. “Line thickness” `:97`
17. “Arrows on links” `:98`
18. Layout: “Pull to the middle”, “Push apart” `:101-102`
19. “Links pull together”, “Link length” `:103-104`
20. Empty states (“No links yet”, “No sources yet”) `map-view:85, 241`
- Double-click the empty map to glide back to the start; pinch or ⌘-scroll to zoom. (components/graph/graph-view.tsx:610-617) (added in review)

### 20. Projects (Tasks › Projects) (16)

`h/projects-view.tsx`, `h/project-board.tsx`
1. Projects list, “No projects yet” `projects-view:42-55`
2. Project page: “List” / “Board” `:90`
3. Project path breadcrumb `:116`
4. Linked folder: “Unlink FOLDER” `:171`
5. Change icon and colour `:191`
6. Rename the project in place `:196`
7. Project “More” ⋯ (projectMenu, 3h) `:205`
8. New sub-project field `:295`
9. Group menu: “Rename…”, “Take N out” `:332-338`
- Section menu: “Rename…” (F2), “Move up” / “Move down” (left/right on the board), “Delete section” (its tasks stay, Undo brings it back); renamed in place (“Section name”). (lib/sections.ts:33-38, h/projects-view.tsx:358-372) (corrected in review)
11. “Notes in FOLDER” `:392`
12. Board: “Move to section ▸”, “Add a task”, “Open”, “Take off the board” `project-board:325-378`
13. New task field on the board (“A task, then ↵”) `project-board:468`
14. “No section” / “Done” columns `project-board:98`
- “Link a folder…” / “Link another folder…” (each folder by its path) on the project's head and in its ⋯. (h/projects-view.tsx:169-173, 254) (added in review)
- “Add section” (on the list and as a board column); double-click or F2 a section's name to rename it. (h/projects-view.tsx:214, 367; h/project-board.tsx:414) (added in review)

### 21. Files (media-view and files-*) (26)

`h/media-view.tsx` unless named
1. “Find by note, name or words” `:453`
2. Kind tabs: “All”, “Images”, “Videos” `:48`
3. Filters: Kind (Images, GIFs, Recordings, Videos, Documents), “In a note” / “In no note” `:193-195`
4. Shelves: “Pictures”, “Documents”, “Audio” `h/files-shelves.tsx:27-29`
5. “Let go today” shelf `h/files-shelves.tsx:611`
6. Table sorts: “Newest”, “Oldest”, “Recently opened”, “A to Z”, “Z to A”, “Kind”, “Largest”, “Smallest”, “Longest”, “Shortest”, “In most notes” `h/files-table.tsx:34-40`
7. File menu: open the file (↵) `:584`
8. “Open note” `:584-586, 649`
9. “Open to the side” (⌥-click) `:588`
10. “Used in ▸” (each note using it) `:589`
11. “Put in a note…” / “Put N in a note…”
12. “Copy link” `:592`
13. “Copy image” `:593`
14. “Text in it” (Live Text) `:595`
15. “More like this” `:596`
16. “Open in its app” `:597`
17. “Keep in Files” / “Keep N in Files”
18. Recordings rows `h/files-records.tsx:53`
19. “Clear unused pictures…” (unused pictures and files) `h/unused-files.tsx:110-125`, `home.tsx:2843`
- “Deck pictures” chip: the pictures kept for study decks, apart from the rest. (h/media-view.tsx:392) (added in review)
- Files' top page is its folders, with no filters over them; the chips are inside a folder, over a search and over Table.
- “N unlinked files” in the top page's ⋯, or the “Unlinked N” chip inside a folder (files in no note), and, on it, “Move all to the Bin”. (h/media-view.tsx:396-414) (added in review)
- What is in the pictures as chips (up to 8 things the Mac saw in two or more pictures, e.g. a dog): click to show only those. (h/media-view.tsx:372-400) (added in review)
- “Near copies N” chip: only pictures that look like near copies of each other. (h/media-view.tsx:404) (added in review)
- “Like “NAME”” chip after “More like this”, ✕ to clear it. (h/media-view.tsx:407) (added in review)
- “View as”: each tab's own look (“Piles” for All, “Grid” for Pictures and Documents, “List” for Audio) or “Table” (where the sorts and filters live). (h/media-view.tsx:46, 465) (added in review)
- Empty Files: “Add” button. (h/media-view.tsx:503) (added in review)

### 22. Tags page and a tag's page (23)

`h/tags-view.tsx`, `h/tag-read.tsx`, `h/tag-colour-pick.tsx`
1. “Find a tag” `tags-view:171`
2. Sorts: “Most used”, “Lately”, “A to Z” `:60-62`
3. “All tags” `:261`
4. Tag page tabs: “Read”, “Manage” `:264`
5. Tag row menu (tagLines, 3i) `:192`
6. “Set an exam date…” / “Clear the exam date” (No date / Today / Tomorrow / In a week) `:16-19, 195, 311`
7. Manage, a tag's state: “Learning”, “Maintaining”, “Paused” `:317-319`
8. Card order “Usual” / “Exact” `:336-337`
9. “New cards a day for #TAG”: As in Settings / Its own `:346-350`
10. “How much to remember of #TAG”: As in Settings / Its own `:357-361`
11. “Counts as another tag” `:368`
12. “Rename or merge into…” `:383`
13. Tagged item rows with the full row menu `:398`
14. Tag page header (collection page: cover, counts, actions) `h/collection-header.tsx`
15. “Read through” (R) `tag-read:458`
16. Filter: Kind, Is `tag-read:296-297`
17. Sorts: “Newest”, “Oldest”, “Recently changed”, “A to Z”; grouping Kind/None `:474-475`
18. View: “List” / “Stream” `:483`
19. Row: “Read from here”, “Open”, “Add as a clue to a question…”, “Copy its title” `:379-392`
20. Related tags (“#OTHER: N in both”) `:532`
21. “More for this tag” ⋯ and colour `:812-827`
22. Change a tag's colour `tag-colour-pick:28-39`
- A tag's page empty states: “Everything with #TAG is done” with “Show it” / “Show the N”; “#TAG could not be read” with “Try again”. (h/tag-read.tsx:365, 495) (added in review)

### 23. Sources (22)

`h/source-page.tsx`
1. Sources list: “Find by name” `:1135`
2. Sorts: “Recently cited”, “Recently added”, “A to Z”, “Most notes” `:1139`
3. “New person” `:1170`
4. “New book, film or place” `:1171`
5. “Add a work from its DOI or ISBN” `:1172`
6. “From Zotero” `:1174`
7. Source row menu: “Open the page”, “Rename…”, “Change the work…”, “Make a real person”, “Make a character of a work…”, “This is me” / “This is not me”, “Copy link”, “Move to the Bin” `:1069-1077`
8. A person: “Change photo” `:395`
9. “What they did”, “Born”, “Died” `:410-417`
10. Contacts lookup (“Looking in your Contacts…”) `:497`
11. “Played or voiced by” `:541`
12. Wikipedia lookup (“Looking up NAME…”, text CC BY-SA) `:613, 641`
13. A work: “Kind”, “Year”, “Via” `:926-931`
14. Quote row: “Not a quote” `:1031`
15. Unknown-source rows: “Open”, “Add who…”, “Source unknown”, “Not a quote” `:1200`
16. “Characters” section `:1235`
17. Sources breadcrumb (“Sources G J”) `:862-863`
18. A quote's page in its source (“Page or place in its source”) `:249`
19. Item row: “Open”, “Take off NAME” `:843`
20. Web page link (“Opens the page it came from”) `:116`
21. Who/what you took from lately, on Home (12.3)
- Sources “View as” “List” / “Grid” (see 8). (h/source-page.tsx:1138) (added in review)

### 24. Stats (and more stats, writing stats) (15)

`h/stats-view.tsx`: one page, in this order. What a past week, month or year held is in its digest, never here twice (24 Dec).
1. “Today”, “This week” against the same days last week
2. “Writing”: words today, this week and in all `h/writing-stats.tsx`
3. “Notes you added, and gems you made”, month by month `h/study-stats.tsx`
4. “Notes you never went back to”, “Sorting the Inbox”, “The tags you use most” `h/more-stats.tsx`
5. Your cards: answered each day, what comes due, how long you hold one `h/study-stats.tsx`; “Cards you keep forgetting” `h/more-stats.tsx`
6. Reading: “Articles you finished, or left”, “What your reading turned into” `h/reading-stats.tsx`
7. “Tasks, on time or late” (with the time you gave and the time it took), over the last 30 days `h/more-stats.tsx`
8. Focus, routines, practices, “How your goals ended” `h/focus-stats.tsx`; “Steps toward your goals” `h/more-stats.tsx`
9. “Days you opened Haligtree”, “Do your notes come back to you”

### 25. What Haligtree can do (Powers) (6)

`h/powers-view.tsx`, `h/power-demos.tsx`
1. Every power as a card, “N of N tried” `:150`
2. “You have used this” mark `:323`
3. “Try it” `:345`
4. “Try in the sandbox” `:406`
5. “Every page” / “Year” view `:442-444`
6. “Hide this” `:496`
(power-demos.tsx holds about 40 animated demos for the cards.)

### 26. Questions page (17)

`h/questions-view.tsx`
1. Tabs: “Open”, “Answered”, “Looked up”, “Words” `:71`
2. “Found for this question” (Wikipedia, CC BY-SA) `:170-173`
3. “Add to a question” picker `:264-269`
4. Row marks: “Showing in quick capture”, “Private” `:334-335`
5. Row menu (7c) `:393`
6. “The question” (rename in place) `:487`
7. “Its clues one at a time, newest first” `:502`
8. “Add a clue” `:506`
9. “Take the question back up” `:511`
10. “Its clues, oldest first, become a page of writing” `:512`
11. “Write around it…” `:534`
12. “Details” side `:584`
13. Clue lines picked: “Copy N clues”, “Remove N clues”, “Select all”, “Clear the selection” `:634-639`
14. A clue: “Read from here”, “Change the words…”, “Copy the clue”, “Remove the clue” `:641-645`
15. Clue field (“A clue: what you have noticed since. Enter keeps it”) `:708, 795`
16. Pinned questions: “Add this to QUESTION as a clue” `h/pinned-questions.tsx:82`
17. Ask another way: “New question”, “Its answer” `h/another-way.tsx:56-59`

### 27. Journal's Week, Month and Year pages (periods-view), Habits, Practices (25)

`h/periods-view.tsx` (note: may overlap fork C2's Journal)
1. Scale tabs: “Day”, “Week”, “Month”, “Year” `:60`
2. “The … before” (←), “The … after” (→) `:156-160`
3. “More for this week”: “The week's subject”, “In black and white”, “Goals due”, “This week's tasks”, “Hal AI's read of the week”, “Each day's mood” `:298-311`
4. “On this page” `:316`
5. “Everything made this week, beside the page” (⇧⌘Y) `:405`
6. How one thing led to another this week `:457`
7. Week fields: “Summary”, “People”, “Theme”, “Projects” `:485-488`
8. “Wins”, “What failed”, “What I learned”, “Next time”, “Intentions for next week” `:499-503`
9. Month: “MONTH, day by day” `:607`
10. Month: “The month's story”, “Intentions for next month” `h/periods-view.tsx:657-659` (corrected 17 Dec: “Focus” is gone, “Season of life” was renamed)
11. Year: “Looking back”, “What you thought”, “How the days went”, “What comes next”, numbered asks `:682-708`
12. Habits: “Add a habit”, take one off this season `h/habits.tsx:41-56, 125`
13. Practise it: “Just the time”, “A tag”, “A book or source”, “Reading queue”, “A problem list” `h/practise-it.tsx:13-17`
14. Practise it: minutes and “Start now” `:57-60`
15. Practice desk: excerpt and page `h/practices-view.tsx:76-79`
16. Practice now: “Start”, “Review now” `h/practice-now.tsx:88-93`
17. Let go (once a month): tick gems to keep, the rest to the Bin `h/let-go.tsx`
18. Recap strip of the month's pictures `h/recap-view.tsx`
19. Hal AI's paragraph of the week `h/ai-offers.tsx:55`
20. to 25. (Week grid, moods and goals rows are the Journal's; see fork C2)

### 28. Offers under a note, and similar notes (13)

`h/note-offers.tsx` (switched by Settings “Offers from your notes”)
1. “You already wrote this”: “Open it”, “Join them” `:469-478`
2. “Which folder?”: “Move it” `:493-497`
3. Link suggestion: “Link it” `:503-506`
4. Name: “Use this name” `:510-518`
5. A tag: “Add the tag” `:542-549`
6. Deck: “Add the tag” `:553-557`
7. Tags from your notes (ticks) `:561`
8. Questions: “Make them” `:572-577`
9. Person / people / character / characters offers `:582-590`
10. “Not for this note” × `:628`
11. Box offers in quick capture: tags from notes like it, “A question of its own”, add to an existing question, video source fill `h/box-offers.tsx:134-169`
12. Offers about an event: “Not it”, “Not for this event” `h/offers-about.tsx:73-106`
13. “Like this note” panel: “Link it from this note” `h/similar-notes.tsx:76-86`

### 29. Hal AI features (Apple Intelligence on this Mac, only where the Mac has it) (17)

1. Writing help on selected words (⌃⌘W, or 1 to 7): “Fix it”, “Shorter”, “Friendlier”, “Plainer”, “In my words”, “Ask me about this”, “Pull the quote” (“Make it a card” is not offered there) `h/writing-help.tsx:38-45, :52, 306` (corrected in review)
2. “Ask about this” on a selection (a question to hold) `h/selection-actions.tsx:228-233`
3. Week in a paragraph (written as the Week's page opens; “Keep it”) `h/ai-offers.tsx:1-55`
4. Hal AI's read of a week in the digest and on the Calendar `h/periods-view.tsx:302`, `h/calendar-view.tsx:929`, `h/wrap-story.tsx:240`
5. A day's mood read from the Journal page `h/mood.tsx:7`, `h/day-view.tsx:245`
6. Review: answer checked by meaning, a grade suggested `h/review-view.tsx:965`
7. Feed: explanation checked by meaning `h/feed-view.tsx:484, 1483`
8. Five cards from a chapter or the pages on screen (reader) `components/pdf/chapter-cards.tsx:113`
9. Questions phrased from your words `h/note-questions.tsx:136`
10. Spoken entry tags read by Hal AI `h/spoken-entry.tsx:112`
11. Folder gems read by Hal AI `h/folder-gems.tsx:12`
12. Short names for long note or task names `h/long-names.tsx:98`
13. Will-do: tasks read from your words `h/will-do.tsx:144`
14. Meeting recording action items `h/meeting-page.tsx:267`
15. Milestones mood line `h/milestones.tsx:370`
16. Proofread (Harper, on this Mac, not Hal AI): one finding at a time; Tab takes it, ↓ skips, Esc stops; “Check as I write” `h/proofread.tsx:1-20`
17. Keep picked words at once (“Capture” / “Gem”, ⌃⌘C ⌃⌘I) `h/keep-as.tsx`; the rewording card and its drafts were cut on 17 Dec

### 30. Other surfaces in scope (8)

1. Talk to type: hold ⌥Space or right ⌥ in any field; “Keep the words”, Esc drops them `h/talk.tsx:1-405`
2. Writing room (the page over the whole window, to write or to speak) `h/writing-room.tsx`
3. (Gallery wall: cut 17 Dec)
4. Scrapbook look for one note (from its menu) `h/scrapbook.tsx:1-5`
5. YouTube video in a note (a picture with a play button until played) `h/youtube-view.tsx`
6. Group cover and kept groups as stacks `h/kept-groups.tsx`
7. Hint card (12.15) and rot cards
8. `components/haligtree/data/content.json` is data only (no UI of its own)


## Part C2: Review and study, Gems, Books and PDFs, Media, Time (Calendar, Days, Tasks, Goals, Digests, Meetings, Focus)

Total: 425 items (one bullet each; a menu with its rows counts each row bullet). Items carry the exact UI words in curly quotes.

Paths are under `src/renderer/src/components/` (`haligtree/…` or `pdf/…`). "RC" means right-click; "⋯" the item's own menu button, which opens the same menu as the right-click unless said.

### Review: the study screen (review-view.tsx) [37]
- Grade buttons “Again”, “Hard”, “Good”, “Easy” (four-grade mode): buttons under the answer, keys 1 to 4; Space or ↵ on the answer is Good. haligtree/review-view.tsx:75, :595
- Two-grade mode “Forgot” / “Got it” (set in Settings). haligtree/review-view.tsx:88
- Turn the card over: Space or ↵, or click the card. haligtree/review-view.tsx:585
- Star a card “Star it: S” / “Starred: S takes it off”: star button on the card, S or *. haligtree/review-view.tsx:771, :624
- Card menu, by RC on the card or the “More” ⋯ button on its face. haligtree/review-view.tsx:481, :764
  - “Open” (the card in Home). :482
  - “Copy link”. :483 (shared item, row-menu.tsx:391)
  - “Ask another way” (a new card keeping context, source, tags): menu or A. :484, :617
  - “Give me a hint” / “A stronger hint” (Apple Intelligence): menu or H. :485, :553
  - “Pause” (out of Review until brought back): menu, @ or !. :486, :604
  - “Keep as a gem” / “Study only” (switch between card and gem). gem-or-card.ts:17
  - “Move to the Bin”: menu, ⌫ or Delete. :492, :629
- Bury for later (Anki keys): B, - or =; also a “later” swipe on the card. :600
- Rewrite the question in place: E, or click the question (Enter keeps, Esc drops). :609, :787
- Undo the last grade: ⌘Z. :516
- Type the answer first: field “Type the answer first, if you like: ⌘↵ checks it”; checked word for word or by meaning (Apple Intelligence). :984
- Say why: “Because…” under the answer, kept when you leave it, and “Click to change it”; with words there already, or a thought of yours, those show instead.
- Read the answer aloud again: P. :623
- A thought on the card: ; once the answer shows. :634
- Open the line a line-card came from: R; or the source page for a missed card: R. :572, :576
- “Show in its note” (a card made from a note line). :909
- “Edit this card beside” (editor opens beside Review). :915
- “Split it beside”. :1566
- “Learn the next 8 cards” / “Learn N not studied yet” button (starts Learn mode). :1080
- “Extra rounds” button (unfolds the rounds: starred, practise, and the like). :1084 (corrected 17 Dec)
- “Back to today’s cards”, “Back to Today”, “Back to the review” buttons after a round or side trip. :670, :1279, :1493
- Done screen next steps “Next: N captures in your Inbox”, “Next: learn N”. :1228
- Toast after an instant Easy: “Set it aside” (A). :361
- Card timer “Time left on this card” (when a deck sets a time limit). :1835
- Strength chart “Strength after each review” and the card stage legend (solid, learning, struggling, not studied yet). :1506, :1622
- Esc leaves a deck's study back to the decks; Esc stops a hint being thought. :547, :558
- Slipping card offer (study.tsx) “This one keeps slipping”: rewrite (1), “Split in two” (2), set aside (3), Esc; “Keep going”, “Do 25 minutes now”. haligtree/study.tsx:185, :211; review-view.tsx:566
- Struggling list: “Make it a task”, “Write it out as a page”. haligtree/study.tsx:312, :324
- Rounds switch (due buckets plus “Starred” round). haligtree/study.tsx:41
- “Use the defaults” / “Fit now” (when the daily load is too much). haligtree/study.tsx:132, :138
- Blurt: write all you remember against a timer, “Start anywhere…”, “Done”, “Cancel”, ⌘↵, Esc; kept on today's page with “Open” toast. haligtree/study.tsx:398, :428
- Learn the app deck: toast “N cards about Haligtree are in Review” with “Review” (R) and Undo. haligtree/study.tsx:461

### Review area: tabs and toolbar (review-area.tsx, review-toolbar.tsx) [9]
- Tabs “Decks”, “All cards”, “Stats”. haligtree/review-area.tsx:44
- “Study now” button. haligtree/review-area.tsx:132
- “Make a card” button (opens the new card form). haligtree/review-toolbar.tsx:84
- “Add many at once” (paste many cards). haligtree/review-toolbar.tsx:85
- “From a picture” (picture occlusion cards). haligtree/review-toolbar.tsx:86
- Card finish “Satin” / “Paper”. haligtree/review-toolbar.tsx:24
- New card form: ⌘↵ saves, Esc closes; “More tags” field; reverse card switch “A second card, asked from the answer”. haligtree/new-card.tsx:50, card-form.tsx:85, :88
- Add many at once: ⌘↵ adds, Esc closes, toast “Show them” with Undo. haligtree/paste-cards.tsx:43
- Card drafts (AI-made cards to vet): “Keep”, “Drop”, “Bring it back”, “Done”, Enter keeps. haligtree/card-drafts.tsx:29

### Learn mode and practise (learn-mode.tsx) [4]
- Learn mode for new cards: “Leave”, “Back to Review”, Esc. haligtree/learn-mode.tsx:142
- Answer field “In your own words is fine”, “Check” (Enter). :176, :208
- After checking: “I had it”, “Not yet”, “Continue” (Enter or Space). :198
- Practise round: “Show the answer”, “Stop”. :248, :264

### Decks tab (deck-shelf.tsx, decks.tsx) [17]
- “New deck” button. haligtree/deck-shelf.tsx:200
- “Show decks as” switch (shelf or list); “See every deck in the List”. :203, :279
- Your deck's menu, by RC on a deck or its “Deck menu” ⋯ (grip). :148, :737
  - “Study” (S), “Show its cards”. :152
  - “Make a card”, “Add many at once”, “Cards from a picture”. :156
  - “Rename…”, “New deck inside”. :161
  - “Move in the list” › “Earlier” / “Later” (also drag to reorder). :164
  - “Deck settings…”. :168
  - “Save as a study set…” (a named set, like an exam). :171
  - “Export for Anki…” (.apkg). :172
  - “Delete deck…” (cards stay in All cards). :173
- Shared (imported) deck menu: “Study”, “Start the held cards” / “Hold new cards”, “Deck settings…”, “Show in Gems” / “Keep out of Gems”, “Links…” (“Change links”, “Cancel”), “Pictures” / “Hide pictures”, “Show its cards”, “Delete deck…” (cards go to the Bin). :177-187, :458
- Study set menu: “Study”, “Remove the set”. :498
- Example deck: “Try the example deck”, “Study it”, “Remove the example deck” (also its menu). :858, :929
- Empty shelf starters: “Make your first card”, “Import from Anki”, “Make cards from a picture”. :892
- Deck settings sheet: typed answer rule “Usual” / “Exact”; daily limits “As in Settings” / “Its own” / “None”; keep length “As in Settings” / “Its own”; “Its two sides” names. :747, :807, :817, :829
- Deck picker in card forms: “No deck”, “New deck…”. haligtree/decks.tsx:151, :164

### All cards (card-browser.tsx) [20]
- Filters “Stage” (Not studied yet, Learning, Learnt, Known), “Due”, “Deck”, “Source”, “Needs work” (Leeches, Forgotten often, Too big, Slow), “Paused”, “Made from” (A PDF, A note line, A shared deck, Typed). haligtree/card-browser.tsx:399
- Sort “Due soonest”, “Newest”/“Oldest”, “Hardest”, “Slowest”, “Most forgotten”, “A to Z”, “Page order”. :99
- Group by “None”, “Deck”, “Source”, “Stage”, “When due”, “How hard”, “Month made”, “Needs work”. :123
- Deck chips row “All N” and top decks. :711
- Views: list, table (Stage, Question, Answer, Decks, Next), grid, flow (one at a time, ← →). :671, :684
- “Turn every card on show over” (⇧Space). :680
- Keys: j/k or arrows, gg and G, Space turns, ↵ opens, E edits. :533
- Inline edit: question and “Source” fields, Enter keeps, Esc drops. :303
- Card menu (RC, also for several picked):
  - “Edit” (E), “Open” (↵), “Open to the side”, “Turn over” / “Turn face up” (Space, grid). :573
  - “Ask another way”, “Split in two”. :578
  - “Pause” / “Bring back” (or “Pause N”). :580
  - “Reset progress” (or “Reset progress of N”). :581
  - Move to deck, with “New deck…”. :462, :582
  - “Copy”. :583
  - Pick lines (select, select all) and “Move to the Bin”. :584
- Needs-work fix buttons on a card: “Split”, “Ask another way”, “Pause”. :609
- Picked bar: “#deck” field, “Add to deck”, “Take out of deck”. :718
- “Show every card”, “Clear the filters”. :706, :737
- Empty: “Make a card”, “Add many at once”, “Import from Anki or a spreadsheet”. :559

### Cards from a picture (picture-cards.tsx) [11]
- “Choose a picture…”, “Another picture”. haligtree/picture-cards.tsx:663, :843
- Tools “Pick” (V), “Box” (B), “Oval” (O), “Free shape” (F), “Brush” (R). :90
- “Undo” ⌘Z, “Redo” ⇧⌘Z. :710
- “Zoom out” ⌘−, “Fit the picture” ⌘0, “Zoom in” ⌘+. :715
- Select all ⌘A, delete covers ⌫, Esc clears or closes. :414, :417
- Group covers G / ungroup ⇧G; cover all labels A. :438
- “A question on every card” field. :723
- Cover answer field “Its answer, in words” (Enter, Esc, Tab). :814
- Preview “The card before” ← / “The next card” →. :856
- “When studying” switch (hide one or hide all). :864
- Make the cards ⌘↵; toast “Show them” with Undo. :397, :404

### Study stats (study-stats.tsx, study-days.tsx) [7]
- “Remembering” (percent remembered, 30 days). haligtree/study-stats.tsx:28
- “Minutes reviewing each day” with “7 days” / “30 days”. :149
- “Cards you know” with “30 days” / “Year”. :143, :156
- “Where your cards stand”. :164
- “Cards by where they came from”. :168
- “Cards coming due”. :174
- “Notes and gems kept”; “A year of study” map. :204, :300

### Practices and routines (practise-it.tsx, practice-now.tsx, practice-pill.tsx, practices-view.tsx) [8]
- “Practise it” switch on a routine. haligtree/practise-it.tsx:41
- What opens: “Just the time”, “A tag”, “A book or source”, “Reading queue”, “A problem list”. :13
- Length chips “N min”; “Start now”. :57, :61
- Offer card, on the desktop and on Home: “Start”, “Try 5 min” (at 5 it asks “Keep going” or “Stop here”), “In 30 min”, ✕ “Not today”; the window's notice “Start” (S); “Review now” (R). haligtree/practice-now.tsx, nudge-card.tsx
- Practice pill meter “Practice so far”. haligtree/practice-pill.tsx:54
- “What stuck?” field at the end (Enter, Esc), “Skip”, “Undo”. :156, :163, :171
- Practices page “Practices”, “Open Routines”. haligtree/practices-view.tsx:29, :125
- “Open its page”, “Page, e.g. p. 43”, “Keep excerpt” (⌘↵). :74, :79

### Rate it and recall score (rate-it.tsx, recall-score.tsx) [2]
- “Rate it” stars, “Take the rating off”, “Everything rated”. haligtree/rate-it.tsx:46, :59
- “How much did you remember” score after reading. haligtree/recall-score.tsx:31

### Gems and the kept panel (kept-panel.tsx, kept-groups.tsx, folder-gems.tsx, kept-why.tsx, keep-drop.tsx) [21]
- Panel tabs “Gems”, “Writing”, “Questions”. haligtree/kept-panel.tsx:28
- “Add a thought” (;). :59, :111
- “Study this”. :113
- “Read through” (⇧⌘R). :125
- “New page”, “New question”. :128, :131
- Make study tasks for each picked (“A study task for each, linked to its note”). :137
- Picked bar: “Bin”, “Select all” (⌘A), “Clear the selection” (Esc), X to pick. :66, :142
- Group/folder menu: “Open folder” / “Open as a page”. haligtree/kept-groups.tsx:1105
- “Mark all as sorted”. :1108
- “Copy all links”. :1115
- “Rename…” (F2), “Change icon…”, “Colour”, emoji picker. :920, :1139, :1119, :1206
- “Delete folder” / “Delete group”. :1151
- “Separate” (unstack). :991
- Sort one at a time (“Go through them one at a time: keep, tag, move or bin each”). :969
- Lines that could be gems in a folder: “See N lines that could be gems”, arrows, Enter keeps, ⌫ drops, “Not now”. haligtree/folder-gems.tsx:25, :43, :70
- Why kept field “What made it worth keeping, in a line”. haligtree/kept-why.tsx:34
- Drop target “Drop” (drag onto Gems). haligtree/keep-drop.tsx:77
- “Carry one at a time to move it there”. haligtree/kept-groups.tsx:472
- Gem row menu, one gem: “Test me on this” (asks “The question it answers”, making it a card) / “Change the question” once it has one. (h/kept-panel.tsx:112) (added in review)
- “Study this” asks “When will you study it?” (“e.g. read it again on Thursday”) and makes a task “Study …” on that day. (h/kept-panel.tsx:113) (added in review)
- A question row in the panel's Questions tab takes the question menu (Answered, Stop asking and the rest), not the gem menu. (h/kept-panel.tsx:108) (added in review)

### Read through (read-through.tsx) [10]
- One note at a time, full screen: ⇧⌘R from Gems or a list. haligtree/read-through.tsx:614
- “Next” / “Back” (arrows, Space, ]). :616, :632, :940
- “Stop reading” (Esc). :799
- A thought (;). :605, :653
- Shortcuts help (?). :651
- Open the page (↵, “Open the page”). :654, :1059
- Bin it (⌫). :663
- Sort mode: “Keep”, “Bin”, “Another tag”. :1117, :1132, :1148
- Move to group: “No group”. :1144
- “Not finished with the last one? Put it back”. :1028

### Sources and people (source-page.tsx, source-lines.tsx) [16]
- Sources list “Sources” (G J), “Find by name”. haligtree/source-page.tsx:863, :1135
- Sort “Recently cited”, “Recently added”, “A to Z”, “Most notes”. :1139
- New source: “A person”, “A book, film or place”, “From its DOI or ISBN…”, “From a photo of its barcode…”, “From its barcode, with your iPhone…”, “From Zotero”, “From a Better BibTeX file…”. :1151
- Source row menu: “Open the page”, “Rename…”, “Change the work…”, “Make a real person” / “Make a character of a work…”, “Copy link”, “Move to the Bin”. :1069
- Quote without a source: “Add who…” / “Add who”, “Source unknown” / “Unknown”, “Not a quote”. :1200, :205
- “Page or place in its source” field. :249
- Person page: “Change photo”, “What they did”, “Born”, “now”. :395, :410
- “Link a contact” / “Unlink” (Mac Contacts). :495
- Work fields “Book, podcast, film”, “Year”, “where you found it”. :926
- Wikipedia text block “Text from Wikipedia, CC BY-SA”. :641
- “Characters” section. :1235
- Tag on a source: “Open”, “Take off …”. :843
- Sources path breadcrumb. :862
- “No such page”. :801
- Quote lines list under a source. haligtree/source-lines.tsx:1
- Voiced by field “anyone, if filmed or voiced”. :541

### Books shelf (reading/*.tsx, books.tsx-adjacent shelf) [20]
- Books page “Books”, “Find by title or author”, “Add”. haligtree/reading/reading-page.tsx:87
- Shelves “All”, “Want to Read”, “Finished”, “Books”, “PDFs”. haligtree/reading/all-tab.tsx:20
- “New collection”, “Name the collection”, “Delete collection”, “Choose from all books”. :75, :85, :91, :173
- Empty shelf “Add a book”. haligtree/reading/empty-shelf.tsx:42
- Book card opens with click or Enter. haligtree/reading/book-card.tsx:39
- Book panel “About this book”: “About it”, “Your own words”, “Collections”, “More” ⋯. haligtree/reading/book-panel.tsx:56
- Book menu (RC on a book or ⋯): “Start from the beginning”, “Open over the page”, “Open in a new tab”, “Open to the side”, “Book details”, “Put in a note…”, “Mark as finished”, “Copy link”, “Move to the Bin”. pdf/book-menu.tsx:63
- “Continue reading” card. pdf/continue-reading.tsx
- “From the same book”. pdf/same-book.tsx:118
- Book links (“Go to it”, “Open”, “Go to the ribbon ⇧⌘D”). pdf/book-links.tsx:150, :293
- Put a book in a note. pdf/put-book.tsx
- Read later toggle “Read later” / “In your queue”. haligtree/read-later.tsx:55
- Reading stats “Finished or left part way”, “What reading turned into”. haligtree/reading-stats.tsx:36, :58
- Reader card (badge names and milestone counts 30, 100, 1k, 1y). haligtree/reader-card.tsx:108
- Book panel buttons: “Start reading” / “Continue at p. N” / “Read it again”, a “Want to Read” toggle (“Put it on your Want to Read list”), a finished toggle (“Mark it read to the end” / “Put it back on your shelf”), each collection as a toggle and “New” collection. (h/reading/book-panel.tsx:26, :85-130) (added in review)
- An author's page on the shelf: click an author's name in a book's panel (“Every book by NAME you keep”; “and” splits several authors), Esc or back returns, “What you wrote about them, in Sources” opens their source page. (h/reading/author-view.tsx:14, :68, :83, h/reading/reading-page.tsx:58, :86) (added in review)
- “Finished” shelf as a year spread: covers stand in the month each was finished, “Year before” / “Year after” arrows, a click picks a book. (h/reading/year-spread.tsx:26, :64, h/reading/all-tab.tsx:162) (added in review)
- Book menu's first row changes with the book: “Continue at your ribbon, p. N”, “Continue at p. N”, or “Open” (↵); “Start from the beginning” only when it has a place and is a PDF. (pdf/book-menu.tsx:72, :75) (added in review)
- Book menu on the Books page adds a shelf island: “Want to Read” / “Take off Want to Read”, “Mark as finished” / “Read again”, “Add to collection” › each collection (or “Take out of …”) and “New collection…”. (h/reading/use-reading.ts:126-136, :155) (added in review)
- Book menu “Move to the Bin” is greyed while notes hold the book: “N notes hold it: take it out of them first”. (pdf/book-menu.tsx:89) (added in review)

### PDF reader (pdf-reader.tsx, read-bar.tsx, ribbon.tsx, pdf-rail.tsx, pdf-details.tsx, pdf-scan.tsx, chapter-cards.tsx) [29]
- Zoom “Smaller” ⌘−, “Fit width” ⌘0, “Larger” ⌘+; double-click toggles zoom. pdf/pdf-reader.tsx:1342, :1546
- Page keys ← →, PageUp/PageDown, Space/⇧Space. :1219
- “Find” (⌘F or /), n / N steps, “Previous match” ⇧↵, “Next match” ↵, “Close find” Esc. :411, :1509
- “Read to me” / “Stop reading” (Mac voice), player “A part back”, “A part on”, speed, “Stop” Esc, “Get voices…”. :1322, pdf/read-player.tsx:29
- “Sidebar” “Pages and outline”, tabs “Pages”, “Outline”, resizable. :1325, pdf/pdf-rail.tsx:56, :365
- “Details” panel: “Find in highlights”, “Show one colour”, “Gather into a note”. pdf/pdf-details.tsx:84, :114, :123
- “Make your marked cards” (walk through marks). :1331
- “Five cards from this chapter” / “Five cards from these pages” (Apple Intelligence): “Cards from here”, “Try again”. :1335, pdf/chapter-cards.tsx:125
- “Keep a figure” (drag a snip): snip actions “Card”, “Keep” (K), “Copy” ⌘C. :1336, :1606
- “Laser pointer” (L, Esc). :1337, :1208
- View menu: “Layout”, “Page colour”, “Thumbnails” (“Only this page in colour”), “Page strip in Details”. :1276-1303
- Ribbon: “Lay the ribbon here” ⌘D, “Go to the ribbon, p. N” ⇧⌘D, “Take the ribbon out”, “Ribbon colour”: in the View menu, the page RC, and the ribbon's own RC. :1307, :1664, pdf/ribbon.tsx:767
- Ribbon “Go there”, “Close”. pdf/ribbon.tsx:803
- RC on picked words (also the floating read bar): “Highlight” (H, 1 to 5 colours: Book colour, Yellow, Green, Blue, Pink). pdf/read-bar.tsx:22, :225
  - “Keep as a gem” (K). :232
  - “Make a card” › “Question and answer” (C), “Fill in the blank”, “Mark it, to make it later” (6). :242
  - “Mark for a card”. :268
  - “Look up” (dictionary card; “Use as its meaning”, “Add to the note”, “Why? (optional)”). :275, pdf/look-up.tsx:245
  - “Read aloud”. :281
  - “Translate” (macOS 26). :286
  - “Writing help” (Apple Intelligence submenu). :294
  - “Copy with citation” ⇧⌘C, “Copy” ⌘C. :314, :320
- RC on a highlight: colour, “Extend the highlight”, “Keep just these words”, “Keep as a gem” or “In a gem: Open”, “Copy with citation”, remove. pdf/read-bar.tsx:137, :339
- Why field after a highlight. pdf/read-bar.tsx:394
- Text scan for picture PDFs: “Read the text on these pages”, “Read the words on the pages”, “Not now”, “Forget the words”. pdf/pdf-scan.tsx:101, :131, :139
- Page label jump “p. N” and scrub field. pdf/pdf-reader.tsx:1481, pdf/scrub-field.tsx
- Highlight menu colour row, in order: “Book colour”, “Yellow”, “Green”, “Blue”, “Pink”, then “Mark for a card” (a dashed underline, not a colour); the next highlight is made in the colour last used. Same row on a picked-words menu and on an existing highlight. (pdf/read-bar.tsx:20, :378) (added in review)
- “Writing help” on a book's picked words: only “Ask me about this” and “Pull the quote” (the five that reword are left out, a book's words never change); Apple Intelligence Macs only. Same in the EPUB and web readers. (pdf/read-bar.tsx:290, h/writing-help.tsx:52) (added in review)
- Thumbnails strip: “Point to see a page, press to jump”. (pdf/pdf-reader.tsx:1303) (added in review)

### EPUB reader (epub-reader.tsx) [8]
- “Contents”, “Details”, “Find” (menu and buttons). pdf/epub-reader.tsx:1031, :1052
- “Five cards from this chapter”. :1062
- Find in the book, “Previous match” ⇧↵, “Next match” ↵, “Close find” Esc. :1081
- “Reading settings”: “Page” colour, “Type” (“The book's”, “Haligtree”, “Classic”, “Plain”), “Smaller”/“Larger”, “Layout” spacing (“Tight”, “Even”, “Loose”). :42, :1145
- Pages counted by words (page numbers same at any size). :1046
- Card question field from picked words. :1112
- Same picked-words and highlight menus as the PDF reader (read-bar.tsx).
- Ribbon as in the PDF reader.

### Web article reader (web-reader.tsx) [12]
- “Contents”, “Highlights” panels. pdf/web-reader.tsx:875, :887
- “Fetch the page again” ⌘R. :900
- “Open the page in your browser”. :909
- “Copy link” ⇧⌘C. :915
- “Read to me”. :918
- “Find” ⌘F or /, n/N, ⇧↵, ↵, Esc. :674, :924
- “Smaller” ⌘−, “Usual size” ⌘0, “Larger” ⌘+. :938
- “Gather into a note”, “Read it again”. :984, :1103
- “Copy the code” on code blocks. :1087
- RC on a picture: “Look at it”, “Put in a note…”, “Copy image”, “Save a copy”, “Keep in Files”. :1164
- RC on a link: “Open in the reader”, “Open in the reader to the side”, “Open in the browser”, “Copy link”. :1178
- RC on the page: “Copy link”, “Open in the browser”, “Fetch the page again”. :1187

### Media / Files (media-view.tsx) [12]
- Page “Files”, find field “Find by note, name or words”. haligtree/media-view.tsx:452
- “Add” / “Choose files…”. :99, :462
- Kind chips “All”, “Images”, “Videos”. :48
- Filters “Kind” (Images, GIFs, Recordings, Videos, Documents), “In a note” / “In no note”. :193
- X picks; “Move all to the Bin”. :276, :414
- RC on a file: “Open note” (↵), “Open to the side” (⌥-click). :584, :588
- “Used in” (the notes it is in). :589
- “Copy link”, “Copy image”. :592
- “Text in it” (Live Text). :595
- “More like this”. :596
- “Open in its app”. :597
- Bin (⌫); Esc closes the viewer. :602, :88

### Feed: Reading tab (feed-reading.tsx) [2]
- Filters “All”, “Unread”, “Saved”, “History”. haligtree/feed-reading.tsx:62
- Sort “Priority” / “Newest”. :119

### Data books (books.tsx: several data books) [6]
- “Your books” switcher; ← to move. haligtree/books.tsx:470, :511
- New book “Name the new book”. :53
- Book menu “Rename…”, “Show in Settings”, “Delete…” (not the only book). :109
- Book box cover art. haligtree/book-box.tsx
- Book reader badge. haligtree/reader-card.tsx

### Calendar (calendar-view.tsx, calendar-events.tsx, cal-add.tsx, month-plan.tsx) [41]
- Modes day, week, month: D, W, M keys and the switch. haligtree/calendar-view.tsx:204, :580
- Today: T; ← → step; “.” jump to a date (“Jump to”). :581, :585, :917
- “New event” button (N), or ↵ on a picked day, or drag on the grid. :936, :582
- Left panel toggle “Show the left panel” / “Put the left panel away” (Esc): small month (“The month before/after”), year months (“The year before/after”), calendars, Upcoming, unscheduled tasks. :892, :1289, :1341
- “Panels” menu: “The small month, calendars and Upcoming”. :847
- Layers: each calendar, “Tasks”, “Study”, Mac calendars “(your Mac's calendar)”. :540
- “What the days show” ⋯: “Show” › captures waiting in the Inbox. :1875
- Captures dots on the days (“Caught at …, still in your Inbox”). :1851
- Resize the panels (drag, double-click reset, arrows). :1070
- All-day lane fold “Fold the lane to one line” / “Show the whole lane”; “+N more”. :1660, :1727
- Task blocks: tick “Mark it done (E)”, ↵ opens, ⌫ bins, drag to move/resize. :1946, :1963
- Event keys: ⌘C, ⌘X, ⌘D, ⌘V (paste where pointed); c, x, v plain too. :595
- gg / G first and last day in month. :588
- Esc lets go of the picked event or day. :583
- Event menu (RC on an event): “Open” (↵), “Open its recording”, “Join the video call”, “Block on calendar”, “Cut” ⌘X, “Copy” ⌘C, “Duplicate” ⌘D, “Delete” ⌫. haligtree/calendar-events.tsx:309
- Event chips marks “Has notes”, “Recorded”, “Repeats”. :478
- Event editor: name, “Place”, “Video link”, “When”, “All day”/time fields, “On which calendar”, “In which project”, “Add someone” (Enter or comma), notes “Add notes: the agenda…”. :815-1173
- Quick add field “Lunch with Sam fri 1pm” (natural words). :815
- “Copy link” (paste into any note), “Join the video call”, “Write a note about it”, “Another note”. :1042, :1065, :1078
- “Repeat”: presets and “Custom”: “Every how many”, “On these days”, ends “Never” / “On a day” / “After” “How many times”. :1212, :1226, :1282
- “Show a second time zone”, “Find a city or zone”. :1436, :1452
- “Open the event in the Calendar”. :1354
- Projects list menu (the left panel's calendars are your projects): “Rename”, “Colour”, “Keep its notes in a folder”; the rename field's “Done”. :632, :673 (corrected in review)
- Event tag/folder destinations: “Notes stay in the Inbox”, “#tag”, “Its own colour”. :560
- Recording marker on an event “Recording”. :232
- RC on empty grid: “New event here”, “New task here”. haligtree/cal-add.tsx:85
- Month plan: “What the month shows” ⋯ › “Captures”; “Open the month's page”; “Today”; month before/after. haligtree/month-plan.tsx:114, :415
- Event menu colour row: seven swatches (red, orange, yellow, green, blue, purple, gray) at the top; the lit one again takes it back to its calendar's colour. (h/calendar-events.tsx:311) (added in review)
- Event menu “Write a note about it” / “Open its notes”, “Copy link”, and “Call it off” / “Not called off” (kept on the calendar, struck through). (h/calendar-events.tsx:314, :322, :323) (added in review)
- Read-only events (from a Mac calendar, or a focus session): menu is only “Open” and a dead line “Mac calendar, read only” / “A focus session, read only”. (h/calendar-events.tsx:309) (added in review)
- Repeating event changed or deleted: asks “This one”, “This and following”, “All of them”, “Cancel” (Esc). (h/calendar-events.tsx:114) (added in review)
- Event “Reminder”: “None”, “At its time”, “5 min”, “10 min”, “15 min”, “30 min”, “1 hour”, “1 day”, or “Custom” minutes before; a Mac notification held in quiet hours. On the event's popover row and its page. (h/calendar-events.tsx:997, :1189) (added in review)
- Event repeat presets named for the event: “Does not repeat”, daily, weekdays, weekly on its day, monthly on the nth weekday, monthly on the last weekday (when it is the last), monthly on the date, yearly, “Custom…”. (h/calendar-events.tsx:1240) (added in review)
- Event popover rows (click an event): “Where and who” island with “Project”, “Place”, “People”, then “Reminder” and “Repeat” rows that open in place. (h/calendar-events.tsx:948, h/cal-add.tsx:668) (added in review)
- Event page: “Starts at” / “Ends at” time fields, “All day” switch, “Move to the Bin (⌫)”, ⌫ on the page bins it; “This event is no longer here.” when gone. (h/calendar-events.tsx:1106, :1108, :1139, :1033, :1012) (added in review)
- Projects list in the Calendar's left panel: tick a project to show its events, double-click to rename, “New project” button (also made in Tasks); its menu “Rename”, “Colour” swatches, “Keep its notes in a folder” › each folder / “Notes stay in the Inbox”. (h/calendar-events.tsx:572, :594, :630, :556) (added in review)
- “Also on the calendar” switches “Tasks” (tasks with a day) and “Study” (cards due, books to finish); “Mac calendars” island with a line on adding Google calendars through the Mac's Calendar app. (h/calendar-events.tsx:648, :655) (added in review)
- Pinch on the Calendar: pinch out over a week in Month opens that week, over a day in Week opens that day; pinch in goes back up; Back and Forward cross levels the same way. No Year view in the Calendar itself (Year is a Journal page). (h/calendar-view.tsx:290, :360) (added in review)
- Double-click an empty spot on the grid or all-day lane: a new event there; double-click a month's empty day: add. (h/calendar-view.tsx:1672, :1783, h/month-plan.tsx:964) (added in review)
- Narrow window: Week shows a few days (“N days”) instead of seven. (h/calendar-view.tsx:287, :433) (added in review)
- Month view: drag a task or a milestone to another day (a card says where letting go puts it; a tick for each new day passed), and the weeks scroll when it is held at their top or bottom edge. (h/month-plan.tsx:255-320, :472) (added in review)

### Day, Week, Month, Year pages (periods-view.tsx, day-view.tsx, day-*.tsx) [27]
- Page switch “Day”, “Week”, “Month”, “Year”; ← → step, T today. haligtree/periods-view.tsx:60, :113
- Day page sections “What happened”, “Journal”, “This day”, “Looked back”. haligtree/day-view.tsx:210, :219, :298, :303
- “More for this day” ⋯. :291
- “Quiet room”, “Speak” (spoken journal). :356
- Day log rows “Captured”, “Done with”, “Studied”, “Planned”, “Show all N”, “The day, hour by hour”. haligtree/day-log.tsx:24
- “Today by the hour” timeline. haligtree/day-timeline.tsx:49
- “On this day”, “It is evening. Close the day”, “Time gone”. haligtree/day-moments.tsx:24
- Time gone strip “Today”, “This week”, “This month”, “This year”. haligtree/time-gone.tsx:8
- Day side panel (an event or a task): “Call the dentist 10am #home !!”, “Close (Esc)”. haligtree/day-side.tsx:153, :294
- “Add a task for this day”. haligtree/day-ahead.tsx:46
- Day brief rows “Open”. haligtree/day-brief.tsx:100
- “Date it…” / “When is it dated?” / “The date is off” on notes dated this day. haligtree/dated-this-day.tsx:16
- Day writing area (Space, Enter). haligtree/day-writing.tsx:188
- Mood “How the day felt, low to bright”. haligtree/mood.tsx:31
- Journal prompts (“One thing, however small”, “Something you know now”). haligtree/journal.tsx:36
- Week page “More for this week” ⋯: “The week’s subject”, “In black and white”, “Goals due”, “This week’s tasks”, “Hal AI’s read of the week”, “Each day’s mood”. periods-view.tsx:298
- “Everything made this week, beside the page” ⇧⌘Y. :405
- “This week in notes”. :444
- Week chain field “How one thing led to another this week…”. :457
- Week review fields (how it went, who, what about, worked on, went well, did not work, taught you, differently, next week). :485
- Week atlas: “The week's subject”, picture “Take the picture off”, day names, “What the day found”. haligtree/week-atlas.tsx:50
- Week tasks “Plan it in Tasks”; week fit “Open Privacy settings”. haligtree/week-tasks.tsx:37, week-fit.tsx:90
- Month page “Digest” button (the month's digest), month fields (aims, theme, next month). periods-view.tsx:578, :611
- Year page “Looking back on 2026”: five questions, a line or two each (forty until 24 Dec).
- Week line toggle (that week's digest switch). haligtree/week-line.tsx:13
- Day page “More for this day” ⋯ rows: “Copy link” (to the day), “Name this day” (a milestone), “Looked back” switch (ticks the day as looked over). (h/day-view.tsx:283-320) (added in review)

### Close the day / Close the week (close-day.tsx, close-week.tsx) [10]
- “Close the day” button (also task menu and “It is evening” line); “Not today”. haligtree/close-day.tsx:94, :102
- “Close the week”. :101
- Each open task: “Tomorrow”, “Next week”, “Bin”; j/k or arrows, Enter. :113, :374
- “Nothing tonight”, “Add one after all”. :484
- “One line for today's page” (“What today was, in a line”). :525
- Close the week tasks: “Next week”, “Maybe”, “To the Bin”. haligtree/close-week.tsx:63
- “What went well”, “The one thing for next week”. :193, :231
- Lines for tomorrow: “Keep for tomorrow”, “Make it a line” (↵), arrows, ⌫, “Why?” (sleep study note), “For tomorrow”. haligtree/tomorrow-lines.tsx:281, :293, :327, :357
- Esc closes, Enter keeps. close-day.tsx:367
- Week digest starts from closing the week. close-week.tsx:74

### Tasks (tasks-view.tsx, today-panel.tsx, task-*.tsx, late-tasks.tsx) [60]
- Lists “Today”, “Upcoming”, “Later”, “Routines”, “All”, “Projects”. haligtree/tasks-view.tsx:1118
- Sort “Your order”, “Priority”, “Name”, “Scheduled”, “Due by”, “Date added”. :1117
- Group by date (“By date” on Today and Upcoming, “By list” on Later, “Together” on Routines), “1-3-5” (Today only), “By tag”, “By note”, “None”; none in the Matrix. :2340 (corrected in review)
- Views and tools: “Eisenhower matrix” (on Today and All tasks it draws the tab as four boxes; elsewhere it opens All tasks that way), “Top tasks”, “I have 15 min”, “Stick Today on the desktop”, “Fresh start: every open task into Maybe”. h/tasks-view.tsx:2378 (corrected 17 Dec)
- Filters “Marked”, “Urgent or High”, “Has a deadline”, “Blocked”, “Estimated”, “Priority”, “Tag”, “Came from” (A note, Typed here). :4134
- “One big thing” / “Picked to do first today”. :244
- New task field (dates in the words), “Write a new task at the end of Today”, “Task name”. :2858, :2908, today-panel.tsx:271
- Keys on a row: A add, ↵ or O opens, S subtask, ; thought, E done, T/M/W date, 1 to 4 and 0 priority, ⌥↑ ⌥↓ move, ⌫ bin. :1815, :4045
- Task menu (RC on a task, its ⋯ “More”, or ⌘K on the picked one): tasks-view.tsx:955
  - Quick row: “Today” T, “Tomorrow” M, “Next week” W, “Maybe”, “Pick a date…”. :1000
  - Priority swatches (with number keys). :1009
  - “Mark it done” (E) / “Not done”; “Skip this time” (repeating); “Mark N done”. :979
  - “Date” › “Do this first today” / “No longer first today”, “Do it today”, “Do it tomorrow”, “Do it next week”, “Pick a date…”, “Clear the date”, “No day yet, for” lists. :984-994
  - “Get ready…” (lead days before a deadline), “No get-ready day”. :1013
  - “Repeat” / “Repeats: …”, “Stop repeating”. :1015, :321
  - Length (“How long it takes”, “Other length, in minutes”, “No length”, “Spread over days”, “One day only”). :376, :898
  - “Bring it back” (out of Maybe). :1020
  - Focus: “Start a focus session, 25 min”, “Try it for N minutes”, “Pause the session”/“Resume the session”, “The session” › “Show the session”. :964-974
  - “Open ‘note’” (where it came from), “Add a thought…” (;). :1024
  - “Add a tag to N…” (several). :1027
  - “Move to project…” ⇧⌘M, “Take out of its project”. :1029
  - “Turn into a goal…”. :1033
  - “Elsewhere” island: “Make it a task” / “Make it a subtask of…”, “Open ‘note’”, “Add a thought…”, goal item (“Part of a goal” › “No goal” or a goal), “Move to…” (see its own line), “Share” › “Copy link”, “Copy the task”, “Add to Reminders”. :1063, task-goal.tsx:59 (corrected in review)
  - “Make it a task” (subtask out), “Make it a subtask of…” (“Find a task…”), “Add a subtask”. :1055, subtask-picker.tsx:68
  - “Move to the Bin” ⌫. :1042
- Several picked (task-pick.tsx): “Today”, “Tomorrow”, “Next week”, “Move to”, “Bin”, “Select all” ⌘A, “Clear the selection” Esc, “Group N” ⌘G, “Take out of their groups” ⇧⌘G, X picks. haligtree/task-pick.tsx:104-147
- Task page/panel: “Details”, “When”, “Priority”, “Reminder”, “Estimate”, “Waiting on…”, “Repeats”, “History”, “Task”, “Project”, description “Add a description…” (⇧↵). tasks-view.tsx:3117-3378, :4196
- “Done with it” / “Bring it back” on its page. :3200, :3243
- “Blocked by…” (a task or words), “Not blocked by it”. :3715, :3665
- Focus “Working on”, “How long” (“45 min, 1:30, until 6pm”), “Let through in this task’s focus sessions” sites, “Manage”. :3491, :3086, :3613, task-sites.tsx:47
- Task site link menu: “Open”, “Open in the reader”, “…in a new tab”, “…to the side”, “Copy link”, “Paste a new link”, “Remove link”. haligtree/task-site.tsx:117
- Task log: “How did it go?”, “Where it stands…”, “Change the words…”, “Copy the log”, “Remove the log”. haligtree/task-log.tsx:68, :147
- “What surprised you?” after finishing. tasks-view.tsx:3573
- Stuck task offers: “Keep it”, “Let it go”, “Do it today”, “Maybe”, “Make it smaller”, “Drop it”. :785-809
- Carried-over count mark; “No day yet” mark. :2755
- End of the day: “See what is next”, “Close the day”, “The rest of the day is yours.”. :2820
- “Keep what you wrote as a note”, “Open it”. :565
- “Show now” (snoozed). :198
- “Pick from Today”, “Call the accountant at 4pm”. :4253, :4268
- Late tasks: “Today”, “Tomorrow”, “Next week”, “Pick a date…”, “Spread over the next 3 days”, “Reschedule all…”, “Reschedule this day's N late”. haligtree/late-tasks.tsx:59, :119
- Today panel (sidebar): lists “Today”, “Upcoming”, “No date”, “Routines”, “Waiting”, “New”; sort “Newest”/“Oldest”/“Your order”; keys a, ;, e. haligtree/today-panel.tsx:60, :175, :243
- Today sticky on the desktop “Today”. haligtree/today-sticky.tsx:189
- Task input chips (estimate, “Hidden until”, “Get ready”, #tag), “Open”, “Not a name”. haligtree/task-input.tsx:132, :394
- Will-do read of a capture (Hal AI): “Sort this out now”, “Keep as plain text”. haligtree/will-do.tsx:179
- “Planned · done” and planned-did strip. haligtree/planned-did.tsx
- Time field (“All day”, arrows). haligtree/time-field.tsx:74
- “I have N minutes” sheet (Tasks ⋯ “I have 15 min”, or typing “i have 20” / “20 min” in ⌘K): “N tasks fit” in Matrix order; a row's right-click: “Start a focus session, LENGTH”, “Give it a length” / “Change its length” (~5 min to ~1 h, keys 1 to 5); several picked: “Mark N done”, “Copy N” (⌘C), “Clear the selection”, “Move N to the Bin”. (h/fits.tsx:21-212) (added in review)
- Task menu “Open” lines (one task): “Open over the page” (⇧⌥-click), “Open in a new tab”, “Open to the side” (⌥-click), “Open in a new window” with its “Small” chip; main window only for the first three. (lib/open-ways.ts:14, h/tasks-view.tsx:1044) (added in review)
- Task menu “Move to…” submenu, in full: “Move to project…” ⇧⌘M, “Take out of its project”, “Turn into a goal…”, “Turn back into a note” (out of Tasks, back to the Inbox), “Move to a folder…” (becomes a note in that folder), and on a project's list “A section” › “No section” or each section. Several picked: “Move N to…”, “Turn N back into notes”, “Move N to a folder…”. (h/tasks-view.tsx:1054, lib/tasks.ts:683, :690, h/tasks-view.tsx:2710) (added in review)
- Task menu “Share” submenu (one task): “Copy link”, “Copy the task”, “Add to Reminders” / “Take out of Reminders” (open one-off tasks only, not repeating). (h/tasks-view.tsx:1036, lib/reminders.ts:67) (added in review)
- Task menu “Date” › “Hide until…” (one task): “Tomorrow”, “Next week”, “Next month”, “Pick a day…”, and “Show now” while hidden; reads “Hidden until DAY”. (h/tasks-view.tsx:996, lib/tasks.ts:515, :556) (added in review)
- Task menu “Repeat” choices: “Every day”, “Every weekday”, “Every week”, “Every month”, “Every year”, the task's own rule first when it is not one of these (“Every 3 days”), “Stop repeating”; the same choices open from the repeat mark on a row. Toast “Repeats …” / “No longer repeats” with Undo. (h/tasks-view.tsx:298, :318, :326) (added in review)
- Task menu “Get ready…” presets 3, 7 and 14 days before the deadline; only when the task has a deadline. “How long it takes” presets 15, 30, 45 min, 1 h, 1 h 30, 2 h, “No length”; “Spread over days” 2 days, 3 days, “A week”. (lib/tasks.ts:492, h/tasks-view.tsx:875, :878) (added in review)
- Task menu while its focus session runs: “Pause the session” / “Resume the session”, and “The session” › “Show the session”, “Add 10 minutes to the session” (⌃⌥⌘=), “End session early, count it”, “Abandon session, don't count it”. (h/tasks-view.tsx:962, lib/abandon.ts:96) (added in review)
- Task menu “Order” island on a subtask in its task's page: “Move up”, “Move down”. (h/tasks-view.tsx:3954, :1064) (added in review)
- Task menu “Part of a goal” › “No goal”, then each goal, ticked; shown only for open tasks when a goal exists. (h/task-goal.tsx:59) (added in review)
- The same task menu also opens on: Calendar task blocks and loose tasks, the Day page's sessions and Day ahead, tomorrow's lines, Home's task rows, Everything, the matrix, “I have 15 min”, the focus stats task rows, task links in a note, and the Today sticky on the desktop (where it opens as a native menu). (h/calendar-view.tsx:954, h/day-view.tsx:212, :270, h/tomorrow-lines.tsx:261, h/home-view.tsx:857, h/everything.tsx:319, h/matrix-view.tsx:353, h/fits.tsx:141, h/focus-stats.tsx:313, h/task-link-menu.tsx:55, h/today-list.tsx) (added in review)
- Several tasks picked, right-click: the same task menu for all of them, plus “Group N” ⌘G and “Take out of their groups” ⇧⌘G on a project, “Select all” ⌘A, “Clear the selection” Esc; a row's own “Select” / “Unselect” X. (h/task-pick.tsx:136, :145) (added in review)
- Task page “Remind me before”: “None”, “5 min”, “10 min”, “15 min”, “30 min”, “1 hour”, “1 day” or “Custom” minutes; a Mac notification, held in quiet hours. Open tasks with a day only. (h/calendar-events.tsx:1341, h/tasks-view.tsx:3326) (added in review)
- Tasks bar “Fold all subtasks” / “Unfold all subtasks” (dimmed with “No task here has subtasks”), between Sort and ⋯. (h/tasks-view.tsx:2342) (added in review)

### Goals (goals-view.tsx, goal-beacon.tsx, goal-preview.tsx) [17]
- Tabs “Goals”, “Someday”, “On ice”, “Ended”. haligtree/goals-view.tsx:213
- “New goal” (several buttons): name “What are you working toward?”, “When”/“Pick the day”, “No day: someday”, “Why it matters”, “Private”. :349-451, :813
- “Find a goal”. :805
- “Stick all goals” (one sticky). :811
- “Needs you now”. :825
- Goal menu: “Open” (↵), “Put on ice” / “Take off ice”, “Unarchive”, “Open again, its day moved out…”. :599, :618, :745, :762
- “Not yet: give it seven more days” / “A week more”. :902
- Goal page “Goal”, “On screen” (“Always”, “Now and then”, “Off”), “Steps”, “The road”. :1044, :1068, :1178, :1413
- Logs: “Log to”, “Change the words…”, “Copy the log”, “Remove the log” ⌫, X picks, “Select all” ⌘A, “Copy N logs”, “Remove N logs”, “Clear the selection”. :1665-1678, :1977
- Linked line: “Open …”, “Copy the line”. :1740
- Home goals island menu: “Open the goal”, “Move up” ⌥↑, “Move down” ⌥↓, “Take off Home”, “Show only this one”, “Choose what shows here…”, “Hide goals here”. :1905
- Goal beacon on screen (“Undo”, Esc). haligtree/goal-beacon.tsx:187
- Goal preview. haligtree/goal-preview.tsx
- Task “Part of a goal” / “No longer a step on it”. haligtree/task-goal.tsx:83, :125
- Goal row menu, in full: the open lines (“Open over the page”, “Open in a new tab”, “Open to the side”, “Open in a new window”), then how it ends: “Made it” (or “Cross it off” for a someday goal), “Missed” (dated goals only), “Give it up” (kept under “Ended”), “Put on ice”; then “Make it someday”, “Show on Home” / “Take off Home”, “Make it private” / “Make it not private”, “Unarchive” (only one archived before), “Copy link”; an ended goal has “Open it again”, an iced one “Take off ice”. (h/goals-view.tsx:599, :609) (added in review)
- Goal page ⋯: the open lines, “Show its sessions on the Calendar” / “Take its sessions off the Calendar” (a calendar of the goal's own focus sessions, with Undo), “Copy link”, “Move to the Bin”. (h/goals-view.tsx:623, :630) (added in review)
- Several goals picked: “Put on ice” or “Take off ice” for all, plus the shared pick lines. (h/goals-view.tsx:744) (added in review)

### Milestones (milestones.tsx) [7]
- Mark a day: “What the day is for” (“e.g. Exam, Launch, Mum's birthday”), “When”. haligtree/milestones.tsx:103
- “Look”: “Its icon”, “Another emoji”, “Its colour”. :115
- “Linked note”: “Link a note”, “Unlink”. :141
- “Unmark”. :169
- Menu: “Open the note for …”, “Open the day's page”, “Change …”, “Unmark”. :189, :220
- “A note” type. :53
- A day's menu on the calendar: “Name this day…” / “Add another name…”, “Change NAME…” for each, an exam's “NAME: open the tag”, “Open the note for NAME”, “Open the day's page”. A milestone's own menu: “Open the tag” (exam) / “Open the note” / “Change NAME…”, “Unmark” with Undo, “Open the day's page”. (h/milestones.tsx:185, :218) (added in review)

### Habits and seasons (habits.tsx, season.tsx) [3]
- “Habits”, “Add a habit” (Esc). haligtree/habits.tsx:41, :196
- “Add a habit for this season”. :125
- Close the season (once a quarter, inside Close the week): how your goals stand, “Done with the season”, “Skip this season”. haligtree/season.tsx:77-106 (corrected 17 Dec: the playbook and its questions were cut on 15 Dec)

### Digest / Wrapped (wrap-story.tsx, wrap-*.ts, cassette.tsx, postcard.tsx, memory-postcard.tsx) [20]
- Weekly digest (“A weekly digest”), on Home “Your digest, on Home”; month “Digest” on the month page; week digest from closing the week. haligtree/wrap-story.tsx:3096, lib/powers.ts:281
- Page keys: ← → / Space / Enter next, Home / End, P, Esc. :1084
- “Previous page”, “Next page”. :1316
- “Copy page” (as a picture). :1328
- “Save page…”. :1329
- “Share…”. :1331
- “Finish”, “Close”. :1332
- “Not now” (off this corner; Home keeps it). :3063
- Pages: “Lines you will want again”, “A passage, and what you made of it”, “What you kept coming back to”, “The words you reach for”, “What it taught you”, “Where your focus went”, “Sent away”, “Planned · done”, “Who you met”, “The tag you kept reaching for”, “It keeps coming back”, “Your book”. :1827-2602
- “Share what I’m into”. :1958
- Letter page: “Write another”, “Send it” ⌘↵, “On its way”. :758
- “Keep it” / “Give it up” choices. :570
- “Keep it as the summary”. :2776
- Music in the digest (wrap-music.ts, Settings “Music in your digest”). haligtree/wrap-music.ts
- Cassette, postcard (“Dear …”) and memory postcard art pages. haligtree/cassette.tsx, postcard.tsx:73, memory-postcard.tsx:45
- Stamp, song, series, art, backdrop pages. haligtree/wrap-stamp.tsx, wrap-song.tsx, wrap-series.tsx, wrap-art.tsx, wrap-backdrop.tsx
- The other pages a digest can hold (at most a set number, chosen by what there is to say), by their names: “Not much yet”, “Title page”, “What you read” / “Where your lines came from”, “In your own words”, “What you saw” (your own pictures), “The journal” / “What your journal says”, “Your habits”, “The days you wrote” (“You wrote every day”), “How the days felt” (mood grid with the day's sky), “What you keep returning to” (“One word keeps coming back”), “When ideas came” (morning, afternoon, evening), “What went well”, “A draft summary” (“The week, as Hal AI read it”), “Sites kept off” (a receipt), “Your goals”, “In figures”, “What comes next”, “A note to future you”, “The idea you kept having” (“One idea, written N times”), “Things you still know” (“You still knew it after N days”), “Your kind of curious”. Each page has a word down its margin as a section tab. (h/wrap-story.tsx:415-425, :1695-2544) (added in review)
- “What comes next” page: “Your one thing for next week?” (“Your one goal for …” on a month or year) field with “Keep it”: a week's goes to Tasks across next week, a month's or year's becomes a goal in Goals due at its end, with a “Part of:” goal picker and Undo. (h/wrap-story.tsx:620-655) (added in review)
- Click the dim around a digest closes it; a click while a page is arriving skips its arrival. (h/wrap-story.tsx:1157, :1166) (added in review)
- Opened digests stay as tiles among what you opened lately until their window closes; the year's arrives on Home from 20 December, a month's on its last two days, a week's on its Sunday. (h/wrap-story.tsx:3079, :3097) (added in review)

### Meetings and recording (meeting-card.tsx, meeting-page.tsx, recorder-bar.tsx, recording-left.tsx, voice-note.tsx, spoken-entry.tsx) [23]
- Meeting card: “Start recording”, “Microphone”, “Sound from”. haligtree/meeting-card.tsx:271, :293, :336
- “Stop and keep the meeting”. :172
- “Mark this moment” (M or Space). :100, :210
- “Tuck it away” (Esc). :188
- “Show the recording's controls”. :122
- “Open System Settings”, “Try again” (permission). :242
- Meeting page: “Moments you noted”, “Play from here”. haligtree/meeting-page.tsx:328, :375
- “Fix this line” (Enter, Esc). :394
- Actions: “Make it a task”, “Not an action”, edit words. :463, :481
- “Decisions”, “Questions left open”, “What you may have missed”, “Dates and times said”, “Questions asked”. :510
- Speakers: “Their name”, “Same person as”. :569, :583
- Recorder bar “Getting ready…”. haligtree/recorder-bar.tsx:35
- Recording left over: “Keep”. haligtree/recording-left.tsx:80
- Voice note: “Stop and keep” ⌘↵, “Cancel” Esc. haligtree/voice-note.tsx:262
- Spoken entry tags “#tag”, “Not now”. haligtree/spoken-entry.tsx:110
- Event “Open its recording”. calendar-events.tsx:315
- Speak on the day page. day-view.tsx:357
- Meeting card “Pause” / “Go on recording” (Space). (h/meeting-card.tsx:214) (added in review)
- “Sound from” choices: “All of this Mac” or one app. (h/meeting-card.tsx:30, :337) (added in review)
- A speaker's name on a line: click, “Who is this?”: type a name or pick one of the invitation's people in one click. (h/meeting-page.tsx:374, :554) (added in review)
- Double-click a line to fix its words (the play it started is undone). (h/meeting-page.tsx:289) (added in review)
- Hal AI reads the recording again once its lines settle and lists action items, “Hal AI read this recording and found N action items”, with Undo. (h/meeting-page.tsx:246-268) (added in review)
- Action items “Show all N” / “Show fewer”. (h/meeting-page.tsx:491) (added in review)

### Focus sessions (focus-pill.tsx, focus-stats.tsx) [29]
- “Name this session” (Enter, Esc). haligtree/focus-pill.tsx:966
- “Ten more minutes” ⌃⌥⌘=. :1098
- “Keep going?” “Stop here” / “Keep going” / “Still going”. :1115
- “End early?”: “Keep going” Esc, “Don't count it”, “Count it”. :1138
- “Go again”, “Again”, “Start the next round”. :1163, :1491
- “Back to work”. :1204
- “Break for 5 minutes”. :1218
- “Not now”. :1235
- Log: “Add a thought to this session's log”, “Snap what you are holding”, “Add a screenshot”, “Keep it in the log”, “Leave it out”, “Take this out of the log”. :1256-1317
- “Open Privacy settings” (screen permission). :1333
- Finish: “Done”, “Finished it”, “Undo”, “Undo: keep going”, “I was still at it”, “Close”. :1715-1855
- Sites sent away during sessions (from the task's let-through list). task-sites.tsx:47
- Stats “Focus so far”, “Focus” (“Days”/“Weeks”). haligtree/focus-stats.tsx
- “How your focus sessions end”.
- “When you focus”. :299
- “Where your focus went”. :308
- “How long each task took”. :338
- “Sites the app kept you away from” (“Weeks”/“Months”).
- “Done so far”, “Routines and runs”.
- “How your goals ended” (made it, missed, given up).
- Pill's break button: “Break early” from halfway through, “Take a break” once time is up (its tip “Break for 5 minutes”); a break's own “End break”; rounds (“4x25”) show “Long break” on the long one and “Stop here: no more rounds for now” when a break ends. (h/focus-pill.tsx:1061, :1190, :1224, :1090) (added in review)
- Pill's stop button says what it will do: “Stop: asks whether to count it”, “Stop: every minute counts” (a practice), “Finish the session” (past its end), “Stop the timer” / “End the break” (a bare timer). (h/focus-pill.tsx:1190) (added in review)
- “The same rounds again” / “The same timer again, N min” after one ends; “Back to TASK” after a break. (h/focus-pill.tsx:1205, :1209) (added in review)
- The pill's name: click to “Name this session” / “Rename this session” (a session with no task), “Open the task”, or “Open this practice”. (h/focus-pill.tsx:974) (added in review)
- Pauses by itself when you are away from the Mac, saying “Paused: you were away”. (h/focus-pill.tsx:1093) (added in review)
- Finishing past the planned end asks “Count the time past the end?” (“In your focus time now” / “The rest of your focus time is as it was”, with Undo). (h/focus-pill.tsx:1707) (added in review)
- Finish sheet: “Next step?” (a task's session) or “Where do you pick up next time?”, and a “Close the task as well” tick (“Done will close this task” when it is finished). (h/focus-pill.tsx:1742, :1744) (added in review)
- Break lines that rotate while on a break: “Stretch a little”, “Look at something far away”, “Water, maybe?”, “Shoulders down”, “Breathe out slowly”, “Stand up, walk about”, “Unclench your jaw”, “Nothing to do for a bit”. (h/focus-pill.tsx:298) (added in review)
- Log field takes a dropped file or picture: “Drop it into the log”. (h/focus-pill.tsx:1279) (added in review)


## Least sure: where an instance may be missing (all parts)

1. Task right-click menu: built from pieces (`opening`, `moves`, `moreMoves`, `goalMenuItem`, `sessionLines`, `repeatChoices`, priority names, buckets) not all opened; its “Move to…” and “Share” submenus may hold more rows (C2).
2. Row menus reused through `useFullMenu` / `sideMenu` in Home, search, tabs, tag pages and Recent: the builders are listed, lines one place adds on top may not be (C1).
3. The note's ⋯ menu as built by the Questions page (`questions-view.tsx:475`) and the note's own window (`note-window.tsx:271`): question and goal only rows (“Answered”, “Stop asking”, “Open it again”) are under-listed in part A, though C1 7c lists them for question rows (A).
4. Display (Sort / View / Filter) choices for Tasks, Files, tag pages and Sources: only partly read (C1).
5. Settings rows built inside helper parts (book rows, Giphy, celebration picks, site blocking, the “Other apps” read log, apps that may share picked words): titles taken, inner buttons may be missing (B).
6. ⌘K lines made from data (one per place, book, deck tag, goal, list) and any conditional lines past `home.tsx:2860` or in other files (B).
7. Vim mode: taken from `vim-mode.ts:20-54`'s own header, not the 3,400-line key table; no Ex commands found (A, B).
8. Block grip menu: every row label listed, but not when each one shows (“Open its card”, “Show as image”, “Link it” may be narrow) (A).
9. Calendar's event editor (`calendar-events.tsx` 800 to 1460: reminders, colour, private) and whether Calendar has its own Year view apart from the Year page (C2).
10. Digest/Wrapped pages (cassette, postcard, stamp, song) have computed labels; their controls are not itemised. Also the PDF highlight menu's colour row and the Writing help submenu rows come from shared lists not read (C2).

Smaller ones: the menu bar's tuck lines for stickies (generated labels), the “Hide until…” day presets, sidebar heading move lines, the fixed editor toolbar (the note page turns it off at `note-powers.tsx:53`, so it may be dead code: a cut candidate), Markdown rules that come from TipTap's own packages (listed from package defaults), Kindle/Readwise/bookmarks import formats (read from the file filter only).

## Where docs/FEATURES.md is wrong or missing things

Wrong:

1. Its opening says “The app's own feature list, 110 entries”; the generated list below it (and `lib/powers.ts`) has 112. The 112 ids match `powers.ts` one for one.
2. “Promised but not built” is out of date. All six are built:
   - 62 A book from its barcode: `src/main/iphone.ts` (“From its barcode, with your iPhone…”, `fromBarcode` in `src/main/cite.ts`).
   - 67 Mood of writing on any Mac: `src/main/day-moods.ts:100` scores with the Natural Language model where Apple Intelligence is absent.
   - 68 Scanning from your iPhone: `src/main/iphone.ts` (“Take Photo”, “Scan Documents”, “Add Sketch”, “From your iPhone…” in a note's menu).
   - 69 Share › Haligtree: `native/share/ShareViewController.swift`, `build/share/HaligtreeShare.appex`. The same file also lists `share` as a wired feature card, so it contradicts itself.
   - 71 A message to future you by paper plane: `h/postcard.tsx`, the last page of the digest `h/wrap-story.tsx:677`.
   - 55's statistics line: `h/stats-view.tsx:145`, `src/main/counts.ts:50`.
3. The weather row says capture weather needs wttr.in; the code now asks api.met.no (`src/main/day-sky.ts:46`), and wttr.in appears nowhere in `src/`.
4. The quoted line “You write brighter on sunny days” is not in the code.

Missing (built, but not on its list or its “Built, but not on the list yet” table; the site's 30 hand-written basics may cover a few):

- Whole places with no card: Inbox, Home (beyond What's new), Feed, Queue beyond its card, Recent, Archive, Board view of a list, Files beyond pinch, Tags page and a tag's page beyond Study/Manage, Sources and people, Stats and writing stats, Habits, Practices page, Projects page beyond its board, the YouTube view, EPUB reader, web article reader, the All cards browser, Decks, Cards from a picture, Close the week.
- Menus with no mention: the Dock menu, the menu bar icon menu (17 rows), the app menu bar beyond a few keys, every right-click menu other than “Stick on the desktop”, “Reading queue”, task ones and the PDF ribbon.
- Sharing and export: “Share as picture…”, “Publish as a website…”, “Save attachments…”, Anki export, the other exports in B “Exports” (12), backups and restore beyond one word.
- Imports: Apple Notes, Zotero, Anki .apkg named only as “Anki cards”, docs and web articles (B “Imports”, 17).
- Mac hooks: the MCP server for other apps (`src/main/mcp-server.ts`, Settings “Other apps” read log), Look Up and define (`h/word-define.tsx`), Giphy, site blocking during focus, default app, dictation.
- Writing: citations and footnotes (`extensions/citation.tsx`, `extensions/footnotes.ts`), proofread and reword beyond “Writing help”, synced lines, columns, callouts, table looks, code colours, math, the 57 slash commands as a set (covered only by the site's basics), word count and word aim.
- Looks and sound: scenery, sound packs, themes and the theme dial, fonts, page looks (only page width is named).
- Meetings: recording is named (`calls`), but the meeting page, its items and voice notes are not.
- Several books (more than one data book), the sandbox, Start fresh, onboarding and the tour.

Where the parts' raw files are, for the reviewer: `inv-A.md`, `inv-B.md`, `part-C1.md`, `part-C2.md` in this same scratchpad folder; this file is all four joined with their headings pushed down one level.
