// Run with: node --test test/one-note.test.ts
// One kind of note (18 Dec): an owner's book with Writing's pages in every state, Inbox notes, versions, links in both
// forms and groups opens after the update with every page a note, nothing lost, every link still landing; and a book
// whose pages hold something a note has no place for is left exactly as it was.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KEPT_THINGS_VERSION } from '../src/main/kept-things.ts'
import { oneNote, ONE_NOTE_VERSION } from '../src/main/one-note.ts'
import { versionTriggers } from '../src/main/version-rule.ts'

// The two note tables as a book made before the move has them (every column the app adds, as an owner book holds them).
const CAPTURES = `id text primary key, number integer, title text not null default '', kind text not null, status text not null default 'open',
  body text, captured_at text not null, source text not null default '', named integer not null default 0, imported_at text, edited_at text,
  private integer not null default 0, pinned_at text, remind_at text, attribution text, medium text, exited_at text, session_id text,
  first_used_at text, surfaced_at text, device text, original_body text, elapsed_ms integer, weather text, surfacing_weight real not null default 1,
  origin_id text, plain_tags text, kind_was text, tidied_at text, back_at text, passed_at text, archived_at text, archived_was text, fields text,
  aliases text, binned_was text, snoozed_until text, window_title text, page_url text, folder_id text, picked_text text`
const NUGGETS = `id text primary key, capture_id text, kind text not null, body text, created_at text not null, last_visited_at text,
  surfacing_weight real not null default 1, source text not null default '', tier text, title text, prompt text, private integer not null default 0,
  pinned_at text, state text, due_at text, suspended integer not null default 0, origins text, updated_at text, remind_at text, attribution text,
  context text, mode text, superseded_by text, revisions integer not null default 0, edited_since_review integer not null default 0, why text,
  closed_at text, closed_how text, goal_at text, goal_from text, goal_beacon text, kind_was text, archived_at text, archived_was text, fields text,
  group_id text, group_order real, aliases text, question_pinned_at text, line_of text, starred_at text, binned_at text, binned_was text,
  medium text, passage text, goal_color text, unsorted integer not null default 0, deck text, held integer not null default 0, section_id text,
  folder_id text, source_at text, written_from text, kept_why text, kept_at text, page_url text, page_name text`

const P = { filed: 'p-filed', folder: 'p-folder', inbox: 'p-inbox', bin: 'p-bin', secret: 'p-secret', away: 'p-away', grouped: 'p-grouped' }
const link = (id: string): string => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'noteLink', attrs: { id, label: 'x' } }] }] })
const OLD = '2026-11-01T09:00:00.000Z'

/** A book as the owner has it: seven pages in every state, four Inbox notes, a gem and a card, versions, links everywhere. */
function book(): DatabaseSync {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (${CAPTURES}); create table nuggets (${NUGGETS});
    create table settings (key text primary key, value text not null);
    create table versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null);
    create table day_pages (day text primary key, body text, reviewed integer not null default 0, updated_at text not null);
    create table period_pages (period text primary key, fields text, body text, updated_at text not null);
    create table tasks (id text primary key, title text, notes text, origin_capture_id text);
    create table future_notes (id text primary key, body text not null, written_at text not null, arrives_on text not null, opened_at text);
    create table note_opens (id text primary key, type text not null, at text not null);
    create table reading_queue (id text primary key, item_type text not null, item_id text not null, position real not null, added_at text not null, done_at text);
    create table project_board_notes (project text not null, item text not null, type text not null, section text, position real not null default 0, primary key (project, item));
    create table feed_reacts (day text not null, key text not null, reaction text not null, was text, primary key (day, key));
    create table note_order (list text not null, id text not null, position real not null, primary key (list, id));
    create table note_groups (id text primary key, list text not null, name text not null, folder integer not null default 1, created_at text not null);
    create table card_tries (id text primary key, body text);
    create table fresh_away (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id));
    create table feed_days (day text primary key, keys text not null);
    create table word_days (day text not null, id text not null, kind text not null, words integer not null default 0, primary key (day, id));`)
  versionTriggers(db)
  db.exec("insert into settings values ('folderMove', '{\"at\":\"2026-11-21T20:20:30.443Z\",\"folders\":7,\"told\":true}')")
  db.exec(`insert into note_groups values ('f1', 'folders', 'Essays', 1, '${OLD}'), ('g1', 'article', 'Drafts', 0, '${OLD}')`)
  const page = db.prepare(`insert into nuggets (id, tier, kind, title, body, created_at, updated_at, source, folder_id, unsorted, binned_at, binned_was,
    private, archived_at, archived_was, group_id, group_order, fields, revisions, capture_id) values (?, 'article', 'note', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  //               id        title       body                      made                       edited  source      folder unsorted binned      binned_was     private archived  archived_was group order fields revisions capture
  page.run(P.filed, 'Filed', link(`article:${P.folder}`), '2026-10-01T00:00:00.000Z', OLD, '', null, 0, null, null, 0, null, null, null, null, '{"rating":4}', 3, 'c-open')
  page.run(P.folder, 'In a folder', `[[@article:${P.filed}|Filed]]`, '2026-10-02T00:00:00.000Z', OLD, 'Vault/a.md', 'f1', 0, null, null, 0, null, null, null, null, null, 0, null)
  page.run(P.inbox, 'Imported, unsorted', '{"type":"doc"}', '2026-10-03T00:00:00.000Z', OLD, 'Vault/b.md', null, 1, null, null, 0, null, null, null, null, null, 0, null)
  page.run(P.bin, 'Binned', '{"type":"doc"}', '2026-10-04T00:00:00.000Z', OLD, '', null, 0, OLD, '{"folder":"f1"}', 0, null, null, null, null, null, 0, null)
  page.run(P.secret, 'Private', '{"type":"doc"}', '2026-10-05T00:00:00.000Z', OLD, '', null, 0, null, null, 1, null, null, null, null, null, 0, null)
  page.run(P.away, 'Archived', '{"type":"doc"}', '2026-10-06T00:00:00.000Z', OLD, '', 'f1', 0, null, null, 0, OLD, '{"pinned":null}', null, null, null, 0, null)
  page.run(P.grouped, 'In a group', '{"type":"doc"}', '2026-10-07T00:00:00.000Z', OLD, '', null, 0, null, null, 0, null, null, 'g1', 2, null, 0, null)
  // Where a page's words came from: the notes it was made of, and the note it was written from.
  db.prepare('update nuggets set origins = ?, written_from = ? where id = ?').run('["c-open","c-gone"]', 'c-filed', P.filed)
  db.exec(`insert into nuggets (id, tier, kind, body, created_at, capture_id) values ('gem', 'nugget', 'quote', '${link(`article:${P.filed}`)}', '${OLD}', '${P.filed}'),
    ('card', 'card', 'note', '{}', '${OLD}', null)`)
  const capture = db.prepare('insert into captures (id, number, kind, status, body, original_body, captured_at, folder_id) values (?, ?, ?, ?, ?, ?, ?, ?)')
  capture.run('c-open', 40, 'note', 'open', link(`article:${P.bin}`), `[[@article:${P.filed}|Filed]]`, OLD, null)
  capture.run('c-filed', 41, 'note', 'filed', '{"text":"from a news article: read it"}', null, OLD, 'f1')
  capture.run('c-gone', 42, 'note', 'discarded', '{"type":"doc"}', null, OLD, null)
  capture.run('c-gem', 43, 'quote', 'promoted', link('gem'), null, OLD, null)
  // Versions of a page and of a note, and one of a page whose words linked to another page (a script's spaced JSON).
  db.exec(`insert into versions (item_id, body, saved_at) values ('${P.filed}', '{"type":"doc"}', '${OLD}'), ('${P.filed}', '{"attrs": {"id": "article:${P.folder}"}}', '${OLD}'),
    ('c-open', '{"type":"doc"}', '${OLD}'), ('day:2026-11-01', '${link(`article:${P.away}`)}', '${OLD}')`)
  db.exec(`insert into day_pages values ('2026-11-01', '${link(`article:${P.away}`)}', 0, '${OLD}');
    insert into period_pages values ('week:2026-W45', null, '${link(`article:${P.filed}`)}', '${OLD}');
    insert into tasks values ('t1', 'Read it', '${link(`article:${P.filed}`)}', '${P.filed}');
    insert into future_notes values ('fn', '${link(`article:${P.secret}`)}', '${OLD}', '2027-01-01', null);
    insert into note_opens values ('${P.filed}', 'article', '${OLD}'), ('c-open', 'capture', '${OLD}'), ('gem', 'nugget', '${OLD}');
    insert into reading_queue values ('q1', 'article', '${P.folder}', 1, '${OLD}', null);
    insert into project_board_notes values ('pr', '${P.filed}', 'article', null, 0);
    insert into feed_reacts values ('2026-11-01', 'article:${P.filed}', 'like', null), ('2026-11-01', 'nugget:gem', 'like', null);
    insert into note_order values ('article', '${P.filed}', 1), ('article', 'g:g1', 2), ('nugget', 'gem', 1);
    insert into fresh_away values ('nugget', '${P.away}', '{}', '${OLD}', null), ('nugget', 'gem', '{}', '${OLD}', null);
    insert into feed_days values ('2026-11-01', '${JSON.stringify([`article:${P.filed}`, 'nugget:gem', `pair:${JSON.stringify({ a: `article:${P.folder}`, b: 'capture:c-open' })}`])}');
    insert into word_days values ('2026-11-01', '${P.filed}', 'nugget', 120), ('2026-11-01', 'gem', 'nugget', 5), ('2026-11-01', 'c-open', 'capture', 30);
    insert into card_tries values ('try1', '${link(`article:${P.filed}`)}'), ('try2', '{"type":"doc"}');`)
  db.exec('pragma user_version = 7')
  return db
}

/** Every row of every table and every table and trigger's definition, for "left exactly as it was". */
const whole = (db: DatabaseSync): string => {
  const tables = (db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name").all() as { name: string }[]).map((one) => one.name)
  return JSON.stringify([db.prepare('select type, name, sql from sqlite_master order by name').all(), db.prepare('pragma user_version').get(),
    ...tables.map((name) => db.prepare(`select * from "${name}" order by rowid`).all())])
}
const one = <T>(db: DatabaseSync, sql: string, ...args: (string | number)[]): T => db.prepare(sql).get(...args) as T
const all = <T>(db: DatabaseSync, sql: string): T[] => db.prepare(sql).all().map((row) => ({ ...row })) as T[]

test("an everyday writer's book opens after the update with every page a note in its place, every link landing, nothing lost", () => {
  const db = book()
  const dir = mkdtempSync(join(tmpdir(), 'one-note-'))
  try {
    const told = oneNote(db, { backupDir: dir, versionTriggers, now: () => '2026-12-18T10:00:00.000Z' })
    assert.equal(told.moved, true, told.moved ? '' : told.why)
    if (!told.moved) return

    // Counts add up: 4 notes + 7 pages = 11; 9 gems, cards and pages - 7 = 2; versions 4 = 4.
    assert.equal(one<{ n: number }>(db, 'select count(*) as n from captures').n, 11)
    assert.deepEqual(all(db, 'select id from nuggets order by id').map((row) => (row as { id: string }).id), ['card', 'gem'])
    assert.equal(one<{ n: number }>(db, 'select count(*) as n from versions').n, 4)
    assert.equal(one<{ n: number }>(db, `select count(*) as n from versions where item_id = '${P.filed}'`).n, 2, "a page's history is still its history")

    // Each page where it was: kept in Writing or its folder, the Inbox for an unsorted import, the Bin, private, archived, grouped.
    type Note = { status: string; folder_id: string | null; number: number; named: number; title: string; private: number; archived_at: string | null; exited_at: string | null;
      binned_was: string | null; group_id: string | null; group_order: number | null; origin_id: string | null; imported_at: string | null; captured_at: string; edited_at: string;
      fields: string | null; revisions: number; origins: string | null; written_from: string | null }
    const note = (id: string): Note => one<Note>(db, 'select * from captures where id = ?', id)
    assert.deepEqual([P.filed, P.folder, P.inbox, P.bin, P.secret, P.away, P.grouped].map((id) => [note(id).status, note(id).folder_id]),
      [['filed', null], ['filed', 'f1'], ['open', null], ['discarded', null], ['filed', null], ['filed', 'f1'], ['filed', null]])
    assert.deepEqual([P.filed, P.folder, P.inbox, P.bin, P.secret, P.away, P.grouped].map((id) => note(id).number), [44, 45, 46, 47, 48, 49, 50], 'numbered after the last note, oldest first')
    assert.equal(note(P.bin).exited_at, OLD)
    assert.equal(note(P.bin).binned_was, '{"folder":"f1"}', 'put back from the Bin, it knows where it was')
    assert.equal(note(P.secret).private, 1)
    assert.equal(note(P.away).archived_at, OLD)
    assert.deepEqual([note(P.grouped).group_id, note(P.grouped).group_order], ['g1', 2])
    assert.deepEqual([note(P.filed).named, note(P.filed).title, note(P.filed).origin_id, note(P.filed).fields, note(P.filed).revisions, note(P.filed).edited_at],
      [1, 'Filed', 'c-open', '{"rating":4}', 3, OLD])
    assert.deepEqual([note(P.filed).origins, note(P.filed).written_from], ['["c-open","c-gone"]', 'c-filed'], 'a page made from notes still knows which')
    assert.deepEqual([note(P.folder).imported_at, note(P.filed).imported_at], ['2026-10-02T00:00:00.000Z', null], 'only an imported page counts as imported')
    assert.equal(note('c-filed').status, 'filed', 'Inbox notes are untouched')
    assert.equal(one<{ body: string }>(db, "select body from captures where id = 'c-filed'").body, '{"text":"from a news article: read it"}', 'words that only say "article:" stay')

    // No link to a page by "article:" is left in any words.
    for (const [table, column] of [['captures', 'body'], ['captures', 'original_body'], ['nuggets', 'body'], ['versions', 'body'], ['day_pages', 'body'],
      ['period_pages', 'body'], ['tasks', 'notes'], ['future_notes', 'body']])
      assert.equal(one<{ n: number }>(db, `select count(*) as n from ${table} where instr(${column}, '"article:') + instr(${column}, '@article:') > 0`).n, 0, `${table}.${column}`)
    assert.equal(note(P.filed) && one<{ body: string }>(db, 'select body from captures where id = ?', P.filed).body, link(P.folder))
    assert.equal(one<{ body: string }>(db, 'select body from captures where id = ?', P.folder).body, `[[@${P.filed}|Filed]]`)
    assert.equal(one<{ body: string }>(db, 'select body from versions where id = 2').body, `{"attrs": {"id": "${P.folder}"}}`)
    assert.deepEqual(all(db, 'select id from card_tries'), [{ id: 'try2' }], "a card's cached words that named a page are worked out again")

    // Where a page was named by its type, it is a note now; Writing's order and its group are Writing's; Folders keep theirs.
    assert.deepEqual(all(db, 'select type from note_opens order by id').map((row) => (row as { type: string }).type), ['capture', 'nugget', 'capture'])
    assert.equal(one<{ item_type: string }>(db, 'select item_type from reading_queue').item_type, 'capture')
    assert.equal(one<{ type: string }>(db, 'select type from project_board_notes').type, 'capture')
    assert.deepEqual(all(db, 'select key from feed_reacts order by key').map((row) => (row as { key: string }).key), [`capture:${P.filed}`, 'nugget:gem'])
    assert.deepEqual(all(db, "select list, id from note_order order by list, id"), [{ list: 'nugget', id: 'gem' }, { list: 'writing', id: 'g:g1' }, { list: 'writing', id: P.filed }])
    assert.deepEqual(all(db, 'select id, list from note_groups order by id'), [{ id: 'f1', list: 'folders' }, { id: 'g1', list: 'writing' }])
    assert.ok(JSON.parse(one<{ value: string }>(db, "select value from settings where key = 'folderMove'").value).undone)
    // Start fresh's archive, the Feed's past days and the words written each day know a moved page as a note; a gem stays a gem.
    assert.deepEqual(all(db, 'select kind, id from fresh_away order by id'), [{ kind: 'nugget', id: 'gem' }, { kind: 'capture', id: P.away }])
    assert.deepEqual(JSON.parse(one<{ keys: string }>(db, 'select keys from feed_days').keys),
      [`capture:${P.filed}`, 'nugget:gem', `pair:${JSON.stringify({ a: `capture:${P.folder}`, b: 'capture:c-open' })}`])
    assert.deepEqual(all(db, 'select id, kind from word_days order by id'), [{ id: 'c-open', kind: 'capture' }, { id: 'gem', kind: 'nugget' }, { id: P.filed, kind: 'capture' }])

    // Said for the renderer, counted in the file, and a copy of the book as it was made first.
    const said = JSON.parse(one<{ value: string }>(db, "select value from settings where key = 'oneNote'").value)
    assert.deepEqual(said.ids, [P.filed, P.folder, P.inbox, P.bin, P.secret, P.away, P.grouped])
    assert.equal(one<{ user_version: number }>(db, 'pragma user_version').user_version, ONE_NOTE_VERSION)
    assert.deepEqual(readdirSync(dir), [`haligtree-before-one-note-${new Date().toLocaleDateString('sv')}.db`])
    const before = new DatabaseSync(said.backup, { readOnly: true })
    assert.equal(one<{ n: number }>(before, "select count(*) as n from nuggets where tier = 'article'").n, 7, 'the copy is the book before the move')
    before.close()

    // The version triggers are back: a later edit of a moved note keeps its words, and binning it for good takes its versions.
    db.prepare('update captures set body = ? where id = ?').run('{"type":"doc","content":[]}', P.filed)
    assert.equal(one<{ n: number }>(db, `select count(*) as n from versions where item_id = '${P.filed}'`).n, 3)
    db.prepare('delete from captures where id = ?').run(P.inbox)

    // A second start does nothing at all.
    const settled = whole(db)
    assert.deepEqual(oneNote(db, { backupDir: dir, versionTriggers }), { moved: false, why: 'already one kind of note' })
    assert.equal(whole(db), settled)
    assert.equal(readdirSync(dir).length, 1, 'and makes no second copy')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a book whose pages hold something a note has no place for is left exactly as it was', () => {
  const db = book()
  // A column a later build added to gems, with a value on one page.
  db.exec("alter table nuggets add column spoken_by text; update nuggets set spoken_by = 'Ada' where id = 'p-away'")
  const was = whole(db)
  const told = oneNote(db, { backupDir: null, versionTriggers })
  assert.equal(told.moved, false)
  assert.match(told.moved ? '' : told.why, /spoken_by \(1\)/)
  assert.equal(whole(db), was, 'every row, trigger and the version as they were')
  db.close()
})

// 24 Dec: a step added to the book's opening took the number 8 for itself. An older book was marked as moved before the
// move ran, so its pages were in no list at all, only the binned ones showed, as "article".
test('no step of a book’s opening takes the number of a move that runs after it', () => {
  const main = join(import.meta.dirname, '../src/main')
  const steps = readdirSync(main).filter((name) => name.endsWith('.ts'))
    .flatMap((name) => [...readFileSync(join(main, name), 'utf8').matchAll(/pragma user_version = (\d+)/g)].map((hit) => Number(hit[1])))
  assert.ok(steps.length > 0)
  assert.equal(new Set(steps).size, steps.length, `one number, one step: ${steps.join(', ')}`)
  assert.ok(Math.max(...steps) < ONE_NOTE_VERSION && ONE_NOTE_VERSION < KEPT_THINGS_VERSION, `the numbered steps (${steps.join(', ')}) come before the moves (${ONE_NOTE_VERSION}, ${KEPT_THINGS_VERSION})`)
})
