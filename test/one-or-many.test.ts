// Run with: node --test test/one-or-many.test.ts
// One menu for one thing or many (the owner, 12 Dec: "why the inconsistency"). Right-clicking one row and right-clicking
// it among several picked gave two hand-written menus that disagreed: the Inbox's several-picked menu had no
// Favorites, no private and no Change kind order, the side panel's had no folder and no Archive, the kept panel's
// questions acted on one row even with ten picked. Every list now builds its menu from one builder handed the rows it
// acts on (lib/one-or-many.ts `actsOn`), and the lines every list shares come from one place.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actsOn, madeLine, markLines, pickLines, splitAtRule, taskLines, whereLines, type Keeping } from '../src/renderer/src/lib/one-or-many.ts'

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
  assert.deepEqual(labels(whereLines(1, LISTS.gems)), ['Keep in folder…', 'Archive'])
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

test('a line says the same words on every list: Gems and Questions file into a folder as "Keep 3 in folder…" with the same key', () => {
  const gem = whereLines(3, LISTS.gems).find((one) => one.id === 'folder')
  const question = whereLines(3, LISTS.questions).find((one) => one.id === 'folder')
  assert.equal(gem?.label, 'Keep 3 in folder…')
  assert.deepEqual(question, gem)
})

test('several already in Favorites, private and archived say the way back, with the count', () => {
  const on = { on: true, run }
  assert.deepEqual(labels(markLines(4, { pin: on, private: on, lock: on })), ['Remove 4 from Favorites', 'Make 4 not private', 'Unlock 4'])
  assert.equal(whereLines(4, { archive: on })[0].label, 'Bring back 4')
  assert.equal(whereLines(4, { archive: on })[0].hint, 'Back where it came from')
})

test('under "Make it" a line says only what it becomes, and a note’s copies leave where it is kept', () => {
  assert.deepEqual(labels(taskLines(3, run, run).map(madeLine)), ['3 tasks', 'One task'])
  assert.equal(madeLine({ label: 'Make it a task' }).label, 'A task')
  // inside-folders.tsx placeLines: where it is kept, a rule, then its copies.
  assert.deepEqual(splitAtRule(['Take out of Thesis', 'separator', 'Duplicate', 'Copy its web links']), [['Take out of Thesis'], ['Duplicate', 'Copy its web links']])
  assert.deepEqual(splitAtRule(['Mark as sorted']), [['Mark as sorted'], []])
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
