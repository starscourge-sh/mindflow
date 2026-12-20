# Kept things: everything a note, a gem a mark

## The plan (agreed so far)
- Everything kept is a note in Writing: notes, terms, quotes, links. Folders live in Writing only.
- A gem is a note marked "remember". Gems is a view of the marks, grouped by kind and tag, never foldered. It feeds the Feed.
- A line pulled from a note, PDF or web page becomes its own note in a folder under Writing (name to pick), linked to its source. The folder is hidden until turned on in Writing's menu, drawn muted, and holds a short note saying what it is. Deleting a line there deletes its gem.
- Inbox: ↵ keeps (to Writing), ⌫ bins, P marks to remember. Tasks never come to the Inbox (quick capture's Tasks › "New" shows new ones). Links are notes, with a "To read" filter.
- How things come back depends on kind: a term is asked (a card), a quote or line is shown (the Feed). Review says where each card came from: your gems, an imported deck, made here.
- Export: notes that are not gems stay in their folders; every gem goes under Gems/<Kind>/<its own folder path>/, with `gem`, `kind` and `folder` in its top lines so a re-import puts it back.

## Edge cases found in the app (how it works today)
1. Gems are stored apart today (the nuggets table, tier "nugget"), 51 in the sample book. Each must become a marked note with nothing lost: its words, tags, folder, review history (review_log is keyed by the gem's id), Feed history, links, pictures.
2. A gem made from an Inbox note left that note "promoted", out of Writing. When both exist and the gem's words were edited, which copy becomes the note? Proposal: the gem's words win; the old note's words are kept in its version history.
3. A gem made from a passage (its `passage` column) becomes a line note; one made from a PDF highlight (pdf_highlights.gem_id) becomes a line note linked to that PDF page.
4. Name clash: the reader already calls every coloured mark a "highlight", and most are never kept. If the folder is "Highlights", is every reader highlight a note there (thousands), or only kept ones? Proposal: only kept ones; the folder is called Passages (decided).
5. Gem folders exist today ("Lines from books", "Space", "Words worth k…" in the sample). With no folders in Gems, each becomes a group in Gems, or a folder in Writing? Proposal: a group in Gems, since the notes inside may already have Writing folders.
6. Cards: cards are stored as their own rows (tier "card"/"deck"), some made from a gem; the setting "readCards = gem" turns read cards into gems. Their link must move from the gem to the note.
7. "Asked" vs "shown" already half exists: each gem has a mode ("encounter" or "pushed"). Build the per-kind pacing on it, not beside it.
8. A term marked to remember with no meaning: today a word cannot be kept without one. Proposal: P on it opens the meaning (with the dictionary offer) first.
9. Private, locked and archived notes marked as gems: the Feed and Review must still skip private and archived ones, as they do today.
10. Counting twice: Home, Wrapped, digests, the sidebar and Writing's count read notes and gems apart. A marked note must count once, and line notes not at all in Writing's count.
11. Binning a gem note bins the gem (same thing). Binning a source leaves its lines, saying "from X (in the Bin)". Deleting a line also takes its mark off the PDF or note it came from.
12. Editing or deleting the source passage: the line keeps its words; the mark in the source goes if the passage goes.
13. The lines folder is a normal folder: renamed, nested, moved out of, deleted. The app remembers it as "where lines go"; deleting it asks first ("takes 1,240 lines and their gems").
14. ⌘K must list lines in their own group, under gems, never among notes.
15. Words page (book-words.ts) becomes a "Terms" filter in Gems; its "asked / answered" state moves with it.
16. Other readers of gems: the export (premium-export.ts), Anki export (anki-export.ts), the MCP tools, the Feed, Home, tag pages, digests, the Map, Start fresh and the ghost examples. Each must read marks.
17. Goals are stored like gems and stay as they are for now. Questions move into the model (see Decided).
18. Several books: each book has its own Passages folder. "Move to another book…" on a note carries its passages (and their gems and review history) with it, so none are left pointing at a note that is gone.
19. Re-importing an export: Gems/Quotes/Philosophy/x.md goes back to Writing/Philosophy, marked. Two gems with the same name in one folder need distinct file names.
20. Scale: the move of thousands of gems runs once, in one step that can be undone, after a backup, and never on the owner's real book during tests.

## Decided with the owner (19 Dec, night)
- Remember and keep are two actions: P marks to remember (anywhere, the same way); ↵ keeps loose in Writing, "Keep in folder…" files it.
- The folder is called Passages. The reader's coloured marks stay "highlights"; a kept one becomes a passage.
- Gems groups Dia-style: by kind by default; in its options, "Your groups", where a gem is loose or in groups the person made. Today's gem folders become those groups.
- Quote, term, link and passage are notes that differ only in `kind`. A quote carries who said it and where; a link its address; a passage its source. A term's first line is the term and its body the meaning.
- A term's meaning moves from the "Meaning or answer" property into the note's body. The dictionary offer writes it there; existing meanings move; a term's card asks the first line and answers with the body.
- Questions are notes too (`kind: question`): the first line is the question, the body the thinking, open or answered a property. Clues are links to the notes and passages themselves, listed in full on the question's page, never copies. A clue typed in is a line in the body. Questions are their own section, like Tasks (the owner, 20 Dec): a question has status `asked`, so it is never in the Inbox or Writing's tree; "Make it a question" takes a note there, and turned back it goes where it was (`question_was`). Questions reads `kind = 'question'`. Clue notes stay in Writing. A question comes back as a nudge, never a graded card. Existing questions: clues from notes become links, typed clues become lines.
- An edited gem's words become the note; the old Inbox wording is kept in the note's version history.
