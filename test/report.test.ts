// Run with: node --test test/report.test.ts
// The plain report, read by four people: one who uses the app every day, one who comes on some days, one in their first
// week (they pressed “Start fresh…” on its Monday), and one who has made no gem yet. Every number a report prints is told again in its parts
// (by day, by kind, by source, by deck, by goal), so for each of them the parts must come to what is printed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Counted, Report } from '../src/main/report-shape.ts'

// The app's own files name each other without their ending, as its bundler reads them.
registerHooks({
  resolve: (name, context, next) => {
    const file = name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
    return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
  }
})
const { bookReport } = await import('../src/main/report.ts')
const { overLists, overTime } = await import('../src/main/over-time.ts')
const { figuresOf } = await import('../src/main/report-shape.ts')
const { keepReport, keptDigests, keptReport, makeKeptReports, unmade, veiled } = await import('../src/main/kept-reports.ts')
const { bookFunctions } = await import('../src/main/book-words.ts')
const { makeFindTables } = await import('../src/main/find-files.ts')
const { makeShownDays } = await import('../src/main/shown-days.ts')
const { addWords, makeWordDays } = await import('../src/main/word-count.ts')

type Told = Omit<Report, 'pictures'>
/** A day and an hour on the person's own clock. */
const at = (day: string, time = '09:00'): string => new Date(`${day}T${time}:00`).toISOString()
/** A note's words as the editor keeps them, with links to other notes after them. */
const page = (text: string, ...links: string[]): string => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }, ...links.map((id) => ({ type: 'noteLink', attrs: { id } }))] }] })

function book() {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, title text, named integer not null default 0, body text, kind text not null default 'note', status text not null default 'filed', source text not null default '', fields text,
      attribution text, medium text, page_url text, window_title text, origin_id text, passage text, superseded_by text, private integer not null default 0,
      captured_at text not null, exited_at text, imported_at text, remembered_at text, archived_at text, closed_at text);
    create table nuggets (id text primary key, tier text, capture_id text, title text, body text, prompt text, deck text, private integer not null default 0, created_at text, goal_at text, closed_at text, closed_how text, archived_at text, binned_at text);
    create table tasks (id text primary key, title text not null default '', status text not null default 'open', private integer not null default 0, goal_id text, goal_linked_at text, held_at text, created_at text, completed_at text, origin_capture_id text, step_of text);
    create table task_done (task_id text, done_at text);
    create table practices (id text primary key, task_id text);
    create table sessions (id text primary key, task_id text not null default '', practice_id text, kind text, recap text, started_at text, ended_at text, abandoned_at text, paused_ms integer, over_state text, over_ms integer);
    create table session_blocks (session_id text, site text, count integer);
    create table review_log (item_id text, reviewed_at text, grade integer);
    create table glosses (id text primary key, item_id text, body text, author text not null default 'user', created_at text);
    create table feed_reacts (day text, key text, reaction text);
    create table note_open_days (id text, day text, at text, primary key (id, day));
    create table day_pages (day text primary key, body text);
    create table journal (day text, question text, answer text);
    create table day_moods (day text primary key, mood integer, own integer);
    create table tag_meta (tag text primary key, alias_of text, deck integer);
    create table pdf_highlights (id text, src text, page integer, gem_id text);
    create table pdf_pages (src text, page integer, day text, primary key (src, page));
    create table pdf_reading (src text primary key, page integer, pages integer, read_at text);
    create table source_pages (field text, name text, what text);
    create table settings (key text primary key, value text)`)
  makeFindTables(db)
  makeWordDays(db)
  makeShownDays(db)
  bookFunctions(db, () => '')
  const put = (table: string, ...rows: Record<string, string | number | null>[]): void => {
    for (const row of rows) db.prepare(`insert into ${table} (${Object.keys(row).join(', ')}) values (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row))
  }
  return {
    db, put,
    note: (id: string, day: string, time: string, words: string, more: Record<string, string | number> = {}, ...links: string[]) => put('captures', { id, captured_at: at(day, time), body: page(words, ...links), ...more }),
    wrote: (day: string, id: string, typed: string, kind = 'capture') => addWords(db, { at: new Date(at(day)), id, kind, typed }),
    focus: (id: string, day: string, seconds: number, more: Record<string, string> = {}) => put('sessions', { id, kind: 'focus', started_at: at(day), ended_at: new Date(Date.parse(at(day)) + seconds * 1000).toISOString(), ...more }),
    report: async (id: string, today: string): Promise<Told> => { const told = await bookReport(db, async () => {})(id, today); addsUp(told); return told }
  }
}

const sum = (list: number[]): number => list.reduce((all, n) => all + n, 0)
/** Whatever is printed is what its parts come to. */
function addsUp(told: Told): void {
  const { added, words, gems, older, cards, right, tasks, focus, people, came, on, goals } = told
  const every: [string, Counted][] = [['added', added], ['words', words], ['gems', gems.made], ['gone back to', gems.back], ['opened', older.opened], ['shown', older.shown], ['pages', told.pages], ['cards', cards], ['right', right], ['tasks', tasks], ['focus', focus]]
  for (const [name, one] of every) {
    assert.equal(one.by.length, told.cols.length, name)
    assert.equal(sum(one.by), one.n, name)
  }
  assert.deepEqual(told.cols.map((_, n) => sum(told.kinds.map((one) => one.by[n]))), added.by, 'the kinds, column by column')
  assert.equal(sum(told.kinds.map((one) => one.before)), added.before)
  assert.equal(sum(came.rows.map((one) => one.n)) + (came.rest?.n ?? 0), added.n, 'where new notes came from')
  assert.equal(sum([...told.hours.weekdays, ...told.hours.weekend]), added.n, 'the hours')
  assert.equal(sum(told.field.added.now), added.n, 'the week hour by hour')
  assert.equal(Math.round(sum(told.field.focus.now)), focus.n)
  assert.equal(sum(people.rows.map((one) => one.n)) + (people.rest?.n ?? 0) + people.unnamed, told.kinds.find((one) => one.kind === 'quote')!.n, 'who said the quotes')
  assert.equal(sum(on.rows.map((one) => one.words)) + (on.rest?.words ?? 0) + on.gone, words.n, 'what the words are in')
  assert.equal(sum(gems.from.rows.map((one) => one.n)) + (gems.from.rest?.n ?? 0), gems.made.n, 'where gems came from')
  assert.equal(sum(gems.wentTo.map((one) => one.days)) + (gems.wentRest?.days ?? 0), gems.back.n)
  assert.equal(sum(older.wentTo.map((one) => one.days)) + (older.wentRest?.days ?? 0), older.opened.n)
  assert.equal(sum(older.kinds.map((one) => one.opened)), older.opened.n)
  assert.equal(sum(told.books.map((one) => one.n)), told.pages.n)
  assert.deepEqual([sum(told.decks.map((one) => one.n)), sum(told.decks.map((one) => one.right))], [cards.n, right.n], 'deck by deck')
  assert.deepEqual([sum(told.decks.map((one) => one.before.n)), sum(told.decks.map((one) => one.before.right))], [cards.before, right.before])
  assert.equal(sum(goals.rows.map((one) => one.tasks)) + goals.none.tasks + goals.past.tasks, tasks.n, 'tasks, goal by goal')
  assert.equal(sum(goals.rows.map((one) => one.minutes)) + goals.none.minutes + goals.past.minutes, focus.n, 'focus, goal by goal')
  // A name of “your kind of curious” counts what the page counts.
  for (const [key, n] of [['added', added.n], ['words', words.n], ['gems', gems.made.n], ['pages', told.pages.n], ['tasks', tasks.n], ['opened', older.opened.n], ['fresh', came.sources.fresh]] as const)
    if (told.curious) assert.equal(told.curious.names.find((one) => one.key === key)!.had, n, key)
}

test('every day: a full week adds up, private things are counted and never named, and what the app did is not theirs', async () => {
  const my = book()
  my.note('light', '2026-12-08', '10:00', 'Light on water #paint', { remembered_at: at('2026-12-08', '10:05') })
  my.note('oliver', '2026-12-09', '10:00', 'Attention is the beginning of devotion', { kind: 'quote', attribution: 'Mary Oliver' })
  my.wrote('2026-12-08', 'light', 'light water')

  my.note('tide', '2026-12-14', '21:30', 'The tide comes back #sea #paint', { status: 'open' }, 'shore')
  my.note('shore', '2026-12-15', '21:10', 'Where it ends #coast', {}, 'cliff')
  my.note('cliff', '2026-12-16', '21:40', 'Above it #walk', { remembered_at: at('2026-12-19') })
  my.note('oliver again', '2026-12-17', '08:00', 'Pay attention', { kind: 'quote', attribution: 'Mary  oliver' })
  my.note('seneca', '2026-12-17', '09:00', 'Time alone is ours', { kind: 'quote', attribution: 'Seneca', medium: 'Letters from a Stoic, Letter 1', remembered_at: at('2026-12-17') })
  my.note('secret', '2026-12-17', '09:10', 'Between us', { kind: 'quote', attribution: 'A friend', medium: 'A Diary', private: 1, remembered_at: at('2026-12-17', '09:10') })
  my.note('petrichor', '2026-12-18', '12:00', 'Petrichor', { kind: 'word', origin_id: 'tide', remembered_at: at('2026-12-18', '12:00') })
  my.note('why', '2026-12-18', '13:00', 'Why two tides a day?', { kind: 'question', status: 'open' })
  my.note('lifted', '2026-12-18', '14:00', 'The moon pulls', { kind: 'passage', page_url: 'https://tides.example/moon' })
  my.note('a link', '2026-12-19', '15:00', 'Tides explained', { kind: 'link', page_url: 'https://waves.example/watch' })
  my.note('binned', '2026-12-20', '10:00', 'Never mind', { status: 'discarded' })
  my.note('from the vault', '2026-12-14', '10:00', 'An old note', { source: 'vault/one.md', imported_at: at('2026-12-14', '10:00') })
  // #coast was renamed onto #sea: one tag.
  my.put('tag_meta', { tag: 'coast', alias_of: 'sea' })

  my.wrote('2026-12-14', 'tide', 'waves waves rising')
  my.wrote('2026-12-15', 'shore', 'waves rising there')
  my.wrote('2026-12-16', '2026-12-16', 'tired but the waves were bright', 'day')
  my.wrote('2026-12-20', 'binned', 'thrown words')
  my.put('day_pages', { day: '2026-12-16', body: page('Tired but the waves were bright') })
  my.put('journal', { day: '2026-12-18', question: 'well', answer: 'A long walk' })
  // Thursday's page was emptied after its mood was read; Saturday's was set by hand.
  my.put('day_moods', { day: '2026-12-16', mood: 4 }, { day: '2026-12-17', mood: 5 }, { day: '2026-12-19', mood: 5, own: 2 })

  // “light” is gone back to on three days, twice on the Tuesday; “seneca” the day it was made, which is no going back, and two days on.
  my.put('note_open_days', { id: 'light', day: '2026-12-15' }, { id: 'tide', day: '2026-12-16' }, { id: 'seneca', day: '2026-12-17' }, { id: 'seneca', day: '2026-12-19' })
  my.put('feed_reacts', { day: '2026-12-15', key: 'capture:light', reaction: 'like' }, { day: '2026-12-18', key: 'capture:light', reaction: 'less' })
  my.put('glosses', { id: 'thought', item_id: 'light', body: 'still true', created_at: at('2026-12-17') })
  my.put('shown_days', { day: '2026-12-16', id: 'light' }, { day: '2026-12-18', id: 'light' })

  my.put('nuggets', { id: 'ser', tier: 'card', deck: 'Spanish::Verbs', prompt: 'ser or estar?', body: page('ser') }, { id: 'casa', tier: 'card', deck: 'Spanish', prompt: 'casa', body: page('house') },
    { id: 'light card', tier: 'card', capture_id: 'light', prompt: 'What does light do? #paint', body: page('It moves') }, { id: 'loose', tier: 'card', prompt: 'On its own', body: page('Yes') })
  const answered = (item_id: string, day: string, grade: number, time?: string): void => my.put('review_log', { item_id, reviewed_at: at(day, time), grade })
  answered('ser', '2026-12-07', 3)
  answered('ser', '2026-12-15', 3)
  answered('ser', '2026-12-15', 1, '10:00')
  answered('casa', '2026-12-16', 3)
  answered('light card', '2026-12-16', 4)
  answered('loose', '2026-12-16', 1)
  answered('deleted since', '2026-12-17', 3)

  my.put('nuggets', { id: 'write', tier: 'goal', title: 'Write the book', created_at: at('2026-11-01') }, { id: 'swim', tier: 'goal', title: 'Swim a mile', private: 1, created_at: at('2026-11-02'), closed_at: at('2026-12-18'), closed_how: 'made it' },
    { id: 'let go', tier: 'goal', title: 'Learn chess', created_at: at('2026-11-01'), closed_at: at('2026-12-01'), closed_how: 'let go' })
  my.put('tasks', { id: 'habit', goal_id: 'write', created_at: at('2026-11-02') }, { id: 'draft', status: 'done', goal_id: 'write', created_at: at('2026-11-02'), completed_at: at('2026-12-15') }, { id: 'pool', status: 'done', goal_id: 'swim', created_at: at('2026-11-02'), completed_at: at('2026-12-17') },
    { id: 'milk', status: 'done', created_at: at('2026-12-18'), completed_at: at('2026-12-18') }, { id: 'chess', status: 'done', goal_id: 'let go', created_at: at('2026-11-02'), completed_at: at('2026-12-18') }, { id: 'dropped', status: 'dropped', goal_id: 'write', created_at: at('2026-11-02') })
  my.put('task_done', ...[['habit', '2026-12-14'], ['habit', '2026-12-16'], ['draft', '2026-12-15'], ['pool', '2026-12-17'], ['milk', '2026-12-18'], ['chess', '2026-12-18'], ['dropped', '2026-12-18']].map(([task_id, day]) => ({ task_id, done_at: at(day) })))
  my.put('practices', { id: 'daily', task_id: 'habit' })
  // Three lengths that are no whole minutes: 50:20, 30:20 and 25:20 are 106 minutes. One on a task since deleted counts nowhere.
  my.focus('on the draft', '2026-12-14', 3020, { task_id: 'draft' })
  my.focus('practised', '2026-12-15', 1820, { practice_id: 'daily' })
  my.focus('on milk', '2026-12-16', 1520, { task_id: 'milk' })
  my.focus('on nothing left', '2026-12-16', 6000, { task_id: 'gone', kind: '' })
  my.put('session_blocks', { session_id: 'on the draft', site: 'reddit.com', count: 3 }, { session_id: 'practised', site: 'reddit.com', count: 2 }, { session_id: 'on milk', site: 'youtube.com', count: 1 }, { session_id: 'on milk', site: 'x.com', count: 2 }, { session_id: 'practised', site: 'twitter.com', count: 1 })

  my.put('pdf_titles', { src: 'haligtree://assets/tides.pdf', title: 'The Tides' })
  my.put('pdf_reading', { src: 'haligtree://assets/tides.pdf', page: 2, pages: 4, read_at: at('2026-12-16') })
  my.put('pdf_pages', ...[1, 2, 3, 4].map((n) => ({ src: 'haligtree://assets/tides.pdf', page: n, day: n < 4 ? '2026-12-14' : '2026-12-15' })))

  const week = await my.report('week:2026-12-14', '2026-12-23')
  assert.deepEqual(figuresOf(week as Report), [{ what: 'words', n: 14 }, { what: 'notes', n: 10 }, { what: 'gems', n: 4 }, { what: 'pages', n: 4 }, { what: 'tasks', n: 6 }, { what: 'cards', n: 6 }])
  assert.deepEqual([week.added.by, week.added.before, week.first], [[1, 1, 1, 3, 3, 1, 0], 2, false])
  assert.deepEqual(week.kinds.map((one) => one.n), [3, 3, 1, 1, 1, 1])
  assert.deepEqual([week.wrote, week.on.gone, week.on.rows[0].journal, week.on.rows[0].words], [{ on: 4, of: 7, since: null }, 2, true, 6])
  assert.deepEqual([week.used.words.slice(0, 2), week.used.ties[0][1]], [[{ word: 'waves', n: 4 }, { word: 'rising', n: 2 }], 2])

  assert.deepEqual(week.came.rows.map((one) => [one.kind, one.name, one.n, one.fresh]), [
    ['you', '', 4, false], ['older', '', 1, false], ['book', 'Letters from a Stoic', 1, true], ['person', 'Mary  oliver', 1, false], ['web', 'tides.example', 1, true], ['web', 'waves.example', 1, true], ['private', '', 1, false]
  ])
  assert.deepEqual(week.came.sources, { n: 5, fresh: 4 })
  assert.deepEqual(week.people, { rows: [{ name: 'Mary  oliver', n: 1, fresh: false }, { name: 'Seneca', n: 1, fresh: true }], rest: null, unnamed: 1 })
  assert.deepEqual([week.tags.top[0], week.tags.untagged, week.tags.pair], [{ name: 'sea', n: 2 }, 7, null])

  assert.deepEqual(week.gems.wentTo.map((one) => [one.id, one.days]), [['light', 3], ['seneca', 1]])
  assert.deepEqual(week.gems.newest.map((one) => [one.id, one.name]), [['cliff', 'Above it #walk'], ['petrichor', 'Petrichor'], ['secret', null], ['seneca', 'Time alone is ours']])
  assert.deepEqual([week.gems.made.before, week.older.opened.n, week.older.different, week.older.shown.n], [1, 3, 3, 2])
  assert.equal(week.older.opened.since, '2026-12-15')

  assert.deepEqual([week.journal!.days, week.journal!.felt], [2, { by: [null, null, 4, null, null, 2, null], mean: 3, before: null, of: 2 }])
  assert.deepEqual(week.journal!.feelings.map((one) => one.word), ['tired'])
  assert.deepEqual(week.decks.map((one) => [one.kind, one.name, one.n, one.right, one.before.n]), [['deck', 'Spanish', 3, 2, 1], ['gone', '', 1, 1, 0], ['none', '', 1, 0, 0], ['deck', 'paint', 1, 1, 0]])
  assert.deepEqual(week.knew, { kept: 1, of: 5, longest: { prompt: 'ser or estar?', days: 8 } })
  assert.deepEqual([week.goals.none, week.goals.past], [{ tasks: 1, minutes: 25 }, { tasks: 1, minutes: 0 }])
  assert.deepEqual(week.goals.rows.map((one) => [one.name, one.tasks, one.minutes, !!one.reached]), [['Write the book', 3, 81, false], [null, 1, 0, true]])
  assert.deepEqual([week.focus.n, week.sites.map((one) => ({ ...one }))], [106, [{ site: 'reddit.com', n: 5 }, { site: 'twitter.com', n: 3 }, { site: 'youtube.com', n: 1 }]])
  assert.deepEqual(week.books.map((one) => [one.name, one.n, one.reached, one.finished]), [['The Tides', 4, 4, '2026-12-15']])

  assert.equal(week.hours.top, 21)
  const curious = Object.fromEntries(week.curious!.names.map((one) => [one.key, [one.had, one.usual]]))
  assert.deepEqual([curious.chain, curious.cross, curious.words, curious.night, curious.inbox], [[3, 0], [2, 0], [14, 2], [3, 0], [2, 0]])
  assert.equal(week.curious!.lead, 'words')
  assert.deepEqual([week.waiting.inbox, week.waiting.oldest, week.waiting.questions.newest.map((one) => one.name)], [2, '2026-12-14', ['Why two tides a day?']])
})

test('some days: a month with little in it keeps what was there before, and what did not happen is empty, not invented', async () => {
  const my = book()
  for (const [id, day] of [['one', '2026-10-05'], ['two', '2026-10-31'], ['three', '2026-11-03'], ['four', '2026-11-15'], ['five', '2026-11-30']]) my.note(id, day, '10:00', `Note ${id}`)
  my.wrote('2026-11-03', 'three', 'a few words')
  my.wrote('2026-11-15', 'four', 'a few more')
  my.focus('in October', '2026-10-06', 3600)

  const month = await my.report('month:2026-11', '2026-12-10')
  assert.deepEqual(month.cols.map((one) => `${one.from.slice(8)} to ${one.to.slice(8)}`), ['01 to 07', '08 to 14', '15 to 21', '22 to 30'])
  assert.deepEqual([month.added.by, month.added.before, month.wrote], [[1, 0, 1, 1], 2, { on: 2, of: 28, since: '2026-11-03' }])
  assert.deepEqual([month.focus.n, month.focus.before, month.words.since], [0, 60, '2026-11-03'])
  assert.deepEqual([month.journal, month.knew, month.decks, month.books, month.sites, month.goals.rows, month.hours.top], [null, null, [], [], [], [], null])
  assert.deepEqual(figuresOf(month as Report).map((one) => one.what), ['words', 'notes'])
  // Three notes beside a usual of two: enough of it, and above it.
  assert.equal(month.curious!.lead, 'added')
})

test('the first week, still running and after “Start fresh…”: only its days so far, and no “before” from the book put away', async () => {
  const my = book()
  my.put('settings', { key: 'startFresh', value: JSON.stringify({ at: at('2026-12-14', '08:00') }) })
  my.note('kept from before', '2026-12-08', '10:00', 'Still here')
  my.wrote('2026-12-08', 'kept from before', 'words of the old book')
  my.note('hello', '2026-12-14', '10:00', 'Hello', { remembered_at: at('2026-12-14', '10:00') })
  my.note('again', '2026-12-15', '10:00', 'Again')
  my.wrote('2026-12-14', 'hello', 'hello there')

  const week = await my.report('week:2026-12-14', '2026-12-16')
  assert.deepEqual([week.first, week.curious, week.till, week.wrote], [true, null, '2026-12-16', { on: 1, of: 3, since: null }])
  assert.deepEqual([week.added.n, week.added.before, week.words.n, week.words.before], [2, 0, 2, 0])
  assert.deepEqual([week.gems.made.n, week.gems.back.n, week.gems.wentTo], [1, 0, []])
})

test('no gems yet: a year says so once, and stands beside the same days of the year before', async () => {
  const my = book()
  my.note('last spring', '2025-03-10', '10:00', 'Spring')
  my.note('after Christmas', '2025-12-28', '10:00', 'Not yet, this year')
  for (const day of ['01-05', '04-05', '04-06', '12-05']) my.note(day, `2026-${day}`, '10:00', 'A thought')

  const year = await my.report('year:2026', '2026-12-23')
  assert.deepEqual([year.added.by, year.added.before], [[1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1], 1])
  assert.deepEqual([year.gems.ever, year.gems.made.n, year.gems.newest, year.gems.from.rows], [false, 0, [], []])
  assert.deepEqual(figuresOf(year as Report), [{ what: 'notes', n: 4 }])
  assert.deepEqual([year.curious!.lead, year.curious!.names[0].times], ['added', 4])
})

test('kept: a week is counted once, and its digest says the same after its notes are deleted, renamed or made private', async () => {
  const b = book()
  makeKeptReports(b.db)
  for (const day of ['2026-11-30', '2026-12-02', '2026-12-08', '2026-12-09', '2026-12-15']) {
    b.note(`n${day}`, day, '10:00', `Something about the harbour on ${day}`, { remembered_at: at(day, '11:00') })
    b.wrote(day, `n${day}`, 'words of my own about the harbour')
  }
  const today = '2026-12-16'
  // Its own week still runs, and so does the month: only what is over is counted, the newest first.
  assert.deepEqual(unmade(b.db, today), ['week:2026-12-07', 'week:2026-11-30', 'month:2026-11'])
  for (const id of unmade(b.db, today)) keepReport(b.db, { ...(await b.report(id, today)), pictures: null }, new Date('2026-12-16T09:00:00'))
  assert.deepEqual(unmade(b.db, today), [], 'one with too little in it is not counted again and again')
  assert.deepEqual(keptDigests(b.db).map((one) => one.id), ['week:2026-12-07', 'week:2026-11-30'], 'November had one note, which is no digest')

  const was = keptReport(b.db, 'week:2026-12-09')!
  assert.equal(was.added.n, 2)
  assert.equal(was.made, new Date('2026-12-16T09:00:00').toISOString())
  b.db.exec("delete from captures where id = 'n2026-12-08'; update captures set private = 1 where id = 'n2026-12-09'")
  assert.equal((await b.report('week:2026-12-07', today)).added.n, 1, 'counted again it would have lost one')
  const now = veiled(b.db, keptReport(b.db, 'week:2026-12-07')!)
  assert.equal(now.added.n, 2)
  assert.deepEqual(figuresOf(now), figuresOf(was))
  assert.match(JSON.stringify(was), /harbour on 2026-12-09/)
  assert.doesNotMatch(JSON.stringify(now), /harbour on 2026-12-09/, 'one made private since is counted, and named no more')
  // Kept again (its pictures looked at since), it keeps the day it was made on.
  assert.equal(keepReport(b.db, was, new Date('2026-12-20T09:00:00')).made, was.made)

  b.put('settings', { key: 'startFresh', value: JSON.stringify({ at: at('2026-12-16', '12:00') }) })
  assert.deepEqual(keptDigests(b.db), [], 'what “Start fresh…” put away is in no list')
  assert.equal(keptReport(b.db, 'week:2026-12-07'), null)
})

// "Have you actually validated every single claim?" (the owner, 25 Dec). Worked out by hand from the rows below, never read
// off the page; what the digest counts too must come to the digest's number, and what stands behind a number to the number.
test('Stats: all fourteen numbers are what the book holds, the same as the digest says, and so are the lists behind them', async () => {
  const my = book()
  // What only Stats reads.
  for (const [table, columns] of Object.entries({ captures: ['first_used_at text', 'edited_at text'], practices: ['target_min integer'], sessions: ['planned_ms integer', 'goal text'], tasks: ['due_at text', 'recurrence text', 'estimate integer', 'reschedules integer not null default 0', 'rollovers integer not null default 0', 'project_id text'] }))
    for (const column of columns) my.db.exec(`alter table ${table} add column ${column}`)
  my.db.exec('create table note_groups (id text, list text, archived_at text); create table focus_breaks (at text, ms integer); create table checkpoints (id text, goal_id text, name text, reached_at text)')
  // Four weeks. The first note begins the book, on Monday 30 November.
  my.note('one', '2026-11-30', '09:00', 'Harbour #sea', { exited_at: at('2026-12-02'), first_used_at: at('2026-12-04') })
  my.note('two', '2026-12-09', '22:00', 'Tide #sea', { remembered_at: at('2026-12-10'), exited_at: at('2026-12-10') })
  my.note('three', '2026-12-12', '22:30', 'On a Saturday', { status: 'open' })
  my.note('thrown', '2026-12-09', '10:00', 'No', { status: 'discarded', exited_at: at('2026-12-09') })
  my.note('todo', '2026-12-09', '10:00', 'Milk', { kind: 'todo', status: 'resolved', exited_at: at('2026-12-09') })
  my.wrote('2026-11-30', 'one', 'boats in the harbour')
  my.wrote('2026-12-09', 'two', 'tide going out')
  my.wrote('2026-12-09', '2026-12-09', 'a page of mine', 'day')
  my.put('note_open_days', { id: 'one', day: '2026-11-30' }, { id: 'one', day: '2026-12-04' }, { id: 'one', day: '2026-12-10' }, { id: 'thrown', day: '2026-12-10' })
  my.put('nuggets', { id: 'write', tier: 'goal', title: 'Write', created_at: at('2026-11-30') }, { id: 'casa', tier: 'card', deck: 'Spanish', prompt: 'casa', body: page('house') })
  my.put('review_log', ...[['2026-12-01', 3], ['2026-12-09', 1], ['2026-12-09', 1], ['2026-12-10', 3]].map(([day, grade]) => ({ item_id: 'casa', reviewed_at: at(day as string), grade })))
  my.put('pdf_titles', { src: 'haligtree://assets/tides.pdf', title: 'The Tides' })
  my.put('pdf_pages', ...[1, 2, 3].map((n) => ({ src: 'haligtree://assets/tides.pdf', page: n, day: '2026-12-11' })))
  my.put('tasks', { id: 'late', title: 'Late', status: 'done', goal_id: 'write', created_at: at('2026-12-01'), due_at: at('2026-12-08'), completed_at: at('2026-12-10') },
    { id: 'on time', title: 'On time', status: 'done', created_at: at('2026-12-01'), due_at: at('2026-12-10'), completed_at: at('2026-12-10') },
    { id: 'habit', title: 'Pages', status: 'open', goal_id: 'write', recurrence: 'daily', created_at: at('2026-12-01'), due_at: at('2026-12-11') })
  my.put('task_done', { task_id: 'late', done_at: at('2026-12-10') }, { task_id: 'on time', done_at: at('2026-12-10') }, { task_id: 'habit', done_at: at('2026-12-10') }, { task_id: 'habit', done_at: at('2026-12-11') })
  my.put('practices', { id: 'daily', task_id: 'habit', target_min: 20 })
  // On the goal: 40 minutes on its task, and the practice twice: once timed at 15 minutes, once only ticked, its 20.
  my.focus('a', '2026-12-10', 2400, { task_id: 'late' })
  my.focus('b', '2026-12-10', 900, { practice_id: 'daily' })
  my.focus('c', '2026-12-10', 600)
  my.focus('given up', '2026-12-10', 6000, { abandoned_at: at('2026-12-10', '10:00') })
  my.put('checkpoints', { id: 'draft', goal_id: 'write', name: 'Draft', reached_at: at('2026-12-10') })

  const over = await overTime(my.db, async () => {})('3', '2026-12-25')
  assert.deepEqual([over.from, over.cols.map((one) => one.id), over.beside], ['2026-11-30', ['week:2026-11-30', 'week:2026-12-07', 'week:2026-12-14', 'week:2026-12-21'], null])
  const by = Object.fromEntries(Object.entries(over.of).map(([key, one]) => [key, one.by.slice(0, 2).map((sum) => (sum.of === undefined ? sum.n : [sum.n, sum.of]))]))
  assert.deepEqual(by, {
    words: [4, 7], added: [1, 2], sorted: [[1, 1], [3, 4]], older: [1, 1], wait: [[4, 1], [0, 0]], gems: [0, 1], cards: [1, 3], right: [[1, 1], [1, 3]],
    pages: [0, 3], focus: [0, 65], tasks: [0, 4], intime: [[0, 0], [1, 2]], goals: [0, 75], points: [0, 1]
  })
  assert.deepEqual([over.hours.weekdays[9], over.hours.weekdays[22], over.hours.weekend[22]], [1, 1, 1])

  for (const [n, { id }] of over.cols.entries()) {
    const said = await my.report(id, '2026-12-25')
    assert.deepEqual(['words', 'added', 'cards', 'pages', 'tasks', 'focus'].map((key) => over.of[key as 'words'].by[n].n), [said.words.n, said.added.n, said.cards.n, said.pages.n, said.tasks.n, said.focus.n], id)
    assert.deepEqual([over.of.older.by[n].n, over.of.gems.by[n].n, over.of.right.by[n].n], [said.older.opened.n, said.gems.made.n, said.right.n], id)
  }

  const lists = await overLists(my.db, async () => {})(over.from, over.till)
  const all = (key: keyof typeof over.of): number => over.of[key].all.n
  assert.equal(sum(lists.wrote.rows.map((one) => one.n)) + lists.wrote.journal + lists.wrote.gone, all('words'))
  assert.deepEqual([sum(lists.decks.map((one) => one.n)), sum(lists.decks.map((one) => one.right))], [all('cards'), all('right')])
  assert.equal(sum(lists.books.map((one) => one.n)), all('pages'))
  assert.equal(sum(lists.focus.map((one) => one.minutes)), all('focus'))
  assert.equal(sum(lists.goals.map((one) => one.minutes)), all('goals'))
  assert.deepEqual([lists.late.length, lists.forgot.map((one) => one.n), lists.tags, lists.inbox.now], [1, [2], [{ name: 'sea', n: 2 }], 1])

  // A longer book has a before: this year's twelve weeks and four days beside the same length.
  my.note('long ago', '2026-01-05', '09:00', 'Winter')
  const longer = await overTime(my.db, async () => {})('3', '2026-12-25')
  assert.deepEqual([longer.beside, longer.of.added.was, longer.of.words.was], [{ now: { from: '2026-09-28', till: '2026-12-25' }, was: { from: '2026-07-01', till: '2026-09-27' } }, { n: 0 }, null])
})
