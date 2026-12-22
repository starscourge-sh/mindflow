// Run with: node --test test/menu-fold.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fold, grouped } from '../src/renderer/src/lib/menu-fold.ts'

const run = (): void => undefined
type Island = { island: string; rows: { label?: string; danger?: boolean }[] }
const groups = (menu: unknown[]): [string, (string | undefined)[]][] =>
  menu.filter((one): one is Island => !!one && typeof one === 'object' && 'island' in one).map((one) => [one.island, one.rows.map((row) => row.label)])

// A done task's menu, as tasks-view.tsx builds it once what cannot run is left out (the owner, 17 Dec: "one-row groups:
// a done task's “Move to…” and “Do” … and the Bin alone at the foot of every “⋯”"): no group or submenu of one line,
// and the Bin the last line of the last group, never a group of its own.
test('a done task\'s menu has no group or submenu of one line, and the Bin ends the last group', () => {
  const menu = fold<unknown>([
    { island: 'When', rows: [{ label: 'Pick a date…', run }, { label: 'Hide until…', run }] },
    { island: 'Priority', rows: [{ name: 'Its priority', swatches: [] }] },
    { island: 'Do', rows: [{ label: 'Not done', run }] },
    { island: 'Elsewhere', rows: [{ label: 'Move to…', items: [{ label: 'Move to project…', run }] }, { label: 'Share', items: [{ label: 'Copy link', run }, { label: 'Copy the task', run }] }] },
    { island: 'Order', rows: [{ label: 'Move to top', run }, { label: 'Move to bottom', run }] },
    'separator',
    { label: 'Move to the Bin', run, danger: true }
  ])
  assert.deepEqual(groups(menu), [
    ['When', ['Pick a date…', 'Hide until…']],
    // A row of picks keeps its own group and name, which says what they are; no line joins it.
    ['Priority', [undefined]],
    // “Do” alone, with only picks above it, joins the group below as its first line; the submenu of one shows its line.
    ['Elsewhere', ['Not done', 'Move to project…', 'Share']],
    // The Bin is the last line of the last group.
    ['Order', ['Move to top', 'Move to bottom', 'Move to the Bin']]
  ])
  assert.ok(!menu.some((one) => !!one && typeof one === 'object' && 'danger' in one), 'no Bin left alone at the foot')
  // A lone group at the top, with none above, joins the one below as its first line; with none beside, it is a plain line.
  const top = fold<unknown>([{ island: 'Turn it into', rows: [{ label: 'Make it a quote', run }] }, { island: 'Where it went', rows: [{ label: 'Back to the Inbox', run }, { label: 'Resolve', run }] }])
  assert.deepEqual(groups(top), [['Where it went', ['Make it a quote', 'Back to the Inbox', 'Resolve']]])
  const alone = fold<unknown>([{ island: 'Split', rows: [{ label: 'Move to a new split', run }] }])
  assert.deepEqual(groups(alone), [])
  assert.equal(alone.filter((one) => one !== 'separator').length, 1)
})

// A gem's menu where the page holds one group (22 Dec): a line that said only “Space”, beside “Remove from group”.
test('a list of names that comes down to one says what choosing it does', () => {
  const groupsIn = (...names: string[]): unknown[] => fold<unknown>([{ label: 'Move to group', alone: 'Move to', items: names.map((label) => ({ label, icon: 'its own', run })) }])
  assert.deepEqual(groupsIn('Space'), [{ label: 'Move to “Space”', icon: undefined, run }])
  assert.equal((groupsIn('Space', 'Rome')[0] as { label: string }).label, 'Move to group')
})

// Seven notes in a folder picked and right-clicked (the owner, 18 Dec): picking's lines and the Bin stood under the "Keep"
// island, loose, their icons and words left of the island's rows. Every line is in a group now: picking's own lines are
// a group with no name, the Bin its last line, and no rule beside a group.
test('picking\'s lines and the Bin sit in a group of their own, never loose under the last one', () => {
  const menu = fold<unknown>([
    { island: 'Keep', rows: [{ label: 'Add a tag to 2…', run }, { label: 'Archive 2', run }] },
    { island: 'Share', rows: [{ label: 'Move to another book…', run }, { label: 'Copy links', run }] },
    'separator',
    { label: 'Select all', run },
    { label: 'Clear the selection', run },
    'separator',
    { label: 'Move to the Bin', run, danger: true }
  ])
  assert.deepEqual(groups(menu), [
    ['Keep', ['Add a tag to 2…', 'Archive 2']],
    ['Share', ['Move to another book…', 'Copy links']],
    ['Selection', ['Select all', 'Clear the selection', 'Move to the Bin']]
  ])
  assert.deepEqual(menu.filter((one) => !(one && typeof one === 'object' && 'island' in one)), [], 'nothing outside a group, not even a rule')
  // All picked, "Select all" left out: "Clear the selection" alone joins the group above it, the Bin after it.
  const all = fold<unknown>([
    { island: 'Keep', rows: [{ label: 'Keep 7 in folder…', run }, { label: 'Archive 7', run }] },
    'separator',
    { label: 'Clear the selection', run },
    'separator',
    { label: 'Move 7 to the Bin', run, danger: true }
  ])
  assert.deepEqual(groups(all), [['Keep', ['Keep 7 in folder…', 'Archive 7', 'Clear the selection', 'Move 7 to the Bin']]])
  assert.equal(all.length, 1)
})

// A card on Home right-clicked (22 Dec sweep): its lines stood bare with hairlines between, where a note's own menu is in
// groups. Every menu parted by rules is in groups now; one of two single lines (“Rename”, the Bin) stays two plain lines.
test('a menu parted only by rules is drawn in groups, and a short one stays plain', () => {
  const card = grouped<unknown>([
    { label: 'Open to the side', run }, { label: 'Add to queue', run }, 'separator',
    { label: 'Add to Favorites', run }, { label: 'Copy link', run }, 'separator',
    { label: 'Move to the Bin', run, danger: true }
  ])
  assert.deepEqual(groups(card).map(([, rows]) => rows), [['Open to the side', 'Add to queue'], ['Add to Favorites', 'Copy link', 'Move to the Bin']])
  assert.ok(!card.includes('separator'), 'no rule left beside a group')
  const short = grouped<unknown>([{ label: 'Rename', run }, 'separator', { label: 'Delete', run, danger: true }]) as { label: string }[]
  assert.deepEqual(short.map((one) => one.label), ['Rename', 'Delete'])
  // A day right-clicked: its name stays over its lines, and a last word with no line of its own is kept.
  const day = grouped<unknown>([{ heading: 'Tue 22 Dec' }, { label: 'Name this day…', run }, 'separator', { label: 'Open the day\'s page', run }, 'separator', { heading: 'Your only book' }]) as { label?: string; heading?: string }[]
  assert.deepEqual(day.map((one) => one.heading ?? one.label), ['Tue 22 Dec', 'Name this day…', 'Open the day\'s page', 'Your only book'])
})
