// Run with: node --test test/menu-fold.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fold } from '../src/renderer/src/lib/menu-fold.ts'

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

// Two Inbox notes picked and right-clicked: picking's plain lines come after the last group. The Bin stays the last
// line, joined under them, never moved up into "Share" with "Clear the selection" left trailing under it.
test('under picking\'s plain lines the Bin stays the last line, with no rule above it', () => {
  const menu = fold<unknown>([
    { island: 'Keep', rows: [{ label: 'Add a tag to 2…', run }, { label: 'Archive 2', run }] },
    { island: 'Share', rows: [{ label: 'Move to another book…', run }, { label: 'Copy links', run }] },
    'separator',
    { label: 'Select all', run },
    { label: 'Clear the selection', run },
    'separator',
    { label: 'Move to the Bin', run, danger: true }
  ])
  const labels = menu.map((one) => (one && typeof one === 'object' && 'label' in one ? (one as { label: string }).label : one && typeof one === 'object' ? 'group' : one))
  assert.deepEqual(labels, ['group', 'group', 'separator', 'Select all', 'Clear the selection', 'Move to the Bin'])
})
