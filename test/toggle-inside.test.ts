// Run with: node --test test/toggle-inside.test.ts
// An everyday writer has a toggle open, presses Delete at the end of its line (its inside joins the line), then ⌘Z.
// The words come back inside the open toggle and can be seen: ⌘Z draws the inside again while the toggle stays as it
// was, and the inside drawn again was hidden, so an open toggle showed nothing under it and a click meant for its
// words landed outside the note (editor-stress break-type, 18 Dec: the next ⌫ then put the note in the Bin).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'

const { document, Event } = parseHTML('<!doctype html><html><body></body></html>')
Object.assign(globalThis, { document, Event })

const { getSchema } = await import('@tiptap/core')
const { default: Document } = await import('@tiptap/extension-document')
const { default: Paragraph } = await import('@tiptap/extension-paragraph')
const { default: Text } = await import('@tiptap/extension-text')
const { Details, DetailsSummary } = await import('@tiptap/extension-details')
const { ToggleInside } = await import('../src/renderer/src/extensions/toggle-inside.ts')

type View = { dom: HTMLElement; contentDOM?: HTMLElement; update?: (node: unknown) => boolean }
type Maker = (props: Record<string, unknown>) => View

const toggle = Details.configure({ persist: true })
const schema = getSchema([Document, Paragraph, Text, toggle, DetailsSummary, ToggleInside])
const open = schema.node('details', { open: true }, [
  schema.node('detailsSummary', null, [schema.text('Toggle words')]),
  schema.node('detailsContent', null, [schema.node('paragraph', null, [schema.text('Inside toggle words')])]),
])

/** A node view as the editor draws it, from the extension's own config. */
const draw = (extension: typeof toggle | typeof ToggleInside, name: string, node: unknown): View => {
  const options = { HTMLAttributes: {}, ...(extension.options as object) }
  const make = (extension.config.addNodeView as (this: unknown) => Maker).call({ name, options, type: schema.nodes[name], editor: { isEditable: true } })
  return make({ node, HTMLAttributes: {}, getPos: () => 0, editor: { isEditable: true, state: { doc: schema.node('doc', null, [open]) } } })
}
const tick = (): Promise<void> => new Promise((done) => setTimeout(done, 0))
const shown = (box: View, inside: View): boolean => box.dom.classList.contains('is-open') && !inside.dom.hasAttribute('hidden')

test('an open toggle drawn with its inside shows the inside', async () => {
  const box = draw(toggle, 'details', open)
  const inside = draw(ToggleInside, 'detailsContent', open.lastChild)
  box.contentDOM!.append(inside.dom)
  await tick()
  assert.ok(shown(box, inside))
})

test('⌘Z draws the inside again under the toggle left open: it is still shown', async () => {
  const box = draw(toggle, 'details', open)
  const was = draw(ToggleInside, 'detailsContent', open.lastChild)
  box.contentDOM!.append(was.dom)
  await tick()
  const again = draw(ToggleInside, 'detailsContent', open.lastChild)
  was.dom.replaceWith(again.dom)
  box.update!(open)
  await tick()
  assert.ok(shown(box, again), 'the toggle is open and its words are hidden')
})

// The same writer, the caret at the start of the toggle's first line inside, presses ⌫: nothing took it, and the
// browser edited the toggle's drawing by itself. Now it joins that line to the toggle's own line, the line above it,
// and one ⌘Z puts it back.
const { EditorState, TextSelection } = await import('@tiptap/pm/state')
const { history, undo } = await import('@tiptap/pm/history')
const { joinIntoToggleLine } = await import('../src/renderer/src/extensions/block-edges.ts')

test('⌫ at the start of a toggle’s first line inside joins it to the toggle’s line; one ⌘Z puts it back', () => {
  const doc = schema.node('doc', null, [open, schema.node('paragraph', null, [schema.text('After')])])
  let inside = 0
  doc.descendants((one, at) => void (one.isText && one.text === 'Inside toggle words' && (inside = at)))
  const start = EditorState.create({ doc, plugins: [history()], selection: TextSelection.create(doc, inside) })
  let now = start
  assert.ok(joinIntoToggleLine(start, (tr) => void (now = start.apply(tr))))
  const toggleNow = now.doc.firstChild!
  assert.equal(toggleNow.firstChild!.textContent, 'Toggle wordsInside toggle words')
  assert.equal(toggleNow.lastChild!.childCount, 1, 'the toggle keeps one empty line inside')
  assert.equal(toggleNow.lastChild!.textContent, '')
  assert.equal(now.selection.$from.parent.type.name, 'detailsSummary')
  assert.equal(now.selection.$from.parentOffset, 'Toggle words'.length)
  undo(now, (tr) => void (now = now.apply(tr)))
  assert.ok(now.doc.eq(doc))
})
