// A new note written as a person writes one, through the screen: opened, its name typed as its first line (a note is
// named by its first line), and the rest pasted, as words copied from another note arrive. Since every page became a
// note (4435e4ca3, 18 Dec) `item:save` writes only gems, questions and goals, so a note given its title and words that
// way was left empty and named by whatever it held: probes that set up a note behind the app's back tested nothing.
import { paste } from './pasteboard.mjs'

/** The note's own editor, never its one-line fields. */
export const noteEditor = (id) => `[data-open="${id}"] .tiptap:not(.is-line):not(.is-plain)`

/**
 * Opens the note `id` and writes, on its last line (a new note's only one), `name`, then `body` (a document) under it,
 * pasted as the app's own copy of those blocks would be. Either may be left out. Gives back the editor's selector.
 */
export async function writeNote(c, id, { name = '', body = null } = {}) {
  const { h } = c
  const sel = noteEditor(id)
  await c.send('capture', id)
  // Its last line of words: the editor also holds drawn parts that are not lines (the Properties strip, an offer).
  const line = h.locator(`${sel} > :not(.ProseMirror-widget, [contenteditable="false"])`).last()
  await line.waitFor({ timeout: 10000 })
  await line.click()
  if (name) {
    await h.keyboard.type(name, { delay: 10 })
    if (body) await h.keyboard.press('Enter')
  }
  if (body) {
    // The blocks as the app copies them: its own schema writes them out (the serializer getHTML makes and keeps).
    const kinds = await h.evaluate(async ([sel, body]) => {
      const editor = document.querySelector(sel).editor
      // A picture copied from another note is the book's own file: an inline data: picture is one no note holds, and
      // the editor rightly reads none from pasted words (Tiptap's image takes no data: source), so the every-kind note
      // lost its picture.
      const keep = async (node) => {
        const inline = node.type === 'image' && /^data:([^;,]+);base64,(.*)$/.exec(String(node.attrs?.src ?? ''))
        if (inline) node.attrs.src = await window.api.saveImage(inline[1], Uint8Array.from(atob(inline[2]), (ch) => ch.charCodeAt(0)))
        for (const one of node.content ?? []) await keep(one)
      }
      body = structuredClone(body)
      await keep(body)
      editor.getHTML()
      const doc = editor.schema.nodeFromJSON(body)
      // Nothing but empty lines: the new note already is that.
      if (!doc.textContent && doc.content.content.every((one) => one.type.name === 'paragraph')) return null
      const out = document.createElement('div')
      out.appendChild(editor.schema.cached.domSerializer.serializeFragment(doc.content))
      return { 'text/html': out.innerHTML, 'text/plain': doc.textBetween(0, doc.content.size, '\n\n') }
    }, [sel, body])
    if (kinds) await paste(h, kinds, sel)
  }
  await h.waitForTimeout(400)
  return sel
}
