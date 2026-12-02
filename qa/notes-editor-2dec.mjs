// An everyday writer in one Inbox note, start to finish (items 135, 186, 202, 194, 196, 198, 259 of 2 Dec): the note
// opens with the caret at its first letter; a #tag typed at the end stays when the caret leaves; ⌥⌘5 makes a bullet
// and takes it off again; "dry run" picked is offered "Look up", whose card puts the meaning under the line as the
// app's words; a quoted line kept as a Quote names who said it; "/justify" sets the line justified.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/notes-editor-2dec.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const EDITOR = '.note-pane .tiptap.ProseMirror.haligtree-editor'
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
/** The caret to the end of the line holding `words`, by a click there, as a person would. */
const endOf = async (words) => {
  await h.locator(`${EDITOR} p`, { hasText: words }).first().click()
  await h.keyboard.press('End')
}
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const id = await h.evaluate(async (body) => window.api.captures.create({ title: 'Reading notes', body }), {
    type: 'doc', content: [para('Reading notes'), para('First thoughts on the essay'), para('a dry run of the talk'), para('dry run'), para('“Stay hungry, stay foolish” - Steve Jobs'), para('A line to set straight on both edges, long enough to wrap and show the edges.')]
  })
  await h.evaluate((id) => window.api.openInHome('capture', id), id)
  await h.waitForSelector(EDITOR, { timeout: 10000 })
  await h.waitForTimeout(800)

  // 135: the caret waits at the first letter of the writing, under the name.
  const caret = await h.evaluate(() => {
    const at = window.getSelection()
    const line = at?.anchorNode?.parentElement?.closest('p')
    return { inNote: !!document.activeElement?.closest('.ProseMirror'), line: line?.textContent ?? '', offset: at?.anchorOffset ?? -1 }
  })
  check('135: the note opens with the caret at the first letter of its writing', caret.inNote && caret.line === 'First thoughts on the essay' && caret.offset === 0, JSON.stringify(caret))

  // 186: a #tag line typed at the end stays when the caret goes up and comes back.
  await endOf('set straight')
  await h.keyboard.press('Enter')
  await h.keyboard.type('#bit')
  await h.keyboard.press('ArrowUp'); await h.keyboard.press('ArrowUp')
  await h.waitForTimeout(200)
  const tagShown = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} > p`)].some((p) => p.textContent === '#bit' && !p.classList.contains('mf-tags-twice') && p.offsetHeight > 0), EDITOR)
  check('186: a #bit line typed at the end stays on the page when the caret leaves it', tagShown, tagShown)

  // 202: ⌥⌘5 twice, a bullet and then plain words again.
  await endOf('First thoughts')
  await h.keyboard.press('Alt+Meta+5'); await h.waitForTimeout(150)
  const bullet = await h.evaluate((sel) => !!document.querySelector(`${sel} ul li`)?.textContent?.includes('First thoughts'), EDITOR)
  await h.keyboard.press('Alt+Meta+5'); await h.waitForTimeout(150)
  const plain = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} > p`)].some((p) => p.textContent === 'First thoughts on the essay'), EDITOR)
  check('202: ⌥⌘5 makes a bullet, and pressed again makes it plain text', bullet && plain, JSON.stringify({ bullet, plain }))

  // 198 and 196: "dry run" picked, Look up on the bar, its meaning put under the line as the app's words.
  await h.locator(`${EDITOR} p`, { hasText: /^dry run$/ }).first().click()
  await h.keyboard.press('End'); await h.keyboard.press('Shift+Home')
  await h.waitForSelector('[data-look-up]', { timeout: 4000 }).catch(() => {})
  const offered = await h.locator('[data-look-up]').count()
  const defineGone = await h.locator('[data-define-word]').count()
  check('198: a phrase WordNet knows is offered “Look up”, and the bar has no second “Define”', offered > 0 && defineGone === 0, JSON.stringify({ offered, defineGone }))
  if (offered) {
    await h.locator('[data-look-up]').first().click()
    await h.waitForSelector('[data-look-put]', { timeout: 8000 }).catch(() => {})
    if (shots) await c.both(`${shots}/look-up-phrase`)
    await h.locator('[data-look-put]').first().click().catch(() => {})
    await h.waitForTimeout(300)
  }
  const put = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} p[data-said-from]`)].map((p) => p.textContent))
  check('196: “Add to the note” puts the meaning under the line, set apart as the app\'s words', put.some((one) => /^dry run/.test(one ?? '') && /WordNet/.test(one ?? '')), JSON.stringify(put))

  // 194: a quoted line kept as a Quote, by who said it.
  await h.locator(`${EDITOR} p`, { hasText: 'Stay hungry' }).first().click()
  await h.keyboard.press('End'); await h.keyboard.press('Shift+Home')
  await h.waitForTimeout(200)
  await h.getByRole('button', { name: /Keep as/ }).first().click().catch(() => {})
  await h.locator('[data-keep-as="quote"]').click().catch(() => {})
  await h.waitForTimeout(900)
  const quote = await h.evaluate(async () => (await window.api.captures.list()).find((one) => one.kind === 'quote' && /Stay hungry/.test(`${one.label} ${one.title}`)) ?? null)
  check('194: “Keep as…” › “Quote” keeps the words as a quote by Steve Jobs', !!quote && /Steve Jobs/.test(quote.attribution ?? ''), JSON.stringify(quote && { label: quote.label, who: quote.attribution }))

  // 259: "/justify" sets the line justified.
  await endOf('set straight')
  await h.keyboard.press('Home')
  await h.keyboard.type('/justify'); await h.waitForTimeout(400)
  await h.keyboard.press('Enter'); await h.waitForTimeout(200)
  const justified = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} p`)].find((p) => p.textContent?.includes('set straight'))?.style.textAlign ?? '', EDITOR)
  check('259: “/” › “Justify” sets the line justified', justified === 'justify', justified)
  if (shots) await c.both(`${shots}/notes-editor-end`)
} finally {
  await c.close()
}
done()
