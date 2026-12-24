// Run with: node --test test/kept-things.test.ts
// Kept things (19 Dec): a reader's book with gems made every way (from the Inbox and edited since, from Writing, lifted
// out of a note, kept from a PDF, asked as a card, in a gem folder and a Gems group, binned), questions with clues
// from notes and typed in, and links, reviews, hints, the Feed's days and tasks pointing at all of them, opens after
// the update with every gem a marked note, every question a question note, nothing lost and every link landing both ways.
// KEPT_SEED=<a copy of the sandbox's haligtree.db> also moves that book, on a copy of it, and checks its counts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keptThings, keptThingsStart, keptTriggers, KEPT_THINGS_VERSION, KEPT_COLUMNS, plainOf, stopGem, unstopGem } from '../src/main/kept-things.ts'
import { versionTriggers } from '../src/main/version-rule.ts'
import { mentionsIn } from '../src/main/links-in.ts'

// The two note tables as a book made before the move has them (every column the app adds).
const CAPTURES = `id text primary key, number integer, title text not null default '', kind text not null, status text not null default 'open',
  body text, captured_at text not null, source text not null default '', named integer not null default 0, imported_at text, edited_at text,
  private integer not null default 0, pinned_at text, remind_at text, attribution text, medium text, exited_at text, session_id text,
  first_used_at text, surfaced_at text, device text, original_body text, elapsed_ms integer, weather text, surfacing_weight real not null default 1,
  origin_id text, plain_tags text, kind_was text, tidied_at text, back_at text, passed_at text, archived_at text, archived_was text, fields text,
  aliases text, binned_was text, snoozed_until text, window_title text, page_url text, folder_id text, picked_text text, group_id text, group_order real,
  source_at text, revisions integer not null default 0, starred_at text, last_visited_at text, origins text, written_from text`
const NUGGETS = `id text primary key, capture_id text, kind text not null, body text, created_at text not null, last_visited_at text,
  surfacing_weight real not null default 1, source text not null default '', tier text not null default 'nugget', title text not null default '', prompt text,
  private integer not null default 0, pinned_at text, state text, due_at text, suspended integer not null default 0, origins text, updated_at text, remind_at text,
  attribution text, context text, mode text not null default 'encounter', superseded_by text, revisions integer not null default 0,
  edited_since_review integer not null default 0, why text, closed_at text, closed_how text, answer text, goal_at text, goal_from text, goal_beacon text,
  goal_color text, kind_was text, archived_at text, archived_was text, fields text, group_id text, group_order real, aliases text, question_pinned_at text,
  line_of text, starred_at text, binned_at text, binned_was text, medium text, passage text, unsorted integer not null default 0, deck text,
  held integer not null default 0, folder_id text, source_at text, written_from text, kept_why text, kept_at text, page_url text, page_name text`

const OLD = '2026-11-01T09:00:00.000Z'
const doc = (...lines: string[]): string => JSON.stringify({ type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })
const link = (id: string, label = 'x'): string => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id, label } }] }] })

/** A reader's book as they have it before the update. */
function book(): DatabaseSync {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (${CAPTURES}); create table nuggets (${NUGGETS});
    create table settings (key text primary key, value text not null);
    create table versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null);
    create table day_pages (day text primary key, body text, reviewed integer not null default 0, updated_at text not null);
    create table period_pages (period text primary key, fields text, body text, updated_at text not null);
    create table tasks (id text primary key, title text, notes text, origin_capture_id text);
    create table task_links (task_id text not null, item_id text not null, primary key (task_id, item_id));
    create table future_notes (id text primary key, body text not null, written_at text not null, arrives_on text not null, opened_at text);
    create table glosses (id text primary key, item_id text not null, body text not null, author text not null default 'user', created_at text not null, source_id text, doc text);
    create table review_log (item_id text not null, grade integer not null, reviewed_at text not null, ms integer, first integer not null default 0, hints integer not null default 0);
    create table hint_events (nugget_id text not null, shown_at text not null, reaction text, dwell_ms integer);
    create table pdf_highlights (id text primary key, src text not null, page integer not null, quote text not null, start integer not null, end integer not null, gem_id text, created_at text not null);
    create table note_opens (id text primary key, type text not null, at text not null);
    create table feed_reacts (day text not null, key text not null, reaction text not null, was text, primary key (day, key));
    create table feed_days (day text primary key, keys text not null);
    create table feed_insights (id text primary key, sources text not null, gem_id text);
    create table note_order (list text not null, id text not null, position real not null, primary key (list, id));
    create table note_groups (id text primary key, list text not null, name text not null, icon text, color text, folded integer not null default 0,
      created_at text not null, parent_id text, folder integer not null default 1, side text);
    create table fresh_away (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id));`)
  versionTriggers(db)
  db.exec(`insert into note_groups (id, list, name, created_at, folder, side) values ('fw', 'folders', 'Essays', '${OLD}', 1, 'writing'),
    ('fg', 'folders', 'Lines from books', '${OLD}', 1, 'gems'), ('fg2', 'folders', 'Space', '${OLD}', 1, 'gems'), ('gg', 'nugget', 'Favourites', '${OLD}', 0, null)`)
  db.exec(`update note_groups set parent_id = 'fg' where id = 'fg2'`)
  const capture = db.prepare('insert into captures (id, number, kind, status, body, captured_at, folder_id, exited_at, attribution) values (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  //           id              number kind     status      body                                     made  folder exited attribution
  capture.run('c-inbox-quote', 1, 'quote', 'promoted', doc('Stay hungry', 'stay foolish'), OLD, null, OLD, null)
  capture.run('c-writing', 2, 'note', 'filed', doc('On memory', 'Memory is a garden.'), OLD, 'fw', OLD, null)
  capture.run('c-long', 3, 'note', 'filed', doc('A long essay', 'First part. The line worth keeping. Last part.'), OLD, null, OLD, null)
  capture.run('c-word', 4, 'word', 'promoted', doc('Petrichor'), OLD, null, OLD, null)
  capture.run('c-clue', 5, 'note', 'promoted', doc('Rain smells of soil'), OLD, null, OLD, null)
  capture.run('c-asked', 6, 'note', 'promoted', doc('Why does rain smell?'), OLD, null, OLD, null)
  capture.run('c-links', 7, 'note', 'filed', JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'noteLink', attrs: { id: 'nugget:g-inbox', label: 'Stay hungry' } }, { type: 'noteLink', attrs: { id: 'question:q1', label: 'Why?' } },
    { type: 'noteLink', attrs: { id: 'nugget:g-alone', label: 'Alone' } }, { type: 'noteLink', attrs: { id: 'card:k1', label: 'A card' } }] }] }), OLD, null, OLD, null)
  // A term with its meaning in the "Meaning or answer" property, where a kind's facts live.
  capture.run('c-term', 8, 'word', 'filed', doc('Cove'), OLD, null, OLD, null)
  db.exec(`update captures set fields = '{"definition":"A small sheltered bay.","language":"en"}' where id = 'c-term'`)
  // A link kept before its address was a property: its card in its words, with a line of the reader's own under it.
  capture.run('c-link', 9, 'link', 'filed', JSON.stringify({ type: 'doc', content: [
    { type: 'bookmark', attrs: { href: 'https://example.org/tides', title: 'How tides work', description: 'The moon, mostly.', image: '', icon: '', site: 'example.org' } },
    { type: 'paragraph', content: [{ type: 'text', text: 'Read before the trip.' }] }] }), OLD, null, OLD, null)
  const gem = db.prepare(`insert into nuggets (id, tier, capture_id, kind, title, body, created_at, updated_at, prompt, state, due_at, passage, folder_id,
    group_id, binned_at, attribution, medium, private, mode) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  //       id          tier        capture          kind     title             body                                              made                        edited prompt                     state due   passage folder group binned attribution medium private mode
  // Kept from the Inbox, then its words edited in Gems: the gem's words win.
  gem.run('g-inbox', 'nugget', 'c-inbox-quote', 'quote', 'Stay hungry', doc('Stay hungry', 'stay foolish, always'), '2026-11-02T00:00:00.000Z', OLD, null, null, null, null, 'fg', null, null, 'Steve Jobs', 'speech', 0, 'encounter')
  // Remembered from Writing, words as they were.
  gem.run('g-writing', 'nugget', 'c-writing', 'note', 'On memory', doc('On memory', 'Memory is a garden.'), '2026-11-03T00:00:00.000Z', OLD, null, null, null, null, null, 'gg', null, null, null, 1, 'pushed')
  // A line lifted out of a long note.
  gem.run('g-lifted', 'nugget', 'c-long', 'note', 'The line worth keeping', JSON.stringify('The line worth keeping.'), '2026-11-04T00:00:00.000Z', OLD, null, null, null, 'p-12', null, null, null, null, null, 0, 'encounter')
  // A term kept with its meaning, asked as a card, with its reviews.
  gem.run('g-word', 'nugget', 'c-word', 'word', 'Petrichor', doc('Petrichor', 'The smell of rain on dry earth.'), '2026-11-05T00:00:00.000Z', OLD, 'What does “Petrichor” mean?', '{"s":1}', '2026-12-30T00:00:00.000Z', null, 'fg2', null, null, null, null, 0, 'pushed')
  // Kept from a PDF's highlight.
  gem.run('g-pdf', 'nugget', null, 'quote', 'Call me Ishmael', JSON.stringify('Call me Ishmael.'), '2026-11-06T00:00:00.000Z', OLD, null, null, null, null, null, null, null, 'Melville', null, 0, 'encounter')
  // Made in Gems by itself and named by the reader, and one in the Bin.
  gem.run('g-alone', 'nugget', null, 'note', 'Solitude', doc('A thought on its own'), '2026-11-07T00:00:00.000Z', OLD, null, null, null, null, null, null, null, null, null, 0, 'encounter')
  gem.run('g-binned', 'nugget', null, 'note', 'Gone', doc('Gone'), '2026-11-08T00:00:00.000Z', OLD, null, null, null, null, null, null, '2026-11-20T00:00:00.000Z', null, null, 0, 'encounter')
  // A question from an Inbox note, with a clue from a note and one typed in, answered.
  db.prepare(`insert into nuggets (id, tier, capture_id, kind, title, body, created_at, updated_at, closed_at, closed_how, answer) values
    ('q1', 'question', 'c-asked', 'note', 'Why does rain smell?', 'null', '2026-11-09T00:00:00.000Z', '${OLD}', '2026-11-30T00:00:00.000Z', 'answered', 'Petrichor')`).run()
  // A goal and a card stay as they are.
  db.exec(`insert into nuggets (id, tier, kind, title, body, created_at, goal_at) values ('goal1', 'goal', 'note', 'Read Moby-Dick', 'null', '${OLD}', '2027-01-01');
    insert into nuggets (id, tier, kind, title, body, prompt, created_at, origins) values ('k1', 'card', 'note', 'A card', '"An answer"', 'A question', '${OLD}', '["g-inbox"]')`)
  db.exec(`insert into glosses (id, item_id, body, created_at, source_id) values ('cl1', 'q1', 'Why does rain smell?', '2026-11-09T00:00:00.000Z', 'c-asked'),
      ('cl2', 'q1', 'Rain smells of soil', '2026-11-10T00:00:00.000Z', 'c-clue');
    insert into glosses (id, item_id, body, created_at, doc) values ('cl3', 'q1', 'Ask a chemist', '2026-11-11T00:00:00.000Z', '${doc('Ask a chemist', 'about geosmin')}');
    insert into glosses (id, item_id, body, created_at) values ('th1', 'g-inbox', 'Said at Stanford', '2026-11-12T00:00:00.000Z');
    insert into review_log values ('g-word', 3, '2026-11-20T00:00:00.000Z', 4000, 1, 0), ('g-word', 2, '2026-11-25T00:00:00.000Z', 3000, 0, 0), ('k1', 3, '${OLD}', 1000, 1, 0);
    insert into hint_events values ('g-inbox', '2026-11-21T00:00:00.000Z', 'up', 5000), ('g-alone', '2026-11-22T00:00:00.000Z', null, 1000), ('q1', '2026-11-23T00:00:00.000Z', null, null);
    insert into pdf_highlights values ('h1', '/books/moby.pdf', 1, 'Call me Ishmael.', 0, 16, 'g-pdf', '${OLD}'), ('h2', '/books/moby.pdf', 2, 'Never kept', 0, 10, null, '${OLD}');
    insert into tasks values ('t1', 'Look up geosmin', '${link('question:q1')}', 'g-inbox');
    insert into task_links values ('t1', 'g-inbox'), ('t1', 'q1');
    insert into day_pages values ('2026-11-01', '[[@nugget:g-writing|On memory]]', 0, '${OLD}');
    insert into versions (item_id, body, saved_at) values ('g-inbox', '${doc('Stay hungry')}', '${OLD}');
    insert into note_opens values ('g-inbox', 'nugget', '${OLD}'), ('c-inbox-quote', 'capture', '2026-11-30T00:00:00.000Z'), ('q1', 'question', '${OLD}'), ('goal1', 'goal', '${OLD}');
    insert into feed_reacts values ('2026-11-21', 'nugget:g-inbox', 'like', null), ('2026-11-21', 'nugget:goal1', 'like', null);
    insert into feed_days values ('2026-11-21', '${JSON.stringify(['nugget:g-inbox', 'capture:c-long', 'question:q1', 'nugget:goal1'])}');
    insert into feed_insights values ('i1', '${JSON.stringify([{ type: 'nugget', id: 'g-inbox', title: 'Stay hungry' }, { type: 'capture', id: 'c-long', title: 'A long essay' }])}', null);
    insert into note_order values ('nugget', 'g-alone', 1), ('nugget', 'g:gg', 2);
    insert into fresh_away values ('nugget', 'g-alone', '{}', '${OLD}', null);`)
  db.exec('pragma user_version = 8')
  return db
}

const one = <T>(db: DatabaseSync, sql: string, ...args: (string | number)[]): T => db.prepare(sql).get(...args) as T
const all = <T>(db: DatabaseSync, sql: string, ...args: (string | number)[]): T[] => db.prepare(sql).all(...args).map((row) => ({ ...row })) as T[]
const n = (db: DatabaseSync, sql: string, ...args: (string | number)[]): number => Number(one<{ n: number }>(db, sql, ...args).n)

test("a reader's book opens after the update with every gem a marked note, every question a note with its clues linked, nothing lost", () => {
  const db = book()
  const dir = mkdtempSync(join(tmpdir(), 'kept-things-'))
  let card = 0
  try {
    const told = keptThings(db, { backupDir: dir, versionTriggers, now: () => '2026-12-19T22:00:00.000Z', newId: () => `card-${++card}` })
    assert.equal(told.moved, true, told.moved ? '' : told.why)
    if (!told.moved) return

    // A term's meaning stays its property, its words only the term; a term's gem, whose meaning was written under the
    // term, has that line moved into the property on its note, so a term's words are the person's own (the owner, 19 Dec).
    assert.equal(plainOf(one<{ body: string }>(db, "select body from captures where id = 'c-term'").body), 'Cove')
    assert.equal(one<{ fields: string }>(db, "select fields from captures where id = 'c-term'").fields, '{"definition":"A small sheltered bay.","language":"en"}')
    assert.equal(plainOf(one<{ body: string }>(db, "select body from captures where id = 'c-word'").body), 'Petrichor')
    assert.equal(JSON.parse(one<{ fields: string }>(db, "select fields from captures where id = 'c-word'").fields).definition, 'The smell of rain on dry earth.')

    // A gem titled by its own first words is named by them, so its page never says them twice; a title of its own stays.
    assert.deepEqual(all(db, "select id, title, named from captures where id in ('g-alone', 'g-lifted', 'g-pdf') order by id"),
      [{ id: 'g-alone', title: 'Solitude', named: 1 }, { id: 'g-lifted', title: '', named: 0 }, { id: 'g-pdf', title: '', named: 0 }])

    // A link's address, name and card are its properties now, its words only the reader's own, and its site where it is from.
    const link = one<{ body: string; fields: string; medium: string | null }>(db, "select body, fields, medium from captures where id = 'c-link'")
    assert.equal(plainOf(link.body), 'Read before the trip.')
    assert.deepEqual(JSON.parse(link.fields), { url: 'https://example.org/tides', title: 'How tides work', _card: { description: 'The moon, mostly.' } })
    assert.equal(link.medium, 'example.org')

    // Counts: 9 notes + 4 gems made notes (3 more folded into the notes they were kept from) + the question + Passages' own note = 15;
    // 10 rows of nuggets - 8 moved + 1 card for the asked term = 3; reviews and hints all kept.
    assert.equal(n(db, 'select count(*) as n from captures'), 15)
    assert.deepEqual(all<{ id: string }>(db, 'select id from nuggets order by id').map((row) => row.id), ['card-1', 'goal1', 'k1'])
    assert.equal(n(db, 'select count(*) as n from review_log'), 3)
    assert.equal(n(db, 'select count(*) as n from hint_events'), 3)
    // The start's line adds up: folded, passages, questions and notes of their own (gems with no note to fold into) are
    // every note the move touched (the owner's book read 682 against 602 + 50 + 28 = 680, 19 Dec).
    assert.deepEqual([told.done.merged, told.done.passages, told.done.questions, told.done.own], [3, 2, 1, 2])
    assert.equal(told.done.merged + told.done.passages + told.done.questions + told.done.own, new Set(Object.values(told.done.moved)).size)

    type Note = Record<string, string | number | null>
    const note = (id: string): Note => one<Note>(db, 'select * from captures where id = ?', id)
    // Kept from the Inbox and edited: one note, in Writing, marked, the gem's words; the Inbox wording in its history.
    assert.equal(told.done.moved['g-inbox'], 'c-inbox-quote')
    const quote = note('c-inbox-quote')
    assert.deepEqual([quote.status, quote.remembered_at, quote.attribution, quote.medium, quote.gem_group_id, quote.exited_at],
      ['filed', '2026-11-02T00:00:00.000Z', 'Steve Jobs', 'speech', 'fg', OLD])
    assert.equal(plainOf(quote.body as string), 'Stay hungry\nstay foolish, always')
    assert.deepEqual(all<{ body: string }>(db, "select body from versions where item_id = 'c-inbox-quote' order by id").map((row) => plainOf(row.body)),
      ['Stay hungry', 'Stay hungry\nstay foolish'], "the gem's own history and the Inbox's older wording are both the note's history")
    // Remembered from Writing: stays in its folder, private as the gem was, in the Gems group it was in, asked when it comes back.
    const writing = note('c-writing')
    assert.deepEqual([writing.status, writing.folder_id, writing.private, writing.gem_group_id, writing.mode], ['filed', 'fw', 1, 'gg', 'pushed'])
    assert.equal(n(db, "select count(*) as n from versions where item_id = 'c-writing'"), 0, 'words that did not change keep no extra version')

    // Lifted out of a note and kept from a PDF: passages, in the Passages folder, each pointing at where it came from.
    const folder = JSON.parse(one<{ value: string }>(db, "select value from settings where key = 'passagesFolder'").value) as string
    assert.deepEqual({ ...one(db, 'select name, list, folder, side from note_groups where id = ?', folder) }, { name: 'Passages', list: 'folders', folder: 1, side: 'writing' })
    const lifted = note('g-lifted')
    assert.deepEqual([lifted.kind, lifted.kind_was, lifted.origin_id, lifted.passage, lifted.folder_id, lifted.status, !!lifted.remembered_at],
      ['passage', 'note', 'c-long', 'p-12', folder, 'filed', true])
    assert.equal(note('c-long').body, doc('A long essay', 'First part. The line worth keeping. Last part.'), 'the note it was lifted from keeps its words')
    const pdf = note('g-pdf')
    // A quote kept from a PDF stays a quote, in Passages (kind is the only difference).
    assert.deepEqual([pdf.kind, pdf.kind_was, pdf.folder_id, pdf.attribution], ['quote', null, folder, 'Melville'])
    assert.equal(one<{ gem_id: string }>(db, "select gem_id from pdf_highlights where id = 'h1'").gem_id, 'g-pdf', "the PDF's highlight still points at its quote")
    assert.equal(n(db, 'select count(*) as n from captures where folder_id = ? and kind = ?', folder, 'note'), 1, 'the folder holds a note saying what it is')

    // The asked term: one note marked, its card on it with both reviews, still due when it was.
    assert.equal(told.done.moved['g-word'], 'c-word')
    assert.deepEqual([note('c-word').kind, note('c-word').status, note('c-word').gem_group_id], ['word', 'filed', 'fg2'])
    const asked = one<Note>(db, "select * from nuggets where id = 'card-1'")
    assert.deepEqual([asked.tier, asked.capture_id, asked.prompt, asked.state, asked.due_at, asked.origins],
      ['card', 'c-word', 'What does “Petrichor” mean?', '{"s":1}', '2026-12-30T00:00:00.000Z', '["c-word"]'])
    assert.equal(n(db, "select count(*) as n from review_log where item_id = 'card-1'"), 2)
    assert.equal(asked.body, '"The smell of rain on dry earth."', "a term's card answers with its meaning, its property")

    // Made in Gems, and binned: notes of their own, marked; the binned one in the Bin.
    assert.deepEqual([note('g-alone').status, !!note('g-alone').remembered_at, note('g-alone').folder_id], ['filed', true, null])
    assert.deepEqual([note('g-binned').status, note('g-binned').exited_at, !!note('g-binned').remembered_at], ['discarded', '2026-11-20T00:00:00.000Z', true])
    assert.equal(JSON.parse(String(note('g-binned').binned_was)).status, 'filed', 'the Bin brings it back kept in Writing (before-bin.ts)')
    assert.equal(n(db, 'select count(*) as n from captures where remembered_at is not null'), 7, 'seven gems, seven marked notes')

    // The question: a note held in Questions, answered, its clues links to the notes themselves, the typed clue its own lines.
    const question = note('q1')
    assert.deepEqual([question.kind, question.status, question.folder_id, question.remembered_at, question.closed_how, question.answer, question.origin_id],
      ['question', 'asked', null, null, 'answered', 'Petrichor', 'c-asked'])
    assert.equal(plainOf(question.body as string).split('\n')[0], 'Why does rain smell?')
    assert.deepEqual([...mentionsIn(question.body as string).keys()], ['c-asked', 'c-clue'])
    assert.match(plainOf(question.body as string), /Ask a chemist\nabout geosmin/)
    assert.equal(n(db, "select count(*) as n from glosses where item_id = 'q1'"), 0, 'its clues are in its words now, not kept twice')
    assert.deepEqual([note('c-clue').status, note('c-asked').status], ['filed', 'filed'], 'a clue note is a note in Writing, linked from the question')

    // Links both ways: every link to a gem or a question lands on its note, and the note's own links still say where they go.
    const links = [...mentionsIn(note('c-links').body as string).keys()]
    assert.deepEqual(links, ['c-inbox-quote', 'q1', 'g-alone', 'card:k1'])
    for (const id of links.filter((one) => !one.includes(':'))) assert.ok(note(id), `${id} is a note`)
    assert.equal(one<{ body: string }>(db, "select body from day_pages where day = '2026-11-01'").body, '[[@c-writing|On memory]]')
    assert.deepEqual([...mentionsIn(one<{ notes: string }>(db, "select notes from tasks where id = 't1'").notes).keys()], ['q1'])
    for (const [table, column] of [['captures', 'body'], ['nuggets', 'body'], ['versions', 'body'], ['day_pages', 'body'], ['tasks', 'notes']])
      assert.equal(n(db, `select count(*) as n from ${table} where instr(${column}, 'nugget:') + instr(${column}, 'question:') > 0`), 0, `${table}.${column}`)

    // Everything keyed by a folded gem follows it to its note: thoughts, hints, tasks, the Feed, what was opened.
    assert.deepEqual(all(db, "select item_id, body from glosses where id = 'th1'"), [{ item_id: 'c-inbox-quote', body: 'Said at Stanford' }])
    assert.deepEqual(all<{ nugget_id: string }>(db, 'select nugget_id from hint_events order by shown_at').map((row) => row.nugget_id), ['c-inbox-quote', 'g-alone', 'q1'])
    assert.deepEqual(all(db, 'select task_id, item_id from task_links order by item_id'), [{ task_id: 't1', item_id: 'c-inbox-quote' }, { task_id: 't1', item_id: 'q1' }])
    assert.equal(one<{ origin_capture_id: string }>(db, "select origin_capture_id from tasks where id = 't1'").origin_capture_id, 'c-inbox-quote')
    assert.equal(one<{ origins: string }>(db, "select origins from nuggets where id = 'k1'").origins, '["c-inbox-quote"]', 'a card made from the gem is made from the note now')
    assert.deepEqual(all<{ key: string }>(db, 'select key from feed_reacts order by key').map((row) => row.key), ['capture:c-inbox-quote', 'nugget:goal1'])
    assert.deepEqual(JSON.parse(one<{ keys: string }>(db, 'select keys from feed_days').keys), ['capture:c-inbox-quote', 'capture:c-long', 'capture:q1', 'nugget:goal1'])
    assert.deepEqual(JSON.parse(one<{ sources: string }>(db, 'select sources from feed_insights').sources).map((one: { type: string; id: string }) => `${one.type}:${one.id}`), ['capture:c-inbox-quote', 'capture:c-long'], "an insight's sources name the notes")
    assert.deepEqual(all(db, 'select id, type, at from note_opens order by id'),
      [{ id: 'c-inbox-quote', type: 'capture', at: '2026-11-30T00:00:00.000Z' }, { id: 'goal1', type: 'goal', at: OLD }, { id: 'q1', type: 'capture', at: OLD }])
    assert.deepEqual(all(db, 'select kind, id from fresh_away'), [{ kind: 'capture', id: 'g-alone' }])

    // Gem folders are Gems' own groups, nested as they were; Writing's folder and the Gems group stay.
    assert.deepEqual(all(db, "select id, list, folder, parent_id from note_groups where id in ('fw', 'fg', 'fg2', 'gg') order by id"), [
      { id: 'fg', list: 'nugget', folder: 0, parent_id: null }, { id: 'fg2', list: 'nugget', folder: 0, parent_id: 'fg' },
      { id: 'fw', list: 'folders', folder: 1, parent_id: null }, { id: 'gg', list: 'nugget', folder: 0, parent_id: null }])

    // Counted in the file, and a copy of the book as it was made first.
    assert.equal(one<{ user_version: number }>(db, 'pragma user_version').user_version, KEPT_THINGS_VERSION)
    assert.deepEqual(readdirSync(dir), [`haligtree-before-kept-things-${new Date().toLocaleDateString('sv')}.db`])
    const before = new DatabaseSync(told.done.backup!, { readOnly: true })
    assert.equal(n(before, "select count(*) as n from nuggets where tier in ('nugget', 'question')"), 8, 'the copy is the book before the move')
    before.close()

    // The version triggers are back: editing a moved note keeps its words.
    db.prepare('update captures set body = ? where id = ?').run(doc('A new thought'), 'g-alone')
    assert.equal(n(db, "select count(*) as n from versions where item_id = 'g-alone'"), 1)
    // A second start does nothing.
    assert.deepEqual(keptThings(db, { backupDir: dir, versionTriggers }), { moved: false, why: 'already moved' })
    assert.equal(readdirSync(dir).length, 1)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a book whose gems hold something a note has no place for is left exactly as it was', () => {
  const db = book()
  db.exec("alter table nuggets add column spoken_by text; update nuggets set spoken_by = 'Ada' where id = 'g-alone'")
  const whole = (): string => JSON.stringify(['captures', 'nuggets', 'versions', 'glosses', 'review_log', 'note_groups', 'settings'].map((table) => db.prepare(`select * from ${table} order by rowid`).all()))
  const was = whole()
  const told = keptThings(db, { backupDir: null, versionTriggers })
  assert.equal(told.moved, false)
  assert.match(told.moved ? '' : told.why, /spoken_by \(1\)/)
  assert.equal(whole(), was)
  db.close()
})

// A first-time user opens the app on a new, empty book (the 19 Dec start that died with "no such column: tier"): the
// start's last step lays down the triggers that keep a note's cards with it, once the cards' columns are there, and
// the book opens. Laid where the notes' table is made, they named columns a new book did not have yet.
test('a brand-new book opens, and a note’s cards then go to the Bin with it', () => {
  // Every table and column there, nothing in it yet: the start's last step.
  const db = book()
  for (const { name } of db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[]) db.exec(`delete from ${name}`)
  db.exec('pragma user_version = 0')
  try {
    keptThingsStart(db, { backupDir: null, versionTriggers })
    const triggers = (db.prepare("select name from sqlite_master where type = 'trigger'").all() as { name: string }[]).map((one) => one.name)
    for (const name of ['note_cards_away', 'note_cards_back', 'note_card_answer']) assert.ok(triggers.includes(name), `${name} is laid down`)
    db.exec(`insert into captures (id, number, kind, status, body, captured_at) values ('first', 1, 'note', 'filed', '${doc('My first note')}', '${OLD}');
      insert into nuggets (id, tier, kind, title, body, prompt, created_at, capture_id) values ('first-card', 'card', 'note', 'x', '"y"', 'q?', '${OLD}', 'first')`)
    db.exec("update captures set status = 'discarded' where id = 'first'")
    assert.ok(one<{ archived_at: string | null }>(db, "select archived_at from nuggets where id = 'first-card'").archived_at, 'its card leaves Review with it')
  } finally {
    db.close()
  }
})

test('a book moved before lifted quotes and terms stayed so opens with each a quote or a term in Passages, once', () => {
  // A reader whose book was moved on 19 Dec: a line from a PDF, kept to remember, stored as a passage that was a quote.
  const db = book()
  for (const { name } of db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[]) db.exec(`delete from ${name}`)
  const have = new Set((db.prepare("select name from pragma_table_info('captures')").all() as { name: string }[]).map((one) => one.name))
  for (const column of KEPT_COLUMNS) if (!have.has(column.split(' ')[0])) db.exec(`alter table captures add column ${column}`)
  db.exec(`pragma user_version = ${KEPT_THINGS_VERSION};
    insert into captures (id, number, kind, kind_was, status, body, captured_at, attribution, medium, origin_id, passage, folder_id, remembered_at, mode)
      values ('q', 1, 'passage', 'quote', 'filed', '${doc('Call me Ishmael.')}', '${OLD}', 'Melville', 'Moby-Dick', 'c-book', 'p. 1', 'passages', '${OLD}', 'encounter');
    insert into captures (id, number, kind, kind_was, status, body, captured_at, origin_id, folder_id) values ('p', 2, 'passage', 'note', 'filed', '${doc('A line of mine.')}', '${OLD}', 'c-mine', 'passages');
    insert into captures (id, number, title, named, kind, status, body, captured_at, remembered_at) values ('n', 4, 'Rain on dry earth', 1, 'note', 'filed', '${doc('Rain on dry earth.', 'It has a name.')}', '${OLD}', '${OLD}');
    insert into captures (id, number, kind, kind_was, status, body, captured_at, origin_id, passage, folder_id, remembered_at, mode)
      values ('t', 3, 'passage', 'word', 'filed', '${doc('Petrichor', 'The smell of rain on dry earth.')}', '${OLD}', 'c-mine', 'Petrichor', 'passages', '${OLD}', 'encounter');
    insert into pdf_highlights (id, src, page, quote, start, end, gem_id, created_at) values ('h', 'book.pdf', 1, 'Call me Ishmael.', 0, 16, 'q', '${OLD}')`)
  try {
    keptThingsStart(db, { backupDir: null, versionTriggers })
    const quote = one<Record<string, string | null>>(db, "select * from captures where id = 'q'")
    assert.deepEqual([quote.kind, quote.kind_was, quote.attribution, quote.medium, quote.origin_id, quote.folder_id, quote.remembered_at, plainOf(quote.body)],
      ['quote', null, 'Melville', 'Moby-Dick', 'c-book', 'passages', OLD, 'Call me Ishmael.'])
    assert.equal(one<{ gem_id: string }>(db, "select gem_id from pdf_highlights where id = 'h'").gem_id, 'q', 'its mark on the PDF still opens it')
    assert.deepEqual([...Object.values(one<Record<string, string>>(db, "select kind, kind_was from captures where id = 'p'"))], ['passage', 'note'], 'a line that was no quote stays a passage')
    // The term: a term again, in Passages, its meaning in its "Meaning or answer", and, remembered, asked as a card.
    const term = one<Record<string, string | null>>(db, "select * from captures where id = 't'")
    assert.deepEqual([term.kind, term.kind_was, term.folder_id, term.origin_id, term.remembered_at, plainOf(term.body), JSON.parse(term.fields ?? '{}').definition],
      ['word', null, 'passages', 'c-mine', OLD, 'Petrichor', 'The smell of rain on dry earth.'])
    assert.equal(n(db, "select count(*) as n from nuggets where tier = 'card' and capture_id = 't'"), 1, 'its card is made')
    assert.deepEqual({ ...one(db, "select title, named from captures where id = 'n'") }, { title: '', named: 0 }, 'titled by its own first words: named by them, never said twice')
    const before = all(db, 'select * from captures order by id')
    const cardsBefore = all(db, 'select * from nuggets order by id')
    keptThingsStart(db, { backupDir: null, versionTriggers })
    assert.deepEqual(all(db, 'select * from captures order by id'), before, 'opened again, nothing changes')
    assert.deepEqual(all(db, 'select * from nuggets order by id'), cardsBefore, 'nor its cards')
  } finally {
    db.close()
  }
})

// A student who once showed a Spanish deck's card in Gems, and asks their own notes as cards: after the update the deck
// card is back on its shelf as a deck card (never a note), and a card made from a note answers with the note's words
// as they are now, unless its answer was worded by the student.
test('a deck card shown in Gems goes back to its deck, and a card made from a note follows its words', () => {
  const db = book()
  db.exec(`insert into nuggets (id, tier, kind, title, body, prompt, created_at, deck) values ('g-deck', 'nugget', 'note', 'perro', '"dog"', 'perro', '${OLD}', 'Spanish')`)
  try {
    const told = keptThings(db, { backupDir: null, versionTriggers })
    assert.equal(told.moved, true, told.moved ? '' : told.why)
    if (!told.moved) return
    assert.equal(told.done.shelved, 1)
    assert.deepEqual({ ...one(db, "select tier, deck, prompt from nuggets where id = 'g-deck'") }, { tier: 'deck', deck: 'Spanish', prompt: 'perro' })
    assert.equal(n(db, "select count(*) as n from captures where id = 'g-deck' or origins like '%g-deck%'"), 0, 'a deck card is never made a note')

    keptTriggers(db)
    db.exec(`insert into captures (id, number, kind, status, body, captured_at) values ('c-asked-twice', 99, 'note', 'filed', '${doc('Tides', 'The moon pulls the sea.')}', '${OLD}');
      insert into nuggets (id, tier, kind, title, body, prompt, created_at, capture_id) values
        ('k-live', 'card', 'note', 'Tides', '${doc('Tides', 'The moon pulls the sea.')}', 'What makes the tides?', '${OLD}', 'c-asked-twice'),
        ('k-own', 'card', 'note', 'Tides', '"Mostly the moon, a little the sun"', 'Which bodies make the tides?', '${OLD}', 'c-asked-twice')`)
    const fixed = doc('Tides', 'The moon pulls the sea, and the sun a little.')
    db.prepare("update captures set body = ? where id = 'c-asked-twice'").run(fixed)
    assert.equal(one<{ body: string }>(db, "select body from nuggets where id = 'k-live'").body, fixed, 'the card made from the note answers with its words now')
    assert.equal(one<{ body: string }>(db, "select body from nuggets where id = 'k-own'").body, '"Mostly the moon, a little the sun"', 'an answer the student worded stays theirs')
  } finally {
    db.close()
  }
})

// A whole book made before the move (KEPT_SEED: a copy of a sandbox seed laid down by a build before kept things), moved
// on a copy: every gem a marked note, every question a question note, every card and review kept. Named by hand, never
// the local seed: a seed laid down by this build is already moved and holds nothing to move.
const SEED = process.env.KEPT_SEED ?? ''
test('the sandbox book moves whole', { skip: !(SEED && existsSync(SEED)) && 'set KEPT_SEED to a book from before the move' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'kept-seed-'))
  try {
    const file = join(dir, 'haligtree.db')
    copyFileSync(SEED, file)
    const db = new DatabaseSync(file)
    const had = columns(db)
    for (const definition of KEPT_COLUMNS) if (!had.has(definition.split(' ')[0])) db.exec(`alter table captures add column ${definition}`)
    const gems = n(db, "select count(*) as n from nuggets where tier = 'nugget'")
    const questions = n(db, "select count(*) as n from nuggets where tier = 'question'")
    const asked = n(db, "select count(*) as n from nuggets where tier = 'nugget' and coalesce(prompt, '') != ''")
    const reviews = n(db, 'select count(*) as n from review_log')
    const notes = n(db, 'select count(*) as n from captures')
    const told = keptThings(db, { backupDir: null, versionTriggers })
    assert.equal(told.moved, true, told.moved ? '' : told.why)
    if (!told.moved) return
    console.log(`sandbox: ${gems} gems (${told.done.merged} folded into their notes, ${told.done.passages} passages), ${questions} questions, ${asked} cards kept, notes ${notes} → ${n(db, 'select count(*) as n from captures')}`)
    assert.equal(n(db, 'select count(*) as n from captures where remembered_at is not null'), gems)
    assert.equal(n(db, "select count(*) as n from captures where kind = 'question'"), questions)
    assert.equal(n(db, "select count(*) as n from nuggets where tier in ('nugget', 'question')"), 0)
    assert.equal(n(db, 'select count(*) as n from review_log'), reviews)
    assert.equal(Object.keys(told.done.cards).length, asked)
    db.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
const columns = (db: DatabaseSync): Set<string> => new Set((db.prepare("select name from pragma_table_info('captures')").all() as { name: string }[]).map((one) => one.name))

test('someone stops remembering a note, and takes it back: every thought stays, and the mark is the one it was', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, kind text, remembered_at text, mode text);
    create table nuggets (id text primary key, tier text, capture_id text, line_of text, state text, prompt text);
    create table glosses (id text primary key, item_id text, body text, created_at text);
    insert into captures values ('note', 'note', '2026-11-01T09:00:00Z', 'pushed'), ('term', 'word', '2026-11-02T09:00:00Z', 'encounter');
    insert into nuggets values ('asked', 'card', 'note', null, null, 'A question they wrote'), ('made', 'card', 'term', null, null, 'The card the app made');
    insert into glosses values ('thought', 'note', 'Written weeks after it was marked', '2026-12-20T09:00:00Z')`)
  const book = (): unknown => ['captures', 'nuggets', 'glosses'].map((table) => db.prepare(`select * from ${table} order by id`).all())
  const before = book()
  const [note, term] = [stopGem(db, 'note')!, stopGem(db, 'term')!]
  assert.deepEqual(db.prepare('select id from glosses').all().map((row) => row.id), ['thought'])
  assert.deepEqual(db.prepare('select id from nuggets').all().map((row) => row.id), ['asked'])
  assert.equal(stopGem(db, 'note'), null)
  unstopGem(db, 'note', note)
  unstopGem(db, 'term', term)
  assert.deepEqual(book(), before)
})
