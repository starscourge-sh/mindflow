// Run with: node --test test/menu-fold.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fold } from '../src/renderer/src/lib/menu-fold.ts'

const run = (): void => undefined

// A done task's menu, as tasks-view.tsx builds it once what cannot run is left out: “Do” holds only “Not done”,
// “Elsewhere” only “Move to…” with only “Move to project…” in it (the owner, 17 Dec: rows that make no sense).
test('a done task\'s menu has no group or submenu of one line', () => {
  const menu = fold<unknown>([
    { island: 'Do', rows: [{ label: 'Not done', run }] },
    { island: 'Elsewhere', rows: [{ label: 'Move to…', items: [{ label: 'Move to project…', run }] }, { label: 'Share', items: [{ label: 'Copy link', run }, { label: 'Copy the task', run }] }] },
    { island: 'Order', rows: [{ label: 'Move to top', run }] },
    { island: 'Priority', rows: [{ name: 'Its priority', swatches: [] }] },
    { label: 'Move to the Bin', run, danger: true }
  ])
  assert.deepEqual(menu.map((one) => (one as { island?: string; said?: boolean }).island && [(one as { island: string }).island, (one as { said: boolean }).said]), [
    ['Do', false],
    ['Elsewhere', true],
    // Lone, it loses its name; a row of picks keeps its own, which says what they are.
    ['Order', false],
    ['Priority', true],
    undefined
  ])
  const elsewhere = (menu[1] as { rows: { label: string }[] }).rows.map((one) => one.label)
  assert.deepEqual(elsewhere, ['Move to project…', 'Share'], 'the one-line submenu shows its line in place')
  // Two nameless lone lines side by side are one group, never two boxes of one.
  const two = fold<unknown>([{ island: 'Turn it into', rows: [{ label: 'Make it a quote', run }] }, { island: 'Where it went', rows: ['separator', { label: 'Back to the Inbox', run }] }])
  assert.equal(two.length, 1)
  assert.deepEqual((two[0] as { rows: unknown[] }).rows.filter((one) => one !== 'separator').length, 2)
})
