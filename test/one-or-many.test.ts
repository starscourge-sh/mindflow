// Run with: node --test test/one-or-many.test.ts
// One menu for one thing or many (the owner, 12 Dec: "why the inconsistency"). Right-clicking one row and right-clicking
// it among several picked gave two hand-written menus that disagreed: the Inbox's several-picked menu had no
// Favorites, no private and no Change kind order, the side panel's had no folder and no Archive, the kept panel's
// questions acted on one row even with ten picked. Every list now builds its menu from one builder handed the rows it
// acts on (lib/one-or-many.ts `actsOn`), and the lines every list shares come from one place.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NOTE_ISLANDS, actsOn, markLines, noteIslands, pickLines, taskLines, whereLines, type Keeping } from '../src/renderer/src/lib/one-or-many.ts'

const run = (): void => undefined
const off = { on: false, run }
const labels = (lines: { label: string }[]): string[] => lines.map((one) => one.label)
const ids = (lines: { id: string }[]): string[] => lines.map((one) => one.id)

// What each list hands its "Where it goes" and "Mark it" islands (capture-list.tsx captureMenu, items-view.tsx gemMenu,
// questions-view.tsx questionRowMenu): the Inbox files beside its ways out, so it passes no folder; a question has no
// Favorites or tag.
const LISTS: Record<string, Keeping> = {
  inbox: { pin: off, tag: run, private: off, lock: off, archive: off },
  gems: { pin: off, folder: run, private: off, lock: off, archive: off },
  questions: { folder: run, private: off, lock: off, archive: off }
}

// The owner, 19 Dec: "the group names lie": a "Keep" island held Archive, “Make it private”, “Change kind…” and “Date
// it…”, none of them keeping. Each island now holds only what its name says, on every list.
test('an everyday user right-clicks a note: "Where it goes" holds its folder and Archive, "Mark it" its marks, and no kind', () => {
  assert.deepEqual(labels(whereLines(1, LISTS.gems)), ['Move to…', 'Archive'])
  assert.deepEqual(labels(markLines(1, LISTS.inbox)), ['Add to Favorites', 'Add a tag…', 'Make it private', 'Lock this note'])
  // Two picked: the same lines, in the same order, each with the count.
  assert.deepEqual(labels(markLines(2, LISTS.inbox)), ['Add 2 to Favorites', 'Add a tag to 2…', 'Make 2 private', 'Lock 2'])
  assert.deepEqual(labels(whereLines(2, LISTS.inbox)), ['Archive 2'])
})

test('on every list, the many menu keeps every line of the one menu, in the same order', () => {
  for (const [list, keeping] of Object.entries(LISTS)) {
    for (const lines of [whereLines, markLines]) assert.deepEqual(ids(lines(3, keeping)), ids(lines(1, keeping)), `${list}: the lines for three picked differ from the lines for one`)
  }
})

test('a line says the same words on every list: Gems and Questions file into a folder as "Move 3 to…" with the same key', () => {
  const gem = whereLines(3, LISTS.gems).find((one) => one.id === 'folder')
  const question = whereLines(3, LISTS.questions).find((one) => one.id === 'folder')
  assert.equal(gem?.label, 'Move 3 to…')
  assert.equal(gem?.keys, '⇧⌘M')
  assert.deepEqual(question, gem)
})

test('several already in Favorites, private and archived say the way back, with the count', () => {
  const on = { on: true, run }
  assert.deepEqual(labels(markLines(4, { pin: on, private: on, lock: on })), ['Remove 4 from Favorites', 'Make 4 not private', 'Unlock 4'])
  assert.equal(whereLines(4, { archive: on })[0].label, 'Bring back 4')
  assert.equal(whereLines(4, { archive: on })[0].hint, 'Back where it came from')
})

test('right-clicking a picked row acts on every picked row; a row outside the picks acts on itself alone, as in Finder', () => {
  assert.deepEqual(actsOn('b', ['a', 'b', 'c']), ['a', 'b', 'c'])
  assert.deepEqual(actsOn('z', ['a', 'b', 'c']), ['z'])
  // One picked is no selection to speak for: the row's own menu.
  assert.deepEqual(actsOn('a', ['a']), ['a'])
})

test('picking lines: one row is picked with X, several are let go with Esc, and "Select all" goes once all are', () => {
  const picking = { picked: false, all: false, toggle: run, selectAll: run, clear: run }
  assert.deepEqual(pickLines(1, picking).map((one) => [one.label, one.keys]), [['Select', 'X'], ['Select all', '⌘A']])
  assert.deepEqual(pickLines(1, { ...picking, picked: true }).map((one) => one.label), ['Unselect', 'Select all'])
  assert.deepEqual(pickLines(5, picking).map((one) => [one.label, one.keys]), [['Select all', '⌘A'], ['Clear the selection', 'Esc']])
  assert.deepEqual(pickLines(5, { ...picking, all: true }).map((one) => one.label), ['Clear the selection'])
})

test('making tasks: one says "Make it a task"; several say "Make 3 tasks" and also offer one task from all of them', () => {
  assert.deepEqual(labels(taskLines(1, run, run)), ['Make it a task'])
  assert.deepEqual(labels(taskLines(3, run, run)), ['Make 3 tasks', 'Make one task'])
})

// The owner's note menus (19 Dec, "all good now"): an Inbox item gets what it is and where it goes, nothing meant for a
// kept note ("why would i have the option to keep an inbox item i may delete, as a gem?"); a note in Writing gets no
// "Make it" island, Task being a kind under Kind.
const line = (label: string): { label: string; run: () => void } => ({ label, run })
const named = (islands: { island: string; rows: unknown[] }[]): [string, string[]][] =>
  islands.map((one) => [one.island, one.rows.filter((row): row is { label: string } => !!row && typeof row === 'object' && 'label' in row).map((row) => row.label)])

test('a first-timer right-clicks an Inbox item: what it is and where it goes, and no way to remember, favour, lock or export it', () => {
  const inbox = noteIslands('inbox', 1, { kind: line('Kind'), remember: line('Remember'), pin: off, lock: off, toWriting: run, move: run, clue: run, archive: off, study: line('Make study cards from it'), open: [line('Open to the side')], copies: [line('Export')] })
  assert.deepEqual(named(inbox), [
    [NOTE_ISLANDS.what, ['Kind']],
    [NOTE_ISLANDS.where, ['Move to Writing', 'Move to folder in Writing…', 'Add to a question as a clue…']]
  ])
  const where = inbox[1].rows as { label: string; keys?: string; hint?: string }[]
  assert.deepEqual(where.map((one) => one.keys), ['W', '⇧⌘M', undefined])
  assert.equal(where[0].hint, 'Keeps it for good, at Writing’s top')
  assert.equal(where[1].hint, 'Find a folder, or pick a recent one')
})

// The owner, 20 Dec: "some options should not be this easy to access once an item has moved from inbox", "e.g the
// conversion ... or lock etc"; the rare lines "only on note page"; "Take out of its folder": "why the heck does an
// obsidian user need this...?".
const copy = { duplicate: run, links: run }
const every = { kind: line('Kind'), remember: line('Remember'), pin: off, lock: off, private: off, toWriting: run, move: run, archive: off, clue: run, study: line('Make study cards from it'), open: [line('Open in…')], queue: line('Reading queue'), copy, copies: [line('Export')] }

test('an everyday user right-clicks a Writing note: only the everyday lines; no kind, lock, private, Archive or clue', () => {
  assert.deepEqual(named(noteIslands('row', 1, every)), [
    ['This note', ['Remember', 'Add to Favorites', 'Duplicate']],
    ['Where it goes', ['Move to…']],
    ['Study and questions', []],
    ['Open and look', ['Open in…', 'Reading queue']]
  ])
  // Several picked: the same, each line with the count, and Archive, tidying many at once.
  assert.deepEqual(named(noteIslands('row', 4, every)).map(([, rows]) => rows).flat(), ['Remember', 'Add 4 to Favorites', 'Duplicate 4 notes', 'Move 4 to…', 'Archive 4', 'Open in…', 'Reading queue'])
})

test('the same note’s page “…” has every line but its kind, which is on the page: the lock, private, Archive, study and clue, its web links and Export', () => {
  const page = noteIslands('page', 1, every)
  assert.deepEqual(named(page), [
    ['This note', ['Remember', 'Add to Favorites', 'Lock this note', 'Make it private']],
    ['Where it goes', ['Move to…', 'Archive']],
    ['Study and questions', ['Make study cards from it', 'Add to a question as a clue…']],
    ['Open and look', ['Open in…', 'Reading queue']],
    ['Keep a copy', ['Duplicate', 'Copy its web links', 'Export']]
  ])
  const hinted = Object.fromEntries(page.flatMap((one) => one.rows as { label: string; hint?: string }[]).filter((row) => row && 'label' in row).map((row) => [row.label, row.hint]))
  assert.equal(hinted['Lock this note'], 'Read only until you unlock it')
  assert.equal(hinted.Archive, 'Out of sight, back any time')
  assert.equal(hinted['Add to a question as a clue…'], 'Stays a note, linked under the question')
})
