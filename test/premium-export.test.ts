// Run with: node --test test/premium-export.test.ts
// The export is a folder of the book: folders, gems under Gems/<kind>/<their folders>/ saying so in their first lines
// (kept things, 19 Dec) and linked both ways with the note they came from, a deck, a highlight, a readme.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { layoutBook } from '../src/main/premium-export.ts'

const render = (body: unknown, nameOf: (id: string) => string | undefined, assets: string): string =>
  String(body ?? '').replace(/\[\[id:([^\]]+)\]\]/g, (_, id: string) => `[[${nameOf(id) ?? id}]]`).replaceAll('ASSET/', assets)

test('a book exports as folders, with gems, a deck, highlights and a readme', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    create table note_groups (id text, list text, name text, parent_id text, folder integer);
    create table captures (id text, title text, body text, kind text, status text, private integer, captured_at text, attribution text, medium text, fields text, folder_id text, remembered_at text, origin_id text);
    create table nuggets (id text, tier text, title text, body text, prompt text, kind text, private integer, created_at text, attribution text, capture_id text, folder_id text, deck text, fields text, binned_at text, superseded_by text);
    create table pdf_highlights (id text, src text, page integer, quote text, note text, gem_id text);
  `)
  db.prepare('insert into note_groups values (?, ?, ?, ?, ?)').run('films', 'folders', 'Films', null, 1)
  db.prepare('insert into note_groups values (?, ?, ?, ?, ?)').run('seen', 'folders', 'Seen', 'films', 1)
  const add = db.prepare('insert into captures values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  add.run('cap', 'A loose note', 'Just the words. #inline', 'note', 'open', 0, '2026-11-01', null, null, '{"_tags":["ideas"]}', null, null, null)
  // A note kept in Writing, in a folder: a page of Writing's in the export, whatever it began as.
  add.run('page', 'On colour', 'See [[id:cap]] and ASSET/pic.png', 'note', 'filed', 0, '2026-11-02', null, null, null, 'seen', null, null)
  // A line lifted out of the loose note, kept to remember: a passage. And a quote marked in a folder, and another of the same name.
  add.run('gem', 'A kept line', 'The line itself.', 'passage', 'filed', 0, '2026-11-03', null, null, null, null, '2026-11-03', 'cap')
  add.run('quote', 'Stay hungry', 'Stay hungry.', 'quote', 'filed', 0, '2026-11-05', 'Steve Jobs', null, '{"location":"p. 42","_kept":{"old":1}}', 'seen', '2026-11-05', null)
  add.run('quote2', 'Stay hungry', 'Stay hungry, again.', 'quote', 'filed', 0, '2026-11-06', null, null, null, 'seen', '2026-11-06', null)
  db.prepare('insert into nuggets values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run('card', 'card', '', 'A small room.', 'What is a cell?', 'card', 0, '2026-11-04', null, null, null, 'biology', null, null, null)
  db.prepare('insert into pdf_highlights values (?, ?, ?, ?, ?, ?)').run('h1', 'books/colour.pdf', 12, 'Colour is a sensation.', 'Mine.', 'gem')
  const { files, preview } = layoutBook(db, render)
  const page = files.get('Writing/Films/Seen/On colour.md') ?? ''
  const note = files.get('Notes/A loose note.md') ?? ''
  const gem = files.get('Gems/Passages/A kept line.md') ?? ''
  const quote = files.get('Gems/Quotes/Films/Seen/Stay hungry.md') ?? ''
  // A gem's first lines say it is one, its kind and its folder, so bringing the export back puts it in its place, marked.
  assert.match(quote, /^---\ngem: true\nkind: "quote"\nfolder: "Films\/Seen"\n/)
  // Its properties are its frontmatter too (a kind's facts live there: the owner, 19 Dec); the app's own keeping is not.
  assert.match(quote, /^---\n[\s\S]*\nlocation: "p\. 42"\n[\s\S]*---\n/)
  assert.doesNotMatch(quote, /_kept/)
  assert.ok(files.has('Gems/Quotes/Films/Seen/Stay hungry 2.md'), 'two gems of one name in one folder are two files')
  assert.ok(![...files.keys()].some((path) => path.startsWith('Writing/') && path.includes('Stay hungry')), 'a gem is written once, under Gems')
  const deck = files.get('Decks/biology.md') ?? ''
  const library = [...files.keys()].find((path) => path.startsWith('Library/'))
  assert.match(page, /See \[\[A loose note\]\]/)
  assert.match(page, /\.\.\/\.\.\/\.\.\/assets\/pic\.png/)
  assert.match(note, /## Backlinks[\s\S]*\[\[On colour\]\]/)
  // A tag kept in Properties goes in the frontmatter's tags list; one written in the words stays in them.
  assert.match(note, /^---\n[\s\S]*\ntags: \["ideas"\]\n[\s\S]*---\n/)
  assert.match(note, /Just the words\. #inline/)
  assert.doesNotMatch(page, /\ntags:/)
  assert.match(gem, /Kept from \[\[A loose note\]\]/)
  assert.match(note, /## Backlinks[\s\S]*\[\[A kept line\]\]/)
  assert.match(deck, /> \[!card\]- What is a cell\?/)
  assert.match(deck, /> A small room\./)
  assert.match(files.get(library!) ?? '', /p\. 12/)
  assert.match(files.get(library!) ?? '', /Kept as \[\[A kept line\]\]/)
  assert.match(files.get('README.md') ?? '', /1 pages, 3 gems, 1 notes, 1 decks, 1 sources/)
  assert.equal(preview.pages, 1)
  assert.equal(preview.gems, 3)
  assert.equal(preview.decks, 1)
  assert.equal(preview.sample[0].path, 'README.md')
  db.close()
})

// A reader asked a question, answered it, and kept two clues on the way: one a line typed into it, one a note from the
// Inbox given to it. The question is one file in Questions/, its own section (questions-apart.ts), saying it is a question
// and what it concluded; its own thinking, then its clues as dated lines in the order they came, the second beside a link
// to the note it came from. No clue is a file.
test('a question exports as one file: its kind and answer, its thinking, then its clues in order', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    create table captures (id text, title text, body text, kind text, status text, private integer, captured_at text, attribution text, medium text, fields text, folder_id text, remembered_at text, origin_id text, closed_how text, answer text);
    create table glosses (id text primary key, item_id text not null, body text not null, author text not null default 'user', created_at text not null, source_id text);
  `)
  const add = db.prepare('insert into captures values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  add.run('q', 'Why do cities grow?', 'My own guess: jobs first.', 'question', 'asked', 0, '2026-12-01', null, null, null, null, null, null, 'answered', 'Mostly for work.')
  add.run('src', 'A census table', 'Numbers from 1900.', 'note', 'open', 0, '2026-12-02', null, null, null, null, null, null, null, null)
  const clue = db.prepare('insert into glosses (id, item_id, body, created_at, source_id) values (?, ?, ?, ?, ?)')
  clue.run('c2', 'q', 'Numbers from 1900.', '2026-12-05T09:00:00Z', 'src')
  clue.run('c1', 'q', 'Rents rose\nwhere factories opened.', '2026-12-03T09:00:00Z', null)
  const { files } = layoutBook(db, render)
  const [path, file] = [...files].find(([, text]) => /kind: "question"/.test(text)) ?? ['', '']
  assert.ok(path.startsWith('Questions/Why do cities grow'), path)
  assert.match(file, /^---\nkind: "question"\nanswer: "Mostly for work\."\n/)
  assert.match(file, /My own guess: jobs first\.\n\n## Clues\n\n- 2026-12-03: Rents rose where factories opened\.\n- 2026-12-05: Numbers from 1900\. \(\[\[A census table\]\]\)\n/)
  assert.deepEqual([...files.keys()].filter((one) => one.startsWith('Notes/') || one.startsWith('Questions/')).length, 2, 'the question and the note, no file for a clue')
  db.close()
})
