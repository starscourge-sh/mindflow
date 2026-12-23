// A power user on keys runs down the "/" menu in a fresh note: for each block, "/" and its name and ↵ makes the block
// its name says, and ⌘Z takes it back whole. Then they try each shortcut a peek teaches ("Type ## and a space",
// "Type --- on its own") and each makes the block the peek promises. Items that open a picker of the Mac's (Image,
// File, PDF), record (Voice note, Call or lecture, Dictate) or ask for a note or a link are left to their own probes.
//   QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/slash-every.mjs
import { checks } from './harness.mjs'
import { newWritingNote, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

// What each name must make: a test on the block the cursor ends in, or on what came into the note.
const ITEMS = [
  ['Text', (b) => b.type === 'paragraph'],
  ['Heading 1', (b) => b.type === 'heading' && b.attrs?.level === 1],
  ['Heading 2', (b) => b.type === 'heading' && b.attrs?.level === 2],
  ['Heading 3', (b) => b.type === 'heading' && b.attrs?.level === 3],
  ['Bulleted list', (b) => b.type === 'bulletList'],
  ['Numbered list', (b) => b.type === 'orderedList'],
  ['Checklist', (b) => b.type === 'taskList'],
  ['Quote', (b) => b.type === 'blockquote'],
  ['Code', (b) => b.type === 'codeBlock'],
  // Math asks for its formula first (a block with nothing in it has nothing to show): answered, the block goes in.
  ['Math', (b, all) => all.some((one) => one.type === 'blockMath' && one.attrs?.latex === 'E = mc^2')],
  ['Inline math', (b) => /math/i.test(JSON.stringify(b))],
  ['Footnote', (b) => /footnote/i.test(JSON.stringify(b))],
  ['Divider', (b, all) => all.some((one) => one.type === 'horizontalRule')],
  ['Toggle', (b) => /details|toggle/i.test(b.type)],
  ['Callout', (b) => b.type === 'callout'],
  ['Columns', (b) => b.type === 'columns' && b.content?.length === 2],
  ['Table of contents', (b, all) => all.some((one) => one.type === 'tableOfContents')],
  ['Table', (b) => b.type === 'table'],
  ['Diagram', (b, all) => all.some((one) => /mermaid|diagram/i.test(JSON.stringify(one)))],
  ['Drawing', (b, all) => all.some((one) => one.type === 'excalidraw')],
  ['Graph', (b, all) => all.some((one) => one.type === 'graph')],
]
// Each shortcut a peek teaches, typed at the start of an empty line.
const SHORTCUTS = [
  ['# ', (b) => b.type === 'heading' && b.attrs?.level === 1],
  ['## ', (b) => b.type === 'heading' && b.attrs?.level === 2],
  ['### ', (b) => b.type === 'heading' && b.attrs?.level === 3],
  ['- ', (b) => b.type === 'bulletList'],
  ['1. ', (b) => b.type === 'orderedList'],
  ['[] ', (b) => b.type === 'taskList'],
  ['> ', (b) => b.type === 'blockquote'],
  ['```', (b) => b.type === 'codeBlock', 'Enter'],
  ['---', (b, all) => all.some((one) => one.type === 'horizontalRule')],
]

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 900 })
const { h, v, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line)'
// The open note's own editor: the one you can write in, in the note's pane, holding the note's first line (its own, not
// the row of properties drawn over it since 21 Dec; never the
// thought bar's, nor a list row's read-only preview of the same note).
const MINE = `${EDITOR}[data-mine]`
const mark = (first) => h.$$eval(EDITOR, (all, first) => all.forEach((one) => one.toggleAttribute('data-mine', one.isContentEditable && !!one.closest('.note-pane') && (one.querySelector(':scope > :not(.ProseMirror-widget)')?.textContent ?? '').startsWith(first))), first)
const json = () => h.$$eval(MINE, (all) => all.at(-1).editor.getJSON())
/** A fresh note holding a title line and an empty line, the cursor on the empty one: made as a power user makes one,
 *  with Writing's “New note”, so it is a kept note with a kept note's ⋯ (an Inbox capture's offers no Export, 19 Dec). */
const fresh = async () => {
  await newWritingNote(h, 'Slash pass', { delay: 10 })
  await mark('Slash pass')
  await h.locator(MINE).last().click()
  await h.keyboard.press('Meta+ArrowDown')
}
/** The block the cursor is in, at the note's top level, and every top-level block. */
const here = () => h.$$eval(MINE, (all) => {
  const e = all.at(-1).editor
  const $from = e.state.selection.$from
  const top = $from.depth ? $from.node(1) : e.state.selection.node ?? e.state.doc.lastChild
  return { block: top?.toJSON(), all: e.getJSON().content }
})
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await fresh()
  for (const [title, ok] of ITEMS) {
    const before = JSON.stringify(await json())
    await h.keyboard.type('/' + title)
    await wait(350)
    const peek = await h.evaluate(() => document.querySelector('[data-slash-peek], [data-peek]')?.textContent?.slice(0, 160) ?? '')
    await h.keyboard.press('Enter')
    await wait(450)
    if (title === 'Math') {
      // Its question: “The formula, in LaTeX”, the field already holding the keys.
      await h.keyboard.type('E = mc^2')
      await h.keyboard.press('Enter')
      await wait(450)
    }
    const got = await here()
    if (title === 'Heading 1') {
      const focus = await h.evaluate(() => { const el = document.activeElement; return `${el?.tagName}.${el?.className?.toString().slice(0, 60)} mine=${el?.hasAttribute?.('data-mine')}` })
      check('the keys go to the note being written in', /mine=true/.test(focus), `${focus}; ${await h.locator(MINE).count()} editors marked`)
      if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/slash-after-heading.png` })
    }
    const right = ok(got.block ?? {}, got.all)
    check(`/${title} makes what its name says`, right, `${got.block?.type} ${JSON.stringify(got.block).slice(0, 140)} | peek: ${peek}`)
    await h.keyboard.press('Escape')
    // “/Text” on an empty line leaves it as it was: nothing for ⌘Z to take back, and the note must hold what it held.
    // With no menu open that Escape left the note, as it does everywhere: the keys go back in before the next name.
    if (JSON.stringify(got.all) === JSON.stringify(JSON.parse(before).content)) { check(`/${title}: nothing changed, the "/${title}" typed is gone`, title === 'Text'); await h.locator(MINE).last().focus(); await h.keyboard.press('Meta+ArrowDown'); continue }
    // Undo, as many as it takes up to three, back to the note as it was.
    let back = false
    const undone = []
    for (let i = 0; i < 3 && !back; i++) {
      await h.locator(MINE).last().focus()
      await h.keyboard.press('Meta+z')
      await wait(200)
      const now = JSON.stringify(await json())
      back = now === before
      undone.push(now)
    }
    check(`/${title}: ⌘Z takes it back`, back, back ? '' : `wanted ${before}; got ${undone.join(' then ')}`)
    if (!back) await fresh()
    else { await h.locator(MINE).last().focus(); await h.keyboard.press('Meta+ArrowDown') }
  }
  for (const [keys, ok, then] of SHORTCUTS) {
    await fresh()
    await h.keyboard.type(keys)
    if (then) await h.keyboard.press(then)
    await wait(300)
    const got = await here()
    check(`typing "${keys}" makes what its peek promises`, ok(got.block ?? {}, got.all), `${got.block?.type} ${JSON.stringify(got.all.slice(-2)).slice(0, 160)}`)
  }
  // "/" holds blocks only (the owner, 5 Dec): no "Export as …" (it lives in the note's ⋯ › Export), no ornaments, no ribbon.
  await fresh()
  for (const typed of ['export', 'ornament', 'ribbon']) {
    await h.keyboard.type('/' + typed)
    await wait(350)
    const rows = await h.$$eval('.tiptap-slash-menu-title', (all) => all.map((one) => one.textContent))
    check(`"/${typed}" offers none of the removed lines`, !rows.some((one) => /^Export as|^Ornament|Ribbon/.test(one ?? '')), rows)
    await h.keyboard.press('Escape')
    for (let i = 0; i <= typed.length; i++) await h.keyboard.press('Backspace')
  }
  // Saving the note as a file is where Notion and Obsidian keep it: the note's ⋯, under Export.
  await h.locator('[data-open] [aria-label="More"]').last().click()
  await wait(300)
  await h.locator('[data-menu-line="Export"]').last().hover()
  await wait(400)
  const saves = await h.$$eval('[role="menuitem"]', (all) => all.map((one) => one.textContent?.trim()).filter((one) => /^Save as /.test(one ?? '')))
  check('⋯ › Export offers the note as Markdown, PDF and Word, and nothing more', saves.join() === ['Markdown', 'PDF', 'Word'].map((one) => `Save as ${one}…`).join(), saves)
  await h.keyboard.press('Escape')
  await h.keyboard.press('Escape')
  check('no page error', !errors.some((one) => one.startsWith('PAGEERROR')), errors.find((one) => one.startsWith('PAGEERROR')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
