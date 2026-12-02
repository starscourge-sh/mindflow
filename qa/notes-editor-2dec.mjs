// An everyday writer in one Inbox note, start to finish (items 135, 186, 202, 194, 196, 198, 259 of 2 Dec): the note
// opens with the caret at its first letter; a #tag typed at the end stays when the caret leaves; ⌥⌘5 makes a bullet
// and takes it off again; "dry run" picked is offered "Look up", whose card puts the meaning under the line as the
// app's words; a quoted line kept as a Quote names who said it; "/justify" sets a line justified.
// Each step prints the editor's state (the selection, every block with its type) and, with QA_SHOTS, takes a picture.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/notes-editor-2dec.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
const EDITOR = '.note-pane .tiptap.ProseMirror.haligtree-editor'
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
/** The editor's state as one line per block: where the selection is, each block's path of types and its words. */
const state = async (step) => {
  const got = await h.evaluate((sel) => {
    const editor = document.querySelector(sel)?.editor
    if (!editor) return { none: true, focus: document.activeElement?.className ?? '' }
    const { from, to } = editor.state.selection
    const blocks = []
    editor.state.doc.descendants((node, pos) => {
      if (!node.isTextblock) return true
      const $at = editor.state.doc.resolve(pos + 1)
      const path = []
      for (let depth = 1; depth <= $at.depth; depth++) path.push($at.node(depth).type.name)
      blocks.push(`${pos}-${pos + node.nodeSize} ${path.join('>')}${node.attrs.textAlign ? `[${node.attrs.textAlign}]` : ''}${node.attrs.saidFrom ? '[app]' : ''}: ${node.textContent.slice(0, 60)}`)
      return false
    })
    return { from, to, focused: editor.isFocused, size: editor.state.doc.content.size, picked: editor.state.doc.textBetween(from, to, '|').slice(0, 80), blocks }
  }, EDITOR)
  console.log(`STATE ${step}: ${JSON.stringify(got, null, 1)}`)
  if (shots) await h.screenshot({ path: `${shots}/notes-editor-${step}.png` })
  return got
}
/**
 * Waits (at most 3 s) until the editor's own selection has caught up with the caret the keys moved: its head in the
 * line holding `words`, and, with `whole`, the whole line picked. In the parked test window the page hears the
 * caret's moves late (2 Dec: after a click and ⌘→ on one line the editor still held the line typed before, so ⌥⌘5
 * bulleted that one), and a key pressed before then acts on the old place.
 */
const caretIn = (words, whole = false) => h.waitForFunction(([sel, words, whole]) => {
  const editor = document.querySelector(sel)?.editor
  if (!editor) return false
  const { $head, from, to } = editor.state.selection
  const text = $head.parent.textContent
  return (typeof words === 'string' ? text.includes(words) : new RegExp(words).test(text)) && (!whole || editor.state.doc.textBetween(from, to) === text)
}, [EDITOR, typeof words === 'string' ? words : words.source, whole], { timeout: 3000 }).catch(() => console.log(`caret never reached “${words}”`))
/** The line holding `words` picked whole, from its first letter to its last, by click, ⌘→ and ⇧⌘←. */
const pickLine = async (words) => {
  await h.locator(`${EDITOR} p`, { hasText: words }).first().click()
  await h.keyboard.press('Meta+ArrowRight')
  await caretIn(words)
  await h.keyboard.press('Shift+Meta+ArrowLeft')
  await caretIn(words, true)
}
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const id = await h.evaluate(async (body) => window.api.captures.create({ title: 'Reading notes', body }), {
    type: 'doc', content: [para('Reading notes'), para('First thoughts on the essay'), para('a dry run of the talk'), para('dry run'), para('“Stay hungry, stay foolish” - Steve Jobs'), para('Set straight')]
  })
  await h.evaluate((id) => window.api.openInHome('capture', id), id)
  await h.waitForSelector(EDITOR, { timeout: 10000 })
  await h.waitForTimeout(800)

  // 135: the caret waits at the first letter of the writing, under the name.
  const opened = await state('1-opened')
  const caret = await h.evaluate(() => {
    const at = window.getSelection()
    const line = at?.anchorNode?.parentElement?.closest('p')
    return { inNote: !!document.activeElement?.closest('.ProseMirror'), line: line?.textContent ?? '', offset: at?.anchorOffset ?? -1 }
  })
  check('135: the note opens with the caret at the first letter of its writing', caret.inNote && caret.line === 'First thoughts on the essay' && caret.offset === 0, JSON.stringify({ caret, from: opened.from }))

  // 186: a #tag line typed at the end stays when the caret goes up and comes back.
  await h.locator(`${EDITOR} p`, { hasText: 'Set straight' }).first().click()
  await h.keyboard.press('Meta+ArrowRight')
  await caretIn(/^Set straight$/)
  await h.keyboard.press('Enter')
  await h.keyboard.type('#bit')
  await h.keyboard.press('ArrowUp')
  await caretIn(/^Set straight$/)
  await h.waitForTimeout(200)
  await state('2-tag-typed')
  const tagShown = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} > p`)].some((p) => p.textContent === '#bit' && !p.classList.contains('mf-tags-twice') && p.offsetHeight > 0), EDITOR)
  check('186: a #bit line typed at the end stays on the page when the caret leaves it', tagShown, tagShown)

  // 202: ⌥⌘5 twice, a bullet and then plain words again.
  await h.locator(`${EDITOR} p`, { hasText: 'First thoughts' }).first().click()
  await h.keyboard.press('Meta+ArrowRight')
  await caretIn('First thoughts')
  await state('3-before-bullet')
  const typeOf = () => h.evaluate((sel) => {
    const p = [...document.querySelectorAll(`${sel} p`)].find((one) => one.textContent === 'First thoughts on the essay')
    return p ? (p.closest('ul') ? 'bullet' : 'plain') : 'gone'
  }, EDITOR)
  await h.keyboard.press('Meta+Alt+Digit5'); await h.waitForTimeout(300)
  const bullet = await typeOf()
  await state('4-after-first-press')
  await h.keyboard.press('Meta+Alt+Digit5'); await h.waitForTimeout(300)
  const plain = await typeOf()
  await state('5-after-second-press')
  check('202: ⌥⌘5 makes a bullet, and pressed again makes it plain text', bullet === 'bullet' && plain === 'plain', JSON.stringify({ bullet, plain }))

  // 198 and 196: "dry run" picked, Look up on the bar, its meaning put under the line as the app's words.
  await pickLine(/^dry run$/)
  await h.waitForSelector('[data-look-up]', { timeout: 10000 }).catch(() => {})
  await state('6-dry-run-picked')
  const offered = await h.locator('[data-look-up]').count()
  const defineGone = await h.locator('[data-define-word]').count()
  check('198: a phrase WordNet knows is offered “Look up”, and the bar has no second “Define”', offered > 0 && defineGone === 0, JSON.stringify({ offered, defineGone, bar: await h.evaluate(() => [...document.querySelectorAll('.tiptap-toolbar button')].map((one) => one.getAttribute('aria-label')).filter(Boolean)) }))
  if (offered) {
    await h.locator('[data-look-up]').first().click()
    await h.waitForSelector('[data-look-put]', { timeout: 10000 }).catch(() => {})
    await state('7-card-open')
    await h.locator('[data-look-put]').first().click().catch(() => {})
    await h.waitForTimeout(300)
  }
  const put = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} p[data-said-from]`)].map((p) => p.textContent), EDITOR)
  await state('8-meaning-put')
  check('196: “Add to the note” puts the meaning under the line, set apart as the app\'s words', put.some((one) => /^dry run/.test(one ?? '') && /WordNet/.test(one ?? '')), JSON.stringify(put))

  // 194: a quoted line kept as a Quote, by who said it.
  await pickLine('Stay hungry')
  await h.waitForTimeout(300)
  await state('9-quote-picked')
  await h.getByRole('button', { name: /Keep as/ }).first().click().catch(() => {})
  await h.locator('[data-keep-as="quote"]').click().catch(() => {})
  await h.waitForTimeout(900)
  await state('10-quote-kept')
  const quote = await h.evaluate(async () => (await window.api.captures.list()).find((one) => one.kind === 'quote' && /Stay hungry/.test(`${one.label} ${one.title}`)) ?? null)
  check('194: “Keep as…” › “Quote” keeps the words as a quote by Steve Jobs', !!quote && /Steve Jobs/.test(quote.attribution ?? ''), JSON.stringify(quote && { label: quote.label, title: quote.title, who: quote.attribution }))

  // 259: "/justify" on a fresh line under a short one, then the line above set justified by the same menu.
  await h.locator(`${EDITOR} p`, { hasText: /^Set straight$/ }).first().click()
  await h.keyboard.press('Meta+ArrowLeft')
  await caretIn(/^Set straight$/)
  await h.keyboard.type('/justify'); await h.waitForTimeout(500)
  await state('11-slash-typed')
  await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  await state('12-justified')
  const justified = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} p`)].find((p) => p.textContent?.includes('Set straight'))?.style.textAlign ?? '', EDITOR)
  check('259: “/” › “Justify” sets the line justified', justified === 'justify', justified)
  console.log(`PAGE ERRORS: ${JSON.stringify((errors ?? []).slice(0, 20))}`)
} finally {
  await c.close()
}
done()
