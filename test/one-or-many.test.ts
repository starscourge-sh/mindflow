// Run with: node --test test/one-or-many.test.ts
// One menu for one thing or many (the owner, 12 Dec: "why the inconsistency"). Right-clicking one row and right-clicking
// it among several picked gave two hand-written menus that disagreed: the Inbox's several-picked menu had no
// Favorites, no private and no Change kind order, the side panel's had no folder and no Archive, the kept panel's
// questions acted on one row even with ten picked. Every list now builds its menu from one builder handed the rows it
// acts on (lib/one-or-many.ts `actsOn`), and the lines every list shares come from one place.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actsOn, keepLines, pickLines, taskLines, type Keeping } from '../src/renderer/src/lib/one-or-many.ts'

const run = (): void => undefined
const off = { on: false, run }
const labels = (lines: { label: string }[]): string[] => lines.map((one) => one.label)
const ids = (lines: { id: string }[]): string[] => lines.map((one) => one.id)

// What each list hands its Keep island (capture-list.tsx captureMenu, items-view.tsx gemMenu, questions-view.tsx
// questionRowMenu): the Inbox files under "Deal with it", so it passes no folder here; a question has no Favorites.
const LISTS: Record<string, Keeping> = {
  inbox: { pin: off, tag: run, kind: run, private: off, lock: off, archive: off },
  gems: { pin: off, folder: run, kind: run, private: off, lock: off, archive: off },
  questions: { folder: run, private: off, lock: off, archive: off }
}

test('an everyday user picks two notes in the Inbox and right-clicks: the same Keep lines as one note, in the same order, each with the count', () => {
  assert.deepEqual(labels(keepLines(1, LISTS.inbox)), ['Add to Favorites', 'Add a tag…', 'Change kind…', 'Make it private', 'Lock this note', 'Archive'])
  // Change kind picks a kind for one note at a time: the one line left out for several, by the shared lines, not by the list.
  assert.deepEqual(labels(keepLines(2, LISTS.inbox)), ['Add 2 to Favorites', 'Add a tag to 2…', 'Make 2 private', 'Lock 2', 'Archive 2'])
})

test('on every list, the many menu keeps every line of the one menu that makes sense for many, in the same order', () => {
  for (const [list, keeping] of Object.entries(LISTS)) {
    const one = ids(keepLines(1, keeping))
    const many = ids(keepLines(3, keeping))
    assert.deepEqual(many, one.filter((id) => id !== 'kind'), `${list}: the lines for three picked differ from the lines for one`)
  }
})

test('a line says the same words on every list: Gems and Questions file into a folder as "Keep 3 in folder…" with the same key', () => {
  const gem = keepLines(3, LISTS.gems).find((one) => one.id === 'folder')
  const question = keepLines(3, LISTS.questions).find((one) => one.id === 'folder')
  assert.equal(gem?.label, 'Keep 3 in folder…')
  assert.deepEqual(question, gem)
})

test('several already in Favorites, private and archived say the way back, with the count', () => {
  const on = { on: true, run }
  assert.deepEqual(labels(keepLines(4, { pin: on, private: on, lock: on, archive: on })), ['Remove 4 from Favorites', 'Make 4 not private', 'Unlock 4', 'Unarchive 4'])
  assert.equal(keepLines(4, { archive: on })[0].hint, 'Back in sight')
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
