import type { Group } from './powers.ts'

/**
 * The small tricks: what a key held, a double-click, a drag, a paste or a typed word does that the page in front of you
 * does not say. They stand under the cards of “What Haligtree can do” (powers-view.tsx), its search finds them, and the
 * site's docs page is written from this same list (scripts/site-docs.mjs), so nothing the app can do is told nowhere
 * (the owner, 22 Dec: "i just dont want functionality and tricks undocumented").
 *
 * A trick added to the app gets its line here in the same change: test/tricks.test.ts fails on a file that answers a held
 * key, a double-click, a middle click, a pinch or a paste and is named by no trick, no power and no shortcut.
 */
export type Trick = {
  group: Group
  /** What you get, in a few words. */
  what: string
  /** The keys, the words or the move, and where. */
  how: string
  /** The files that do it, from src/. */
  from: string[]
  /** Which Macs get it (main/needs.ts), as a power's. */
  needs?: 'ai'
}

const C = 'renderer/src/components/'
const H = `${C}haligtree/`
const X = 'renderer/src/extensions/'
const L = 'renderer/src/lib/'

export const TRICKS: Trick[] = [
  // Writing
  { group: 'Writing', what: 'An emoji by its name', how: 'In a note, type : and two letters and pick one. Typed whole, as :smile:, it turns by itself.', from: [`${C}emoji/emoji-suggestion.tsx`] },
  { group: 'Writing', what: 'A link over picked words', how: 'Pick words in a note and press ⌘V with a web address copied: the words become the link. With a link to a note copied, they link to that note.', from: [`${X}block-gestures.ts`] },
  { group: 'Writing', what: 'A link that becomes a card', how: 'Paste an address on a line of its own, or type it there and press ↵: it becomes a card with the page’s name and picture. ⌘Z takes only the card back.', from: [`${X}auto-card.ts`] },
  { group: 'Writing', what: 'A DOI into a citation', how: 'Paste a DOI on a line of its own and press C, or click “Make it a citation” on the notice.', from: [`${X}citation.tsx`] },
  { group: 'Writing', what: 'Picked words into a note link', how: 'Pick words in a note, press [ and then [ again: they link to the note of that name.', from: [`${X}note-link.ts`] },
  { group: 'Writing', what: 'A link that makes its note', how: 'Type [[a new name]] and click it. If your Obsidian vault has a note of that name it is brought in; if not, the note is made, and let go of again if you leave it empty.', from: [`${X}note-link.ts`, 'main/index.ts'] },
  { group: 'Writing', what: 'A new person or note from @', how: 'In a note, type @ and a name nothing has, then pick one of the “New” lines at the foot of the list.', from: [`${X}note-link.ts`] },
  { group: 'Writing', what: 'A link to one line of a note', how: 'Type [[Note# and pick from the lines under the headings; [[Note#^ lists only the lines. “Copy link to block” on a block’s grip gives the same link.', from: [`${X}note-link.ts`, `${C}turn-into/block-menu.tsx`] },
  { group: 'Writing', what: 'One paragraph in two notes', how: 'On a block’s grip choose “Copy as synced”, then paste it in another note. A change in either shows in both.', from: [`${C}turn-into/block-menu.tsx`] },
  { group: 'Writing', what: 'Read a link without leaving', how: 'Rest the pointer on a link to a note, a person, a tag or a footnote. ⌥-click opens it beside, ⌘-click in a new tab.', from: [`${H}note-preview.tsx`] },
  { group: 'Writing', what: 'Two blocks side by side', how: 'Drag a block by its grip to the left or right side of another. Up to four stand together; drag the gap between them to change their widths. Hold ⌥ as you drag to leave the block where it was and drop a copy.', from: [`${X}columns.ts`, `${L}block-carry.tsx`, `${H}haligtree-editor.tsx`] },
  { group: 'Writing', what: 'A block into a toggle, a callout or a quote', how: 'Drag it by its grip onto a closed toggle’s own line, or under a toggle, callout or quote and right of where its words start.', from: [`${X}block-gestures.ts`, `${L}block-carry.tsx`] },
  { group: 'Writing', what: 'Pick several blocks', how: 'Drag from the empty margin over them, or click one block’s grip and ⇧-click another’s to pick everything between.', from: [`${X}picked-blocks.ts`, `${H}haligtree-editor.tsx`] },
  { group: 'Writing', what: 'Rows and columns moved by hand', how: 'Point at a table: drag the handle at a row’s or a column’s edge to move it, click it to pick it. Drag the + bar out to add many, or back to take them away.', from: [`${C}table/table-controls.tsx`] },
  { group: 'Writing', what: 'Markdown that pastes as blocks', how: 'Paste Markdown from anywhere and it becomes headings, lists and quotes; the lines between --- at its top become the note’s properties. ⇧⌘V pastes the plain words.', from: [`${H}haligtree-editor.tsx`] },
  { group: 'Writing', what: 'A spreadsheet file into cards', how: 'Drop a .csv or .tsv file on a note: each row is a card, the question first, then the answer. A pasted list split by a tab, a |, a ; or :: does the same.', from: [`${X}line-cards.ts`] },
  { group: 'Writing', what: 'A time that plays the video', how: 'Type [1:23] in a note that holds a video or a recording, then click it: it plays from there.', from: [`${X}line-cards.ts`] },
  { group: 'Writing', what: 'A page number that opens the PDF', how: 'Type (p. 12) in a note that holds a PDF. Rest on it to see the page, click it to open there.', from: [`${X}line-cards.ts`] },
  { group: 'Writing', what: 'A video that waits while you type', how: 'Type while a video file in the note plays: it pauses, and goes on two seconds after you stop. A new line starts with the time. “Pause the video while I type” in Settings turns it off.', from: [`${X}type-pause.ts`, `${H}settings-view.tsx`] },
  { group: 'Writing', what: 'What was said in a recording', how: 'Press “Transcribe” on a recording in a note; “Show with times” on its grip puts the times beside the words.', from: [`${C}attachment/attachment-view.tsx`, `${C}turn-into/block-menu.tsx`] },
  { group: 'Writing', what: 'A picture painted, or cut out', how: 'Pick a picture: its bar, and “Effects” on its grip, paint it, make it black and white, or cut its subject out. “Across the margin”, “As a museum label” and “Add to sticker shelf” are there too.', from: [`${C}image/image-menu.tsx`, `${C}turn-into/block-menu.tsx`] },
  { group: 'Writing', what: 'A picture opened large', how: 'Double-click a picture in a note. There, scroll to zoom, drag to move, and double-click a word in it to pick it.', from: [`${C}image/image-look.tsx`, `${C}image/picture-text.tsx`] },
  { group: 'Writing', what: 'A caption, without the mouse', how: 'In a caption, ↵ goes on writing below it; ⇥, Esc, or ⌫ when it is empty picks the picture.', from: [`${X}caption.ts`] },
  { group: 'Writing', what: 'A picture out into Finder', how: 'Drag a picture or a file’s card out of the window: a copy lands under its own name.', from: [`${X}drag-out.ts`] },
  { group: 'Writing', what: 'Pictures and files dropped where you want them', how: 'Drop them from Finder between two lines of a note: a line shows where they will go.', from: [`${X}image-drop.ts`] },
  { group: 'Writing', what: 'The empty picture box', how: 'With “Add an image” picked, ⌘V a picture or its address, or just type to put the box away.', from: [`${C}image/image-placeholder-view.tsx`] },
  { group: 'Writing', what: 'A picture tilted or mirrored', how: 'Pull just outside its corner to tilt it (⇧ goes 15° at a time, a double press sets it straight), pull a side through to the other side to mirror it, and pull a corner to size it. ⌥[ ⌥] ⌥H ⌥V do it from the keys. “Taped print” in its bar puts it on paper.', from: [`${C}image/picture-hands.ts`, `${C}image/picture-turned.ts`] },
  { group: 'Writing', what: 'Stickers, by hand', how: '⌥-drag a sticker to leave a copy, or drag it into the note in the other split. Hold ⇧ while turning it to catch every 15°. Esc puts it back.', from: [`${X}stickers.tsx`] },
  { group: 'Writing', what: 'A diagram from words', how: 'Type /diagram, or set a code block’s language to Mermaid. Click the drawing to edit its words, or open it in full screen and pinch to zoom.', from: [`${C}code/code-block-view.tsx`] },
  { group: 'Writing', what: 'JSON as a tree', how: 'Put JSON in a code block: click to fold it, / to find in it, ⌘C to copy a value, ⇧⌘C to copy where it sits.', from: [`${C}code/json-tree.tsx`, `${C}code/code-block-node-view.ts`] },
  { group: 'Writing', what: 'A name and a language for code', how: 'Click the corner of a code block to name its file, or to change the language it guessed.', from: [`${C}code/code-block-view.tsx`] },
  { group: 'Writing', what: 'A graph you can move and tune', how: 'In a /graph, drag to move, pinch or ⌘-scroll to zoom, double-click to go back. Any other letter, like the a in “y = ax”, gets a slider.', from: [`${C}graph/graph-view.tsx`, `${L}graph-math.ts`] },
  { group: 'Writing', what: 'A drawing, opened to edit', how: 'Double-click a drawing in a note.', from: [`${C}excalidraw/excalidraw-view.tsx`] },
  { group: 'Writing', what: 'Sums with percents, times and money', how: 'Type 15% of 80 =, 1h 30m + 45m = or Dinner: 12 * 4 =. ⇥ or → writes the answer in.', from: [`${X}calc.ts`] },
  { group: 'Writing', what: 'Back from a footnote', how: 'Click a footnote’s number to go to it, and press Esc in it to go back to its number.', from: [`${X}footnotes.ts`] },
  { group: 'Writing', what: 'A margin note by clicking', how: 'Click the empty left margin beside a line. With words picked, ⌥⌘M ties the note to those words.', from: [`${X}margin-notes.ts`] },
  { group: 'Writing', what: 'One mark turns a whole list', how: 'Type -, 1. or [ ] at the start of one item to change every item of its list. [x] makes a ticked box.', from: [`${X}obsidian-shortcuts.ts`] },
  { group: 'Writing', what: 'A formula back into words', how: 'Pick a formula in a line and press ⌥⌘9.', from: [`${X}obsidian-shortcuts.ts`] },
  { group: 'Writing', what: 'Tags on a line of their own', how: 'Type tags:: work, ideas on its own line and press ↵: the note is tagged with both.', from: [`${H}property-strip.tsx`] },
  { group: 'Writing', what: 'Tags that leave the name', how: 'Type #tag in a note’s first line and leave the line: the tag goes to the foot of the note. ⌘Z puts it back.', from: [`${X}tags-off-name.ts`, 'main/tags-off-name.ts'] },
  { group: 'Writing', what: 'A tag you nearly have', how: 'Type a new #tag that almost matches one of yours, and the notice offers “Use” with the old one.', from: [`${X}note-link.ts`] },
  { group: 'Writing', what: 'One property for every note with a tag', how: 'Click a property on a tagged note and choose “Give it to every note tagged”.', from: [`${H}property-strip.tsx`] },
  { group: 'Writing', what: 'Marks from other apps', how: 'Pasted or typed, [[_TOC_]] and {{TOC}} become the contents, an Obsidian cardlink a link card, and ^[words] a footnote. A picture’s path alone on a line becomes the picture.', from: [`${X}contents-block.ts`, `${X}card-link.ts`, `${X}footnotes.ts`, `${X}obsidian-embeds.ts`] },
  { group: 'Writing', what: 'An address left as words', how: '⌘Z straight after an address turns into a link takes only the link off.', from: [`${X}link-tidy.ts`] },
  { group: 'Writing', what: 'A day that keeps its day', how: 'Write “tomorrow” in a note and read it next week: it still points to the day it meant when you wrote it.', from: ['main/date-words.ts'] },
  { group: 'Writing', what: 'What a line became', how: 'Words you kept out of a note carry a small icon at their end: click it to open what they became. The small card at the end of a :: line opens its review card.', from: [`${X}kept.ts`, `${X}line-cards.ts`] },
  { group: 'Writing', what: 'A name changed in every link', how: 'Change a note’s first line and every link to it follows. A link with words of its own keeps them.', from: ['main/link-rename.ts'] },
  { group: 'Writing', what: 'Back where you left off', how: 'Open a long note again and it is at the same place, with the same caret and the same headings folded. One you read to its end starts at the top.', from: [`${L}note-place.ts`, `${X}heading-fold.ts`] },
  { group: 'Writing', what: 'Vim, most of it', how: 'With “Vim keys” on: w b e, gg G, f and t, ciw, di", yap, dd yy p, V, / n N *, ⌃O ⌃I, ⌃D ⌃U, zz and ⌃R. j then k typed fast leaves insert.', from: [`${X}vim-mode.ts`] },
  { group: 'Writing', what: 'Out of a code block', how: 'Esc in a code block picks the block; ⇥ then goes to its buttons.', from: [`${X}block-controls.ts`] },
  { group: 'Writing', what: 'A line above the first callout', how: 'Press ↑ on the first line of a callout at the very top of a note. ↓ on the last line, or a click below it, starts a new one at the foot.', from: [`${X}callout.ts`, `${X}line-numbers.ts`, `${L}press-under.ts`] },
  { group: 'Writing', what: 'How a note reads', how: 'A note’s “⋯”, “Writing tools”, “How it reads”: its length, long sentences, words you repeat and slips of grammar.', from: [`${H}writer-tools.tsx`] },
  { group: 'Writing', what: 'A word aim for one note', how: 'Press ⌘K in a note, choose “Set a word aim” and type 800, 2k or 800 by Friday.', from: [`${H}writer-tools.tsx`, `${C}count/word-aim.tsx`] },
  { group: 'Writing', what: 'Everything but your line, faded', how: '“Dim all but…” in Settings fades the page round the line, the sentence or the paragraph you are writing.', from: [`${H}writer-tools.tsx`, `${H}settings-view.tsx`] },
  { group: 'Writing', what: 'The Journal goes quiet as you write', how: 'After three words on a day’s page the rest of it steps back. Esc, or a click outside your words, brings it back.', from: [`${H}day-writing.tsx`] },
  { group: 'Writing', what: 'Your own picture for a cover', how: 'Point at a page’s painting, “Change cover”, “Your own picture…”. “Reposition” lets you drag it until it sits right.', from: [`${H}scenery.tsx`] },

  // Writing: boards and lists of notes
  { group: 'Writing', what: 'A tag or a day on a board’s card', how: 'End the card’s first line with #tag or @{2026-11-12}: it moves down to the foot of the card. A note from Obsidian’s Kanban plugin opens as a board by itself.', from: [`${H}board-view.tsx`] },
  { group: 'Writing', what: 'Ticked cards put away', how: 'With five or more ticked cards in a list of a board, “Archive” shows at its foot. The list’s right-click menu has it from one.', from: [`${H}board-view.tsx`] },
  { group: 'Writing', what: 'A folder that gathers a tag', how: 'Right-click a folder, “Gather a tag into”, or drag a tag from the sidebar onto the folder.', from: [`${H}side-folder-section.tsx`, `${L}folders.ts`, `${L}carry-rule.ts`] },
  { group: 'Writing', what: 'A folder’s own page', how: '⌘-click a folder in the sidebar. A plain click only folds it open or shut.', from: [`${H}side-folder-section.tsx`] },
  { group: 'Writing', what: 'Files dropped on a page', how: 'Drop files from Finder on Writing, on a folder’s page or on Files and they are added there.', from: [`${H}folder-view.tsx`, `${H}media-view.tsx`] },
  { group: 'Writing', what: 'Write from a folder', how: 'Right-click a folder, “Write from this folder”: a new page opens with the folder’s gems and highlights beside it.', from: [`${H}side-folder-section.tsx`] },
  { group: 'Writing', what: 'A note out of its folder or group', how: 'In a list, carry the row left of where it was. Rest it on a closed group for a moment and the group opens.', from: [`${H}kept-groups.tsx`] },

  // Catching
  { group: 'Catching', what: 'Who said it, from the page in front', how: 'With a web page or a video open behind quick capture, write the line. Who said it and where it is from show under your words: ⇥ takes them.', from: [`${H}box-offers.tsx`, 'renderer/src/App.tsx'] },
  { group: 'Catching', what: 'Who said it, from the sentence', how: 'In quick capture, “Words,” said Tom, Tom: “words” and Tom told me “words” all find Tom.', from: ['main/import.ts'] },
  { group: 'Catching', what: 'How it guesses the kind', how: 'A line that starts with a doing word (buy, call, fix) or holds a day is a Task. “What is entropy?” is a Term. “Name:” and five words or more is a Quote. Over twenty words is never a Task.', from: [`${L}box-tokens.ts`, 'main/import.ts'] },
  { group: 'Catching', what: 'A mixed page sorted line by line', how: 'Paste tasks with links or sayings among them into quick capture and choose “Sort this out now”. ⌥↑ and ⌥↓ change what a line is kept as.', from: ['renderer/src/App.tsx', `${H}sort-out.tsx`] },
  { group: 'Catching', what: 'Keep words from ⌘K', how: 'Type something nothing is called and press ↵ to keep it. End it with ? and “question” comes first.', from: [`${C}search.tsx`] },
  { group: 'Catching', what: 'A clue or a log on the lines below', how: 'In quick capture, put +Dune alone on the first line and your words under it. No colon is needed.', from: ['renderer/src/App.tsx'] },
  { group: 'Catching', what: 'Where a line goes, with >', how: 'In quick capture, >name makes a task when it names a project and keeps a note when it names a folder. A dash stands for a space, and the start of the name is enough.', from: [`${L}box-tokens.ts`] },
  { group: 'Catching', what: 'A lit word kept plain', how: 'Click a lit word, or press ⌫ straight after it, and it is only a word. ⌘Z lights it again. A quote’s credit is kept plain by a click only.', from: [`${L}box-tokens.ts`, 'renderer/src/App.tsx'] },
  { group: 'Catching', what: 'You kept this already', how: 'While you write in quick capture, a chip says when you have the same thing or one like it. Click it to open that note.', from: ['renderer/src/App.tsx'] },
  { group: 'Catching', what: 'A draft that waits', how: 'Leave words in quick capture for more than an hour and it opens blank, with a chip that brings them back for a day.', from: ['renderer/src/App.tsx'] },
  { group: 'Catching', what: 'Go on writing in the main window', how: '⌘O in quick capture saves your words and opens them there, the caret where it was. ⌥⌘O moves them into a small window of their own.', from: ['renderer/src/App.tsx'] },
  { group: 'Catching', what: 'Quick capture sent home', how: 'Double-click the small bar above it. Dragged near its home place, it snaps there.', from: ['renderer/src/App.tsx', 'main/index.ts'] },
  { group: 'Catching', what: 'Quick capture’s round buttons, by key', how: '⌃⇥ goes to the buttons (⇥ when it is one line), and ↵ presses one.', from: ['renderer/src/windows/box.tsx'] },
  { group: 'Catching', what: 'The side panel’s tabs', how: 'In quick capture’s side panel, drag a tab along the row to move it, or right-click it to hide or show one.', from: ['renderer/src/App.tsx'] },
  { group: 'Catching', what: 'A very long paste', how: 'More than 50,000 characters pasted into quick capture are kept in the Inbox as a note at once, with Undo.', from: [`${X}big-paste.ts`, 'renderer/src/App.tsx'] },
  { group: 'Catching', what: 'The second of the video you were at', how: 'A capture made over a YouTube video keeps the time. It needs your browser’s “Allow JavaScript from Apple Events”.', from: ['renderer/src/App.tsx', 'main/site-block.ts'] },
  { group: 'Catching', what: 'A voice note with no note open', how: 'Press ⌘K and choose “Record a voice note”. It is kept as a new capture.', from: ['renderer/src/home.tsx'] },
  { group: 'Catching', what: 'A recording’s own page', how: 'Click a line of what was said to hear it, double-click it to fix a word, or drag picked lines into a note as a quote with their times.', from: [`${H}meeting-page.tsx`] },
  { group: 'Catching', what: 'The same vault, brought in again', how: 'Import the same Obsidian or Notion folder twice and only what is new comes in. What changed there is updated here.', from: ['main/index.ts'] },
  { group: 'Catching', what: 'A newer copy of an Anki deck', how: 'Import the deck again: changed cards are updated and your progress stays. An .apkg file dropped on the window comes in too.', from: ['main/index.ts'] },
  { group: 'Catching', what: 'How a file is read', how: 'An .html file comes in as bookmarks, and a .txt file of question, tab, answer as cards.', from: ['main/index.ts', 'main/import.ts'] },
  { group: 'Catching', what: 'A note from the Terminal', how: 'Type open -n -a haligtree --args --capture "buy milk".', from: ['main/index.ts'] },

  // Reading and questions
  { group: 'Reading and questions', what: 'Flip through a book from its cover', how: 'Rest the pointer on a PDF’s cover and slide it sideways. Double-click opens the book at the page you stopped on.', from: [`${H}reading/book-card.tsx`, `${C}pdf/pdf-peek.tsx`, `${C}pdf/continue-reading.tsx`] },
  { group: 'Reading and questions', what: 'A book from Finder', how: 'Drop a PDF or an EPUB on Books to add it, or on a collection’s name to add it to that collection.', from: [`${H}reading/reading-page.tsx`] },
  { group: 'Reading and questions', what: 'Your books’ own order', how: 'Click your book’s name at the foot of the sidebar, then drag a spine along the shelf, or press ⌥← and ⌥→ on it.', from: [`${H}books.tsx`, 'renderer/src/home.tsx'] },
  { group: 'Reading and questions', what: 'Zoom into a page', how: 'Double-click a PDF’s page, pinch it, or ⌘-scroll on it. Double-click again to go back.', from: [`${C}pdf/pdf-reader.tsx`] },
  { group: 'Reading and questions', what: 'The page number is a slider', how: 'In a PDF, drag the page number sideways or scroll on it (⇧ goes by ten), or click it and type a page, or +10.', from: [`${C}pdf/scrub-field.tsx`, `${C}pdf/pdf-reader.tsx`] },
  { group: 'Reading and questions', what: 'Turn an EPUB’s pages', how: 'Swipe left or right with two fingers when it is shown page by page.', from: [`${C}pdf/epub-reader.tsx`] },
  { group: 'Reading and questions', what: 'A highlight joined, grown or cut', how: 'Highlight across an old highlight to join them. Pick words in it or past it and right-click to cut or stretch it.', from: [`${C}pdf/read-bar.tsx`, `${C}pdf/web-reader.tsx`, `${C}pdf/pdf-reader.tsx`] },
  { group: 'Reading and questions', what: 'Every highlight into one note', how: 'Open a book’s details and press “Gather into a note” beside “Highlights”.', from: [`${C}pdf/pdf-reader.tsx`, `${C}pdf/web-reader.tsx`, `${C}pdf/epub-reader.tsx`] },
  { group: 'Reading and questions', what: 'A figure cut out of a PDF', how: 'Press the scissors in the PDF’s bar and drag over the figure. Then C makes a card, ⌥C a card and a gem, K keeps it and ⌘C copies it.', from: [`${C}pdf/pdf-reader.tsx`] },
  { group: 'Reading and questions', what: 'Cards from picked words', how: 'With words picked in a book or a page, ⇧C makes a fill-in-the-blank card, ⌥C a card that is also a gem, and ⌥⇧C both.', from: [`${C}pdf/read-bar.tsx`] },
  { group: 'Reading and questions', what: 'The ribbon by hand', how: 'In a PDF, drag the ribbon onto any page, or click it to lay it on this one. Click a laid ribbon for its colour.', from: [`${C}pdf/ribbon.tsx`] },
  { group: 'Reading and questions', what: 'The strip of a book’s pages', how: 'Pinch the strip in a book’s details to look closer, and double-click it for the whole book again.', from: [`${C}pdf/book-links.tsx`] },
  { group: 'Reading and questions', what: 'A picture or a link kept from a web page', how: 'In the reader, right-click a picture for “Put in a note…” or a link for “Keep the link”.', from: [`${C}pdf/web-reader.tsx`] },
  { group: 'Reading and questions', what: 'A web address opened in the app', how: 'Paste it in ⌘K and choose “Open in the reader”. ⌥↵ opens it to the side.', from: [`${C}search.tsx`] },
  { group: 'Reading and questions', what: 'A link to the very page', how: 'With a PDF, an EPUB or a web page open, press ⌘K and choose “Copy link to this place”. Pasted in a note, it opens there again.', from: ['renderer/src/home.tsx'] },
  { group: 'Reading and questions', what: 'The source beside your note', how: '⌥-click the source line in a note’s details to open that page beside the note.', from: [`${H}captures-view.tsx`, `${H}items-view.tsx`, `${H}link-editor.tsx`] },
  { group: 'Reading and questions', what: 'First in your reading queue', how: 'Pick notes in a list, then ⌥-click “Add to queue” to put them next, not last.', from: [`${H}pick-mixed.tsx`, `${H}items-view.tsx`] },
  { group: 'Reading and questions', what: 'Another place for a word you know', how: 'Look up a word you already keep with L, then choose “Add this place”.', from: [`${C}pdf/look-up.tsx`] },
  { group: 'Reading and questions', what: 'A book by its barcode', how: 'In Sources, the menu for adding a work takes a barcode from a photo or your iPhone’s camera, and a BibTeX file.', from: [`${H}source-page.tsx`] },
  { group: 'Reading and questions', what: 'A face for a person', how: 'Drop a picture on the round photo at the top of a person’s page, or ⌘V one in the field with their name.', from: [`${H}source-page.tsx`, `${H}ui.tsx`] },
  { group: 'Reading and questions', what: 'Someone from a story', how: 'Name a person “Gandalf, in J.R.R. Tolkien” and they are offered as a character of that work, apart from real people.', from: ['main/sources.ts'] },
  { group: 'Reading and questions', what: 'Move about the Map', how: 'Pinch, or hold ⌘ and scroll, to zoom round the pointer. Two fingers move it, a dot can be pulled out of the way, and ⌥-click opens a dot beside the Map.', from: [`${H}graph-canvas.tsx`] },
  { group: 'Reading and questions', what: 'Watch the Map grow', how: 'Press “Replay” on the Map, then drag its line or use ← and → to move through time.', from: [`${H}map-view.tsx`] },

  // Remembering
  { group: 'Remembering', what: 'A card moved by hand', how: 'In Review, drag or flick the card left or right to turn it, or pull it down for “Not today”.', from: [`${H}review-view.tsx`] },
  { group: 'Remembering', what: 'What you typed before turning it', how: 'Type your answer, turn the card and grade it: your answer stays on the card with its day.', from: [`${H}review-view.tsx`] },
  { group: 'Remembering', what: 'Does this need to be a card?', how: 'Press 4 on a card you see for the first time and it asks whether to keep it as a card at all. A puts it aside.', from: [`${H}review-view.tsx`] },
  { group: 'Remembering', what: 'A picture added to an answer', how: 'With the answer showing, drop a picture on it or press ⌘V.', from: [`${H}review-view.tsx`] },
  { group: 'Remembering', what: 'Many cards at once', how: 'On a deck, “Add many at once”: paste a list or drop a .csv, .tsv or .txt file. If it splits the lines in the wrong place, change it under “Split at”.', from: [`${H}paste-cards.tsx`] },
  { group: 'Remembering', what: 'Picture cards, closer', how: 'Pinch to zoom into the picture, double-click a cover to write its answer, and press ⌘V to swap the picture.', from: [`${H}picture-cards.tsx`] },
  { group: 'Remembering', what: 'A study card from a board', how: 'Right-click a card on a board, “Make a study card”: its first line asks, the lines under it answer.', from: [`${H}board-view.tsx`] },
  { group: 'Remembering', what: 'A meaning taken as you type', how: 'In quick capture, ↵ or ⇥ at the end of a word takes the meaning offered under it. On a term you keep, ↵ takes it and Esc hides it.', from: [`${H}word-define.tsx`, `${H}property-strip.tsx`] },

  // Tasks and time
  { group: 'Tasks and time', what: 'A list pasted into tasks', how: 'Press ⌘V in “Add a task” with a list copied: each line is a task, and the lines set in under one are its subtasks. One Undo takes them all back.', from: [`${H}tasks-view.tsx`, `${H}today-panel.tsx`, `${H}tomorrow-lines.tsx`] },
  { group: 'Tasks and time', what: 'A link or a picture on a new task', how: 'Paste a web address while adding a task and it is kept as a tidy link with the page’s name. A pasted picture goes into the task’s details.', from: [`${H}tasks-view.tsx`] },
  { group: 'Tasks and time', what: 'A task renamed where it stands', how: 'Double-click its name in the list, in quick capture’s Tasks or in Today on the desktop.', from: [`${H}tasks-view.tsx`, `${H}today-list.tsx`, `${H}projects-view.tsx`] },
  { group: 'Tasks and time', what: 'Everything on your mind, sorted', how: 'Press ⌘K, choose “Brain dump to tasks”, and say or paste it all. Each thing becomes a task with the day you said.', from: ['renderer/src/home.tsx', `${H}sort-out.tsx`] },
  { group: 'Tasks and time', what: 'A task that runs until a day', how: 'Type “paint the shed till the 12th” or “until friday”: it runs from today to that day. “all week” runs to Sunday.', from: ['main/task-words.ts'] },
  { group: 'Tasks and time', what: 'More words for a day', how: '“friday week” is a week on Friday, “eow” is Friday at 17:00, “eom” the last day of the month, and “tonight 7” is 19:00.', from: ['main/task-words.ts'] },
  { group: 'Tasks and time', what: 'Words that are never a time', how: '“chapters 3 to 5”, “pages 4-12” and “3 days ago” stay words. So does a # typed before a plain sentence.', from: ['main/task-words.ts'] },
  { group: 'Tasks and time', what: 'Several days in one move', how: 'In a task’s calendar, press the first day and drag to the last, or ⇧-click the last.', from: [`${H}date-picker.tsx`] },
  { group: 'Tasks and time', what: 'The ends of a task over days', how: 'On the strip of days at the top of Today, drag an end to move its first or its last day.', from: [`${H}span-strip.tsx`] },
  { group: 'Tasks and time', what: 'Names lit in a task', how: 'Rest on the name of a person or a book you keep: “Open” goes to it, “Not a name” leaves it as words. ⌫ straight after any lit word keeps it plain.', from: [`${H}task-input.tsx`] },
  { group: 'Tasks and time', what: 'Every subtask folded at once', how: '⌥-click the arrow on a task’s subtasks, or on a project in the sidebar. Archive’s folders do the same.', from: [`${H}tasks-view.tsx`, `${H}side-projects.tsx`, `${H}archive-view.tsx`] },
  { group: 'Tasks and time', what: 'The next task by itself', how: 'Tick the task you have open beside the list and the next one opens.', from: [`${H}tasks-view.tsx`] },
  { group: 'Tasks and time', what: 'The link on a task', how: 'Click it for the browser, ⌥-click to read it to the side, and ⌘V on it to swap it for the address you copied.', from: [`${H}task-site.tsx`] },
  { group: 'Tasks and time', what: 'A project that fills itself', how: 'Right-click a project in the sidebar, “Gathers a tag…”: every open task with that tag files itself there, now and later.', from: [`${H}side-projects.tsx`, `${H}projects-view.tsx`] },
  { group: 'Tasks and time', what: 'One project into another', how: 'Right-click a project in the sidebar, “Merge into…”: its tasks, sections and projects move across, with Undo.', from: [`${H}side-projects.tsx`] },
  { group: 'Tasks and time', what: 'More on a project’s board', how: 'Drag a note from the row above onto a column, or a task out of “Done” to open it again. In a column’s line, > sends the new task to another project.', from: [`${H}project-board.tsx`] },
  { group: 'Tasks and time', what: 'Five minutes to begin', how: 'Stuck on a task? Right-click it and choose “Try it for 5 minutes”.', from: [`${H}tasks-view.tsx`] },
  { group: 'Tasks and time', what: 'A length in your own words', how: 'Anywhere a length goes: 45, 1:30, 1h30, “half an hour”, “2 pomodoros”, “until 6pm” or “no limit”.', from: [`${H}tasks-view.tsx`, 'main/length-words.ts'] },
  { group: 'Tasks and time', what: 'A timer on a task you wrote down', how: 'In quick capture, type start 25m and then the exact name of an open task: the time is kept on that task.', from: ['renderer/src/App.tsx'] },
  { group: 'Tasks and time', what: 'The session timer’s own menu', how: 'Right-click it: “Finish it and its task”, “End the break”, and where it sits: “On the strip at the edge”, “In the notch” or “Floating free”. ⌥-click “Stop” drops the session uncounted.', from: [`${H}focus-pill.tsx`, 'main/index.ts'] },
  { group: 'Tasks and time', what: 'The session timer opens and folds', how: 'Press it to open it. Press its time, press anywhere else or press Esc and it folds.', from: [`${H}focus-pill.tsx`] },
  { group: 'Tasks and time', what: 'A picture in a session’s log', how: 'Paste it into “Add a thought” on the timer, or drop a file anywhere on the timer.', from: [`${H}focus-pill.tsx`] },
  { group: 'Tasks and time', what: 'A picture in a goal’s log', how: 'On a goal’s page, paste a picture into the log or drop one on it.', from: [`${H}goals-view.tsx`] },
  { group: 'Tasks and time', what: 'A name for a session with no task', how: 'On the day’s page, click its line and choose “Name this session”.', from: [`${H}session-timeline.tsx`] },
  { group: 'Tasks and time', what: 'A website one task may open', how: 'Open a task and add the site under “Let through in its sessions”.', from: [`${H}task-sites.tsx`, 'main/site-block.ts'] },
  { group: 'Tasks and time', what: 'Websites blocked at set hours', how: 'Settings, website blocking, “Work hours”: on the days and hours you set, with no session running.', from: ['main/site-block.ts'] },
  { group: 'Tasks and time', what: 'Blocked sites, typed fast', how: 'In the field, a space or a comma adds a site. ⌫ picks the last one, then takes it off; ← and → move between them.', from: [`${H}site-block-field.tsx`] },
  { group: 'Tasks and time', what: 'A task guessed from your words', needs: 'ai', how: 'In quick capture, write four words or more with no day in them and pause: Hal AI may say it is a task. A kind you picked is left alone.', from: ['renderer/src/App.tsx', `${L}box-tokens.ts`] },

  // Days and seasons
  { group: 'Days and seasons', what: 'Pinch the Calendar', how: 'Pinch out over a week in Month to open that week, and over a day in Week to open that day. Pinch in to go back up.', from: [`${H}calendar-view.tsx`] },
  { group: 'Days and seasons', what: 'Draw an event', how: 'In Day or Week, drag down the empty hours for an event that long, or double-click an hour. In Month, drag across the days.', from: [`${H}calendar-view.tsx`, `${H}month-plan.tsx`] },
  { group: 'Days and seasons', what: 'Longer or shorter by its edge', how: 'Drag the foot of an event or a task on the Calendar. Drag either end of one that runs over days.', from: [`${H}calendar-view.tsx`, `${H}calendar-events.tsx`] },
  { group: 'Days and seasons', what: 'No hour, only the day', how: 'Drag an event or a task up to the strip above the hours and it is all day.', from: [`${H}calendar-view.tsx`, `${H}calendar-events.tsx`] },
  { group: 'Days and seasons', what: 'An event kept, or thrown away', how: 'Click away from a new event and it is kept if you typed anything. Esc throws it away, and Undo brings your words back.', from: [`${H}cal-add.tsx`] },
  { group: 'Days and seasons', what: 'Past midnight', how: 'In the Calendar’s event line, end earlier than you start: “fri 10pm-1am”.', from: ['main/event-words.ts'] },
  { group: 'Days and seasons', what: 'Pick without opening', how: '⌘-click an event or a task on the Calendar, ready for ⌘K, ⌘C or ⌫.', from: [`${H}month-plan.tsx`] },
  { group: 'Days and seasons', what: 'Change a picked task from ⌘K', how: 'Pick a task or an event on the Calendar, press ⌘K and type “30 min earlier”, “+2d”, “takes 1h30”, “copy to friday” or “stop repeating”.', from: ['main/task-words.ts'] },
  { group: 'Days and seasons', what: 'An event called off, not deleted', how: 'Right-click it: “Call it off” leaves it struck through, “Copy link” is for any note, and “Write a note about it” ties one to it.', from: [`${H}calendar-events.tsx`] },
  { group: 'Days and seasons', what: 'The Calendar’s side panel', how: 'Rest the pointer at the left edge and it slides out. Double-click its edge for its usual width, and double-click a calendar of yours to rename it.', from: [`${H}calendar-view.tsx`, `${H}calendar-events.tsx`] },
  { group: 'Days and seasons', what: 'All of a full day', how: 'In Month, rest the pointer on “+3 more”.', from: [`${H}month-plan.tsx`] },
  { group: 'Days and seasons', what: 'A calendar’s notes in a folder', how: 'Right-click a folder, “Keep a calendar’s notes here”: notes on its events go there, and the folder’s page shows the events.', from: [`${H}side-folder-section.tsx`] },
  { group: 'Days and seasons', what: 'Zoom into your year', how: 'On the Journal’s Year, pinch the line of days, then slide along it. Esc or a double-click brings the whole year back.', from: [`${H}year-zoom.ts`, `${H}milestones.tsx`] },
  { group: 'Days and seasons', what: 'More days for ⌘K', how: '“christmas eve”, “boxing day”, “halloween”, “this week” and “next week” go there, with or without “go to” in front.', from: ['main/task-words.ts'] },
  { group: 'Days and seasons', what: 'The postcard at the end of a digest', how: '⌘↵ sends it to future you.', from: [`${H}digest-postcard.tsx`] },

  // Windows and your Mac
  { group: 'Windows and your Mac', what: 'Two fingers back and forward', how: 'Swipe sideways on the trackpad. Hold still at the end and a list of where you have been opens: move up or down to pick, then lift.', from: [`${H}swipe-back.tsx`] },
  { group: 'Windows and your Mac', what: 'A mouse’s side buttons', how: 'They go back and forward too.', from: ['renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'Where this tab has been', how: 'Press and hold, or right-click, the back or forward arrow.', from: [`${H}tab-row.tsx`, 'renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'Drag anything to the page’s edge', how: 'A row, a card, a link, a tab or a sidebar page opens beside what you are reading. Let go over another side to open it there, or on a row of tabs to make it a tab.', from: [`${H}split-drop.tsx`, 'renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'Drag anything onto the sidebar', how: 'A folder, Writing, a project, Tasks, Favorites, the Queue and the Bin each take what fits them. Rest on a folded one and it opens.', from: [`${L}carry-rule.ts`, `${H}split-drop.tsx`, `${H}side-folder-section.tsx`] },
  { group: 'Windows and your Mac', what: 'A tab closed with the wheel', how: 'Middle-click it. A pinned one asks first.', from: [`${H}tab-row.tsx`, 'renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'A tab that stays', how: 'Right-click a tab: “Pin tab” keeps it small at the left, even after you quit, and “Move to a new split” gives it its own side.', from: ['renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'Tidy your tabs', needs: 'ai', how: 'Right-click a tab, “Tidy tabs”: those that belong together stand side by side, old ones close and long names are shortened. Undo takes it all back.', from: ['renderer/src/home.tsx'] },
  { group: 'Windows and your Mac', what: 'Two sides made equal', how: 'Double-click the line between them.', from: [`${H}panes.tsx`] },
  { group: 'Windows and your Mac', what: 'A link to anything', how: 'Right-click any row, “Copy link”, and paste it in a note.', from: [`${H}row-menu.tsx`] },
  { group: 'Windows and your Mac', what: 'Letters in a menu', how: 'With a right-click menu open, press the letter at a line’s right to run it. ⌃J and ⌃K, or ⌃N and ⌃P, move through every menu and ⌘K.', from: [`${H}row-menu.tsx`, `${L}menu-keys.ts`, `${C}search.tsx`] },
  { group: 'Windows and your Mac', what: 'The row under the pointer', how: 'With nothing picked, ⌫ puts the row your pointer rests on in the Bin. ⌘C on picked rows copies their names, one to a line.', from: [`${L}select-all.ts`] },
  { group: 'Windows and your Mac', what: 'What a notice is about', how: 'Click a notice’s words to open what was just made; ⌥-click opens it to the side. ⌘Z takes a notice back even while you write, if you have typed nothing since.', from: [`${H}ui.tsx`] },
  { group: 'Windows and your Mac', what: 'A shortcut found by pressing it', how: 'In Keyboard shortcuts, the button in the search box finds the keys you press. Changing one, press two in a row, or ⌫ for none.', from: [`${H}shortcut-sheet.tsx`] },
  { group: 'Windows and your Mac', what: 'The open note, shown in its list', how: '⌥⌘L goes to it, and clears a search or a filter that was hiding it, with Undo.', from: [`${H}captures-view.tsx`, `${H}items-view.tsx`] },
  { group: 'Windows and your Mac', what: 'Your sidebar, your order', how: 'Drag a page or a heading to move it. In “Customize sidebar…”, click the number beside a page to hide only its count.', from: [`${H}places.tsx`, `${L}side-sections.ts`] },
  { group: 'Windows and your Mac', what: 'Newest, further back', how: 'Press ⇧⌘Y, then − and + at its head for 1 to 30 days.', from: [`${H}recent-panel.tsx`] },
  { group: 'Windows and your Mac', what: 'Sound in one move', how: 'Click the sound button for quiet. Press and hold it, then drag up or to the right for louder.', from: [`${H}ui.tsx`] },
  { group: 'Windows and your Mac', what: 'A time any way you like', how: 'In a time field, type 9pm, 2130 or 9:30. ↑ and ↓ step a quarter of an hour, and an hour with ⇧.', from: [`${H}time-field.tsx`] },
  { group: 'Windows and your Mac', what: 'A sum in Settings', how: 'Click a number there and type +5 or 20*2.', from: [`${H}settings-view.tsx`, `${C}pdf/scrub-field.tsx`] },
  { group: 'Windows and your Mac', what: 'Write on a sticky note', how: 'Double-click its words. ⌘W takes it down, ⌥-click “Open it” opens it and takes it down, and ⌘K works from it.', from: [`${H}sticky-note.tsx`, `${H}today-list.tsx`, 'renderer/src/windows/sticky.tsx'] },
  { group: 'Windows and your Mac', what: 'Sticky notes in a column', how: 'Right-click one: “Tidy stickies down the right edge”, then “Put stickies back where they were”. “Paper colour” is there too.', from: ['main/index.ts'] },
  { group: 'Windows and your Mac', what: 'The strip at the edge of the screen', how: 'Press a ring to open or fold it: a goal or today’s tasks open out of the strip, a note comes out as paper. “Keep on screen” puts Today on the desktop as a sticky note. Right-click a ring for its menu, and press “+” for a new note.', from: [`${H}notch.tsx`, `${H}today-card.tsx`, 'main/index.ts'] },
  { group: 'Windows and your Mac', what: 'A small window that steps aside', how: 'In a note’s own window, its menu has “Steps aside”, “Auto-size” and “Keep on top”.', from: ['renderer/src/App.tsx', 'main/index.ts'] },
  { group: 'Windows and your Mac', what: 'The menu bar and the Dock', how: 'Click the menu bar icon for goals, marked days, your books and “Close the day…”. Right-click the Dock icon for quick capture, a new note and Today.', from: ['main/index.ts'] },
  { group: 'Windows and your Mac', what: 'The number on the Dock', how: 'Settings lets you choose what it counts, or none.', from: ['main/haligtree.ts', `${H}settings-view.tsx`] },
  { group: 'Windows and your Mac', what: 'Markdown and PDFs from Finder', how: 'Open With, or drop the file on the Dock icon: Markdown becomes a note and a PDF opens in the reader. Space on a Markdown file shows it in the app’s look.', from: ['main/index.ts'] },
  { group: 'Windows and your Mac', what: 'A web page from the Share menu', how: 'In Safari and most apps, Share and then Haligtree: picked words come in as a quote with their address, a page alone as a link.', from: ['main/share.ts', 'main/captures.ts'] },
  { group: 'Windows and your Mac', what: 'Private names, hidden again', how: 'Choose “Show private titles”, then put the window away: they are blurred when it comes back.', from: ['renderer/src/App.tsx', 'renderer/src/home.tsx'] }
]
