// Today's task lines follow the Vim switch (day-line.tsx, as quick capture's Today rows do): with Vim on, a line being
// written opens ready to type, Escape while typing is Vim's (to normal mode, the line still in hand), Escape again
// leaves the line as ever; ↵ still makes the task. With Vim off, nothing changes.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/line-vim.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v, go } = c
const LINE = '[data-write-line] .ProseMirror'
const state = () => h.evaluate((sel) => { const ed = document.querySelector(sel); return { line: !!ed, focused: !!ed && ed.contains(document.activeElement) || document.activeElement === ed, mode: ed?.getAttribute('data-vim-mode') ?? null, words: ed?.textContent ?? null } }, LINE)
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  await h.evaluate(() => localStorage.setItem('vim', 'on'))
  await h.reload(); await h.waitForTimeout(2000)
  await go('today'); await h.waitForTimeout(1000)
  // A click under Today's list starts a line at its end ("Write out my day" is gone, item 297).
  await h.locator('[data-write-here]').first().click(); await h.waitForTimeout(1200)
  await h.keyboard.type('buy bread')
  const typing = await state()
  check('Vim on: the line opens ready to type', typing.words?.includes('buy bread') && /insert/i.test(typing.mode ?? ''), JSON.stringify(typing))
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const normal = await state()
  check('Vim on: Escape while typing goes to normal mode, the line still in hand', normal.line && normal.focused && /normal/i.test(normal.mode ?? ''), JSON.stringify(normal))
  await h.keyboard.press('a'); await h.keyboard.type(' and milk'); await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  const made = (await v('tasks')).some((one) => /buy bread and milk/.test(one.title))
  check('Vim on: a appends, and ↵ makes the task', made, String(made))
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  const left = await state()
  check('Vim on: Escape in normal mode leaves the line', !left.focused, JSON.stringify(left))

  // A power user on keys in a short note (the owner, 12 Dec: "why is 'j' not working but 'k' for up does?"): the
  // numbered room under its two lines is reached by j, ↓ and 3j, each line landed on made real; Vim's mode pill
  // stands at the end of the note's words, in sight, never down past the footer.
  const id = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'the world is on fire' }] }, { type: 'paragraph' }] } }))
  await c.send('capture', id); await h.waitForTimeout(1800)
  // This note's own editor: on Today's page the day's writing line is an editor of the same kind, and was found first.
  const ED = `[data-document="capture-${id}"] .ProseMirror.haligtree-editor`
  const lines = () => h.evaluate((sel) => document.querySelector(sel)?.querySelectorAll(':scope > p').length ?? 0, ED)
  const last = h.locator(`${ED} > p`).last()
  const spot = await last.boundingBox()
  await h.mouse.click(spot.x + 20, spot.y + spot.height / 2); await h.waitForTimeout(300)
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const before = await lines()
  await h.keyboard.press('j'); await h.waitForTimeout(300)
  const one = await lines()
  await h.keyboard.press('i'); await h.keyboard.press('ArrowDown'); await h.waitForTimeout(300)
  const two = await lines()
  await h.keyboard.press('Escape'); await h.keyboard.press('3'); await h.keyboard.press('j'); await h.waitForTimeout(300)
  const all = await lines()
  check('Vim on: j and ↓ from a short note\'s last line step into the numbered room, 3j to its last number and no further', before === 2 && one === 3 && two === 4 && all === 5, `${before} → j ${one} → ↓ ${two} → 3j ${all}`)
  await h.keyboard.press('i'); await h.waitForTimeout(200)
  const pill = await h.evaluate((sel) => {
    // The words end at the note's last block, not its box: a short note's box keeps room for writing under it.
    const words = [...(document.querySelector(sel)?.children ?? [])].filter((one) => !one.classList.contains('ProseMirror-widget')).at(-1)?.getBoundingClientRect()
    const pill = document.querySelector(sel)?.closest('[data-document]')?.querySelector('.tiptap-word-count')
    const box = pill?.getBoundingClientRect()
    const scroller = document.querySelector(sel)?.closest('.haligtree-editor-content')?.getBoundingClientRect()
    const foot = document.querySelector('[data-note-foot]:not(:empty)')?.getBoundingClientRect()
    return box ? { text: pill.textContent, shown: getComputedStyle(pill).opacity, top: Math.round(box.top), words: Math.round(words.bottom), scroller: Math.round(scroller.bottom), foot: foot ? Math.round(foot.top) : null } : null
  }, ED)
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/vim-pill.png` })
  check('Vim\'s mode pill is in sight just under the note\'s words, above any footer', !!pill && /Insert/.test(pill.text) && pill.shown === '1' && pill.top >= pill.words - 4 && pill.top <= pill.words + 24 && pill.top < pill.scroller && (pill.foot === null || pill.top < pill.foot), JSON.stringify(pill))

  // A power user on keys keeps Go in a code block (the owner, 12 Dec: "vim style indentation feature e.g '=='"):
  // `gg=G` sets the mis-indented function as gofmt lays it out, comments and all, and one `u` puts it back. Then
  // `2dd` takes two of its lines and `cc` empties one, never the block or the words after it.
  const messy = ['func main() {', '// this is a single line comment', '/* a block comment', '{ over two lines */', 'fmt.Println("hi")', '\t\tfor i := 0; i < 3; i++ {', '\tswitch i {', '\t\tcase 0:', '\tfmt.Println("zero")', '\t\t\tdefault:', 'fmt.Println("other")', '}', '\t}', '}'].join('\n')
  const gofmt = ['func main() {', '\t// this is a single line comment', '\t/* a block comment', '\t{ over two lines */', '\tfmt.Println("hi")', '\tfor i := 0; i < 3; i++ {', '\t\tswitch i {', '\t\tcase 0:', '\t\t\tfmt.Println("zero")', '\t\tdefault:', '\t\t\tfmt.Println("other")', '\t\t}', '\t}', '}'].join('\n')
  const goId = await h.evaluate((text) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'codeBlock', attrs: { language: 'go' }, content: [{ type: 'text', text }] }, { type: 'paragraph', content: [{ type: 'text', text: 'after the code' }] }] } }), messy)
  await c.send('capture', goId); await h.waitForTimeout(1800)
  const GO = `[data-document="capture-${goId}"] .ProseMirror.haligtree-editor`
  const code = () => h.evaluate((sel) => {
    const doc = document.querySelector(sel)?.editor?.state.doc
    const blocks = []
    doc?.forEach((one) => blocks.push({ type: one.type.name, text: one.textContent }))
    return { code: blocks.find((one) => one.type === 'codeBlock')?.text ?? null, after: blocks.some((one) => one.text === 'after the code') }
  }, GO)
  const where = await h.locator(`${GO} pre`).first().boundingBox()
  await h.mouse.click(where.x + 40, where.y + where.height / 2); await h.waitForTimeout(300)
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  for (const key of ['g', 'g', '=', 'G']) await h.keyboard.press(key)
  await h.waitForTimeout(300)
  const tidied = await code()
  check('Vim on: gg=G in a Go code block sets each line as gofmt does', tidied.code === gofmt, JSON.stringify(tidied.code))
  await h.keyboard.press('u'); await h.waitForTimeout(300)
  const back = await code()
  check('Vim on: one u puts the whole re-indent back', back.code === messy, JSON.stringify(back.code))
  for (const key of ['g', 'g', 'j', '2', 'd', 'd', 'c', 'c', 'Escape']) await h.keyboard.press(key)
  await h.waitForTimeout(300)
  const cut = await code()
  const rows = cut.code?.split('\n') ?? []
  check('Vim on: 2dd in code takes two lines and cc empties one, never the block or the words after it', rows.length === 12 && rows[0] === 'func main() {' && !rows.includes('// this is a single line comment') && !rows.includes('/* a block comment') && rows.filter((one) => one === '').length === 1 && cut.after, JSON.stringify(cut))
} finally {
  await c.close()
}
done()
